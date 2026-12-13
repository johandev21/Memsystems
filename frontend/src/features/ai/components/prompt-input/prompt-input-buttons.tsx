import { InputGroupButton } from "@/shared/components/ui/input-group";
import { Spinner } from "@/shared/components/ui/spinner";
import { cn } from "@/shared/utils/cn";
import type { ChatStatus } from "ai";
import { ArrowUpIcon, SquareIcon, XIcon } from "lucide-react";
import {
  Children,
  type ComponentProps,
  type HTMLAttributes,
  type ReactNode,
  useCallback,
} from "react";
import { useTranslation } from "react-i18next";

type TooltipSide = "top" | "bottom" | "left" | "right";

function PromptButtonTooltip({
  tooltip,
  children,
}: {
  tooltip: PromptInputButtonTooltip;
  children: ReactNode;
}) {
  const tooltipContent = typeof tooltip === "string" ? tooltip : tooltip.content;
  const shortcut = typeof tooltip === "string" ? undefined : tooltip.shortcut;
  const side = typeof tooltip === "string" ? "top" : (tooltip.side ?? "top");
  const positionClass =
    side === "bottom"
      ? "top-full left-1/2 mt-2 -translate-x-1/2"
      : side === "left"
        ? "right-full top-1/2 mr-2 -translate-y-1/2"
        : side === "right"
          ? "left-full top-1/2 ml-2 -translate-y-1/2"
          : "bottom-full left-1/2 mb-2 -translate-x-1/2";

  return (
    <span className="group/prompt-tip relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-50 w-max max-w-xs whitespace-nowrap rounded-md bg-foreground px-3 py-1.5 text-xs text-background opacity-0 shadow-sm transition-opacity duration-150 group-hover/prompt-tip:opacity-100 group-focus-within/prompt-tip:opacity-100",
          positionClass,
        )}
      >
        {tooltipContent}
        {shortcut && <span className="ml-2 text-muted-foreground">{shortcut}</span>}
      </span>
    </span>
  );
}

export type PromptInputToolsProps = HTMLAttributes<HTMLDivElement>;

export const PromptInputTools = ({ className, ...props }: PromptInputToolsProps) => (
  <div className={cn("flex min-w-0 items-center gap-1", className)} {...props} />
);

export type PromptInputButtonTooltip =
  | string
  | {
      content: ReactNode;
      shortcut?: string;
      side?: TooltipSide;
    };

export type PromptInputButtonProps = ComponentProps<typeof InputGroupButton> & {
  tooltip?: PromptInputButtonTooltip;
};

export const PromptInputButton = ({
  variant = "ghost",
  className,
  size,
  tooltip,
  ...props
}: PromptInputButtonProps) => {
  const newSize = size ?? (Children.count(props.children) > 1 ? "sm" : "icon-sm");

  const button = (
    <InputGroupButton
      className={cn("cursor-pointer", className)}
      size={newSize}
      type="button"
      variant={variant}
      {...props}
    />
  );

  if (!tooltip) return button;

  return <PromptButtonTooltip tooltip={tooltip}>{button}</PromptButtonTooltip>;
};

export type PromptInputSubmitProps = ComponentProps<typeof InputGroupButton> & {
  status?: ChatStatus;
  onStop?: () => void;
  tooltip?: PromptInputButtonTooltip;
};

export const PromptInputSubmit = ({
  className,
  variant = "default",
  size = "icon-sm",
  status,
  onStop,
  tooltip,
  onClick,
  children,
  ...props
}: PromptInputSubmitProps) => {
  const { t } = useTranslation("ai");
  const isGenerating = status === "submitted" || status === "streaming";

  let Icon = <ArrowUpIcon aria-hidden="true" className="size-4" />;

  if (status === "submitted") {
    Icon = <Spinner />;
  } else if (status === "streaming") {
    Icon = <SquareIcon className="size-4" />;
  } else if (status === "error") {
    Icon = <XIcon className="size-4" />;
  }

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      if (isGenerating && onStop) {
        e.preventDefault();
        onStop();
        return;
      }
      onClick?.(e);
    },
    [isGenerating, onStop, onClick],
  );

  const button = (
    <InputGroupButton
      aria-label={isGenerating ? t("promptInput.stop") : t("promptInput.submit")}
      className={cn("cursor-pointer", className)}
      onClick={handleClick}
      size={size}
      type={isGenerating && onStop ? "button" : "submit"}
      variant={variant}
      {...props}
    >
      {children ?? Icon}
    </InputGroupButton>
  );

  if (!tooltip) return button;

  return <PromptButtonTooltip tooltip={tooltip}>{button}</PromptButtonTooltip>;
};
