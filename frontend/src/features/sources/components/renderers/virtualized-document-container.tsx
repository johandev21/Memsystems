import { type VirtualItem, type Virtualizer, useVirtualizer } from "@tanstack/react-virtual";
import { type ReactNode, useEffect, useRef } from "react";
import { cn } from "@/shared/utils/cn";
import {
  CITATION_SCROLL_TOP_OFFSET_PX,
  prefersReducedMotion,
} from "../../hooks/use-citation-scroll";

const APPROACH_THRESHOLD_PX = 360;
const APPROACH_OFFSET_PX = 200;
const MAX_LAYOUT_WAIT_FRAMES = 20;

export interface VirtualizedDocumentContainerProps<T> {
  items: T[];
  scrollElement: HTMLDivElement | null;
  estimateSize?: (index: number) => number;
  overscan?: number;
  renderItem: (item: T, index: number) => ReactNode;
  getItemKey?: (item: T, index: number) => string | number;
  className?: string;
  targetIndex?: number | null;
  scrollRequestId?: number;
  shouldAdjustScrollPositionOnItemSizeChange?: (
    item: VirtualItem,
    delta: number,
    instance: Virtualizer<HTMLDivElement, Element>,
  ) => boolean;
}

export function VirtualizedDocumentContainer<T>({
  items,
  scrollElement,
  estimateSize = () => 60,
  overscan = 5,
  renderItem,
  getItemKey,
  className,
  targetIndex,
  scrollRequestId,
  shouldAdjustScrollPositionOnItemSizeChange,
}: VirtualizedDocumentContainerProps<T>) {
  // eslint-disable-next-line react/incompatible-library -- third-party virtualizer API
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollElement,
    estimateSize,
    overscan,
    getItemKey: (index: number) => {
      if (getItemKey && items[index] !== undefined) {
        return getItemKey(items[index], index);
      }
      return index;
    },
    initialRect: { width: 800, height: 600 },
  });

  virtualizer.shouldAdjustScrollPositionOnItemSizeChange = (item, delta, instance) => {
    if (shouldAdjustScrollPositionOnItemSizeChange) {
      return shouldAdjustScrollPositionOnItemSizeChange(item, delta, instance);
    }
    if (instance.scrollDirection === "forward" && delta < 0) {
      return false;
    }
    if (instance.scrollDirection === "backward" && delta > 0) {
      return false;
    }
    return item.start < (instance.scrollOffset ?? 0);
  };

  const lastScrolledKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      !scrollElement ||
      typeof targetIndex !== "number" ||
      targetIndex < 0 ||
      targetIndex >= items.length
    ) {
      return;
    }

    const scrollKey = `${targetIndex}:${scrollRequestId ?? ""}`;
    if (lastScrolledKeyRef.current === scrollKey) return;

    let cancelled = false;
    let frameId: number | null = null;
    let settleFrameId: number | null = null;
    let attempts = 0;

    const scrollToExactOffset = (behavior: ScrollBehavior) => {
      if (cancelled) return;
      const measuredOffset = virtualizer.getOffsetForIndex(targetIndex, "start")?.[0];
      if (measuredOffset === undefined) return;
      const desiredTop = Math.max(0, measuredOffset - CITATION_SCROLL_TOP_OFFSET_PX);
      if (typeof scrollElement.scrollTo === "function") {
        scrollElement.scrollTo({ top: desiredTop, behavior });
      } else {
        virtualizer.scrollToOffset(desiredTop, { behavior });
      }
    };

    const runScroll = () => {
      if (cancelled) return;
      if (scrollElement.clientWidth === 0 && attempts < MAX_LAYOUT_WAIT_FRAMES) {
        attempts += 1;
        frameId = requestAnimationFrame(runScroll);
        return;
      }

      const estimatedStart = virtualizer.getOffsetForIndex(targetIndex, "start")?.[0];
      if (estimatedStart === undefined) return;

      lastScrolledKeyRef.current = scrollKey;
      const desiredTop = Math.max(0, estimatedStart - CITATION_SCROLL_TOP_OFFSET_PX);
      const reducedMotion = prefersReducedMotion();

      if (reducedMotion) {
        scrollToExactOffset("auto");
        settleFrameId = requestAnimationFrame(() => scrollToExactOffset("auto"));
        return;
      }

      const currentTop = scrollElement.scrollTop;
      const distance = desiredTop - currentTop;

      if (Math.abs(distance) <= APPROACH_THRESHOLD_PX) {
        scrollToExactOffset("smooth");
        return;
      }

      // Two-step approach + settle: jump close so dynamic heights measure accurately,
      // then perform a short, crisp smooth scroll into the final reading position.
      const approachTop = Math.max(
        0,
        distance > 0 ? desiredTop - APPROACH_OFFSET_PX : desiredTop + APPROACH_OFFSET_PX,
      );
      if (typeof scrollElement.scrollTo === "function") {
        scrollElement.scrollTo({ top: approachTop, behavior: "auto" });
      } else {
        virtualizer.scrollToOffset(approachTop, { behavior: "auto" });
      }

      settleFrameId = requestAnimationFrame(() => {
        scrollToExactOffset("smooth");
      });
    };

    runScroll();

    return () => {
      cancelled = true;
      if (frameId !== null) cancelAnimationFrame(frameId);
      if (settleFrameId !== null) cancelAnimationFrame(settleFrameId);
    };
  }, [targetIndex, scrollRequestId, scrollElement, items.length, virtualizer]);

  const virtualItems = virtualizer.getVirtualItems();

  if (items.length === 0) return null;

  return (
    <div
      className={cn("relative", className || "w-full", "h-(--virtual-total)")}
      style={{ "--virtual-total": `${virtualizer.getTotalSize()}px` } as React.CSSProperties}
    >
      {virtualItems.map((virtualRow) => {
        const index = virtualRow.index;
        const item = items[index];

        return (
          <div
            key={virtualRow.key}
            data-index={index}
            ref={virtualizer.measureElement}
            className="absolute top-0 left-0 w-full translate-y-(--virtual-start)"
            style={{ "--virtual-start": `${virtualRow.start}px` } as React.CSSProperties}
          >
            {renderItem(item, index)}
          </div>
        );
      })}
    </div>
  );
}
