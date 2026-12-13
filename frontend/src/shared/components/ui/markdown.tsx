import {
  type ComponentProps,
  type ReactNode,
  memo,
  useEffect,
  useMemo,
  useState,
} from "react";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import {
  MarkdownBlockContext,
  repairTrailingBlock,
  splitMarkdownIntoBlocks,
} from "./markdown-blocks";

export type { MarkdownBlockContextValue } from "./markdown-blocks";

export type MarkdownComponents = Components;

const markdownSanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [...(defaultSchema.attributes?.code ?? []), ["className", "math-inline", "math-display"]],
  },
};

type RemarkPlugins = NonNullable<ComponentProps<typeof ReactMarkdown>["remarkPlugins"]>;
type RehypePlugins = NonNullable<ComponentProps<typeof ReactMarkdown>["rehypePlugins"]>;

const baseRemarkPlugins: RemarkPlugins = [remarkGfm];
const baseRehypePlugins: RehypePlugins = [[rehypeSanitize, markdownSanitizeSchema]];

interface LoadedMathPlugins {
  remarkMath: RemarkPlugins[number];
  rehypeKatex: RehypePlugins[number];
}

let cachedMathPlugins: LoadedMathPlugins | null = null;
let mathPluginsPromise: Promise<LoadedMathPlugins> | null = null;

function hasMathSyntax(text: string): boolean {
  return /\$\$|\$[^\s$]|\\\(|\\\[/.test(text);
}

function loadMathPlugins(): Promise<LoadedMathPlugins> {
  if (cachedMathPlugins) return Promise.resolve(cachedMathPlugins);
  if (!mathPluginsPromise) {
    mathPluginsPromise = Promise.all([
      import("remark-math"),
      import("rehype-katex"),
      import("katex/dist/katex.min.css"),
    ]).then(([remarkMathMod, rehypeKatexMod]) => {
      cachedMathPlugins = {
        remarkMath: remarkMathMod.default,
        rehypeKatex: rehypeKatexMod.default,
      };
      return cachedMathPlugins;
    });
  }
  return mathPluginsPromise;
}

function getMarkdownBlockKeys(blocks: string[], textContent: string) {
  let searchFrom = 0;
  return blocks.map((block) => {
    const start = textContent.indexOf(block, searchFrom);
    const offset = start < 0 ? searchFrom : start;
    searchFrom = offset + block.length;
    return `markdown-block:${offset}`;
  });
}

function shallowEqual<T extends Record<string, unknown> | undefined>(a: T, b: T): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (a[key] !== b[key]) return false;
  }
  return true;
}

export interface MemoizedMarkdownBlockProps {
  content: string;
  index: number;
  isTrailing: boolean;
  isStreaming: boolean;
  components?: MarkdownComponents;
  remarkPlugins: RemarkPlugins;
  rehypePlugins: RehypePlugins;
}

export const MemoizedMarkdownBlock = memo(
  ({
    content,
    isTrailing,
    isStreaming,
    components,
    remarkPlugins,
    rehypePlugins,
  }: MemoizedMarkdownBlockProps) => {
    const { processed, isFenceUnclosed } = useMemo(() => {
      if (isTrailing && isStreaming) {
        return repairTrailingBlock(content);
      }
      return { processed: content, isFenceUnclosed: false };
    }, [content, isTrailing, isStreaming]);

    const contextValue = useMemo(
      () => ({ isFenceUnclosed, isStreaming: isTrailing ? isStreaming : false }),
      [isFenceUnclosed, isTrailing, isStreaming],
    );

    return (
      <MarkdownBlockContext.Provider value={contextValue}>
        <ReactMarkdown
          components={components}
          remarkPlugins={remarkPlugins}
          rehypePlugins={rehypePlugins}
        >
          {processed}
        </ReactMarkdown>
      </MarkdownBlockContext.Provider>
    );
  },
  (prevProps, nextProps) => {
    if (prevProps.content !== nextProps.content) return false;
    if (prevProps.isTrailing !== nextProps.isTrailing) return false;
    if (prevProps.remarkPlugins !== nextProps.remarkPlugins) return false;
    if (prevProps.rehypePlugins !== nextProps.rehypePlugins) return false;
    if (
      (prevProps.isTrailing || nextProps.isTrailing) &&
      prevProps.isStreaming !== nextProps.isStreaming
    ) {
      return false;
    }
    return shallowEqual(
      prevProps.components as Record<string, unknown>,
      nextProps.components as Record<string, unknown>,
    );
  },
);

MemoizedMarkdownBlock.displayName = "MemoizedMarkdownBlock";

export type MarkdownRendererProps = Omit<
  ComponentProps<typeof ReactMarkdown>,
  "className" | "components"
> & {
  className?: string;
  components?: MarkdownComponents;
  isStreaming?: boolean;
  trailingContent?: ReactNode;
};

export function MarkdownRenderer({
  className,
  components,
  isStreaming = false,
  children,
  remarkPlugins,
  rehypePlugins,
  trailingContent,
  ...props
}: MarkdownRendererProps) {
  const textContent =
    typeof children === "string" ? children : children != null ? String(children) : "";

  const needsMath = useMemo(() => hasMathSyntax(textContent), [textContent]);
  const [mathPlugins, setMathPlugins] = useState<LoadedMathPlugins | null>(() =>
    needsMath ? cachedMathPlugins : null,
  );

  useEffect(() => {
    if (!needsMath || mathPlugins) return;
    let cancelled = false;
    void loadMathPlugins().then((loaded) => {
      if (!cancelled) setMathPlugins(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [needsMath, mathPlugins]);

  const effectiveRemarkPlugins = useMemo(() => {
    const plugins: RemarkPlugins = mathPlugins
      ? [...baseRemarkPlugins, mathPlugins.remarkMath]
      : baseRemarkPlugins;
    return remarkPlugins?.length ? [...plugins, ...remarkPlugins] : plugins;
  }, [mathPlugins, remarkPlugins]);

  const effectiveRehypePlugins = useMemo(() => {
    const plugins: RehypePlugins = mathPlugins
      ? [...baseRehypePlugins, mathPlugins.rehypeKatex]
      : baseRehypePlugins;
    return rehypePlugins?.length ? [...plugins, ...rehypePlugins] : plugins;
  }, [mathPlugins, rehypePlugins]);

  const blocks = useMemo(() => {
    if (!textContent) return [];
    return splitMarkdownIntoBlocks(textContent);
  }, [textContent]);
  const blockKeys = useMemo(() => getMarkdownBlockKeys(blocks, textContent), [blocks, textContent]);
  const renderedBlocks = blocks.map((content, index) => ({
    content,
    key: blockKeys[index],
    index,
  }));

  if (!textContent && !trailingContent) {
    return null;
  }

  return (
    <div className={className} {...props}>
      {renderedBlocks.map(({ content, key, index }) => (
        <MemoizedMarkdownBlock
          key={key}
          content={content}
          index={index}
          isTrailing={index === blocks.length - 1}
          isStreaming={isStreaming}
          components={components}
          remarkPlugins={effectiveRemarkPlugins}
          rehypePlugins={effectiveRehypePlugins}
        />
      ))}
      {trailingContent}
    </div>
  );
}
