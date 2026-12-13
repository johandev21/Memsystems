import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/utils/cn";
import { CheckIcon, CopyIcon } from "lucide-react";
import type { ComponentProps, CSSProperties, HTMLAttributes } from "react";
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { BundledLanguage, ThemedToken } from "shiki";
import {
  addKeysToTokens,
  createRawTokens,
  highlightCode,
  type TokenizedCode,
} from "../utils/code-highlighting";

export type CodeBlockProps = HTMLAttributes<HTMLDivElement> & {
  code: string;
  language: BundledLanguage;
  showLineNumbers?: boolean;
  highlight?: boolean;
};

interface CodeBlockContextType {
  code: string;
}

const CodeBlockContext = createContext<CodeBlockContextType>({
  code: "",
});

export const CodeBlock = ({
  code,
  language,
  showLineNumbers = false,
  highlight = true,
  className,
  children,
  ...props
}: CodeBlockProps) => {
  const contextValue = useMemo(() => ({ code }), [code]);

  return (
    <CodeBlockContext.Provider value={contextValue}>
      <CodeBlockContainer className={className} language={language} {...props}>
        {children}
        <CodeBlockContent code={code} language={language} showLineNumbers={showLineNumbers} highlight={highlight} />
      </CodeBlockContainer>
    </CodeBlockContext.Provider>
  );
};

export const CodeBlockContainer = ({
  className,
  language,
  style,
  ...props
}: HTMLAttributes<HTMLDivElement> & { language: string }) => (
  <div
    className={cn(
      "group relative w-full overflow-hidden rounded-md border bg-background text-foreground",
      "[contain-intrinsic-size:auto_200px] [content-visibility:auto]",
      className,
    )}
    data-language={language}
    style={style}
    {...props}
  />
);

export const CodeBlockHeader = ({
  children,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex items-center justify-between border-b bg-muted/80 px-3 py-2 text-muted-foreground text-xs",
      className,
    )}
    {...props}
  >
    {children}
  </div>
);

