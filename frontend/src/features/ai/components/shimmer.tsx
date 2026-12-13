import { createElement, type CSSProperties, type ElementType, memo, useMemo } from "react";
import { cn } from "@/shared/utils/cn";

export interface TextShimmerProps {
  children: string;
  as?: ElementType;
  className?: string;
  duration?: number;
  spread?: number;
}

export const Shimmer = memo(function Shimmer({
  children,
  as: Component = "p",
  className,
  duration = 2,
  spread = 2,
}: TextShimmerProps) {
  const dynamicSpread = useMemo(() => (children?.length ?? 0) * spread, [children, spread]);

  return createElement(
    Component,
    {
      className: cn(
        "relative inline-block shimmer-text bg-clip-text text-transparent bg-(image:--shimmer-image)",
        "[--bg:linear-gradient(90deg,var(--transparent)_calc(50%-var(--spread)),var(--color-background),var(--transparent)_calc(50%+var(--spread)))] [background-repeat:no-repeat,padding-box]",
        className,
      ),
      style: {
        "--spread": `${dynamicSpread}px`,
        "--shimmer-image":
          "var(--bg), linear-gradient(var(--color-muted-foreground), var(--color-muted-foreground))",
        animation: `shimmer-slide ${duration}s linear infinite`,
      } as CSSProperties,
    },
    children,
  );
});