export const CodeBlockTitle = ({
  children,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex items-center gap-2", className)} {...props}>
    {children}
  </div>
);

export const CodeBlockFilename = ({
  children,
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement>) => (
  <span className={cn("font-mono", className)} {...props}>
    {children}
  </span>
);

export const CodeBlockActions = ({
  children,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("-my-1 -mr-1 flex items-center gap-2", className)} {...props}>
    {children}
  </div>
);

export type CodeBlockCopyButtonProps = ComponentProps<typeof Button> & {
  onCopy?: () => void;
  onError?: (error: Error) => void;
  timeout?: number;
};

export const CodeBlockCopyButton = ({
  onCopy,
  onError,
  timeout = 2000,
  children,
  className,
  ...props
}: CodeBlockCopyButtonProps) => {
  const [isCopied, setIsCopied] = useState(false);
  const timeoutRef = useRef<number>(0);
  const { code } = useContext(CodeBlockContext);

  const copyToClipboard = useCallback(async () => {
    if (typeof window === "undefined" || !navigator?.clipboard?.writeText) {
      onError?.(new Error("Clipboard API not available"));
      return;
    }

    try {
      if (!isCopied) {
        await navigator.clipboard.writeText(code);
        setIsCopied(true);
        onCopy?.();
        timeoutRef.current = window.setTimeout(() => setIsCopied(false), timeout);
      }
    } catch (error) {
      onError?.(error as Error);
    }
  }, [code, onCopy, onError, timeout, isCopied]);

  useEffect(
    () => () => {
      window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  const Icon = isCopied ? CheckIcon : CopyIcon;

  return (
    <Button
      className={cn("shrink-0 cursor-pointer", className)}
      onClick={copyToClipboard}
      size="icon"
      variant="ghost"
      {...props}
    >
      {children ?? <Icon size={14} />}
    </Button>
  );
};

export const CodeBlockContent = ({
  code,
  language,
  showLineNumbers = false,
  highlight = true,
}: {
  code: string;
  language: BundledLanguage;
  showLineNumbers?: boolean;
  highlight?: boolean;
}) => {
  const tokenized = useTokenizedCode(code, language, highlight);

  return (
    <div className="relative overflow-auto">
      <CodeBlockBody showLineNumbers={showLineNumbers} tokenized={tokenized} />
    </div>
  );
};

function useTokenizedCode(
  code: string,
  language: BundledLanguage,
  highlight: boolean = true,
): TokenizedCode {
  const rawTokens = useMemo(() => createRawTokens(code), [code]);

  const syncTokens = useMemo(
    () => (highlight ? highlightCode(code, language) ?? rawTokens : rawTokens),
    [code, language, rawTokens, highlight],
  );

  const asyncKey = `${language}\0${code}`;
  const [asyncState, setAsyncState] = useState<{ key: string; tokens: TokenizedCode | null }>(() => ({
    key: asyncKey,
    tokens: null,
  }));

  useEffect(() => {
    if (!highlight) return;
    let cancelled = false;

    highlightCode(code, language, (result) => {
      if (!cancelled) {
        setAsyncState({ key: asyncKey, tokens: result });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [asyncKey, code, language, highlight]);

  return !highlight ? rawTokens : asyncState.key === asyncKey ? asyncState.tokens ?? syncTokens : syncTokens;
}

const CodeBlockBody = memo(
  ({
    tokenized,
    showLineNumbers,
    className,
  }: {
    tokenized: TokenizedCode;
    showLineNumbers: boolean;
    className?: string;
  }) => {
    const keyedLines = useMemo(() => addKeysToTokens(tokenized.tokens), [tokenized.tokens]);

    return (
      <pre
        className={cn(
          "bg-(--code-bg) text-(--code-fg) dark:!bg-(--shiki-dark-bg) dark:!text-(--shiki-dark) m-0 p-3 sm:p-4 text-xs sm:text-sm",
          className,
        )}
        style={{ "--code-bg": tokenized.bg, "--code-fg": tokenized.fg } as CSSProperties}
      >
        <code
          className={cn(
            "font-mono text-xs sm:text-sm",
            showLineNumbers && "[counter-increment:line_0] [counter-reset:line]",
          )}
        >
          {keyedLines.map((keyedLine) => (
            <LineSpan key={keyedLine.key} keyedLine={keyedLine} showLineNumbers={showLineNumbers} />
          ))}
        </code>
      </pre>
    );
  },
  (prevProps, nextProps) =>
    prevProps.tokenized === nextProps.tokenized &&
    prevProps.showLineNumbers === nextProps.showLineNumbers &&
    prevProps.className === nextProps.className,
);

CodeBlockBody.displayName = "CodeBlockBody";

const isItalic = (fontStyle: number | undefined) => fontStyle && fontStyle & 1;
const isBold = (fontStyle: number | undefined) => fontStyle && fontStyle & 2;
const isUnderline = (fontStyle: number | undefined) => fontStyle && fontStyle & 4;

interface KeyedToken {
  token: ThemedToken;
  key: string;
}
interface KeyedLine {
  tokens: KeyedToken[];
  key: string;
}

const LINE_NUMBER_CLASSES = cn(
  "block",
  "before:content-[counter(line)]",
  "before:inline-block",
  "before:[counter-increment:line]",
  "before:w-8",
  "before:mr-4",
  "before:text-right",
  "before:text-muted-foreground/50",
  "before:font-mono",
  "before:select-none",
);

const LineSpan = ({
  keyedLine,
  showLineNumbers,
}: {
  keyedLine: KeyedLine;
  showLineNumbers: boolean;
}) => (
  <span className={showLineNumbers ? LINE_NUMBER_CLASSES : "block"}>
    {keyedLine.tokens.length === 0
      ? "\n"
      : keyedLine.tokens.map(({ token, key }) => <TokenSpan key={key} token={token} />)}
  </span>
);

const TokenSpan = ({ token }: { token: ThemedToken }) => (
  <span
    className={cn(
      "bg-(--token-bg) text-(--token-fg) dark:!bg-(--shiki-dark-bg) dark:!text-(--shiki-dark)",
      isItalic(token.fontStyle) && "italic",
      isBold(token.fontStyle) && "font-semibold",
      isUnderline(token.fontStyle) && "underline",
    )}
    style={
      {
        "--token-bg": token.bgColor,
        "--token-fg": token.color,
        "--shiki-dark-bg": token.htmlStyle?.["--shiki-dark-bg"],
        "--shiki-dark": token.htmlStyle?.["--shiki-dark"],
      } as CSSProperties
    }
  >
    {token.content}
  </span>
);
