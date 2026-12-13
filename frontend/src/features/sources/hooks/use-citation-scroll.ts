import { useEffect, useMemo, useRef, type RefObject } from "react";
import type { SourceCitationTarget, SourceSegment } from "../types/source.types";
import { resolveCitationChunkIndex } from "../utils/resolve-citation-target";

export const CITATION_SCROLL_TOP_OFFSET_PX = 48;
const MAX_LAYOUT_WAIT_FRAMES = 20;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function scrollElementToTarget(
  targetElement: HTMLElement,
  scrollElement: HTMLDivElement | null | undefined,
  behavior: ScrollBehavior,
): void {
  if (scrollElement && typeof scrollElement.scrollTo === "function") {
    const containerRect = scrollElement.getBoundingClientRect();
    const targetRect = targetElement.getBoundingClientRect();
    const desiredTop = Math.max(
      0,
      scrollElement.scrollTop + (targetRect.top - containerRect.top) - CITATION_SCROLL_TOP_OFFSET_PX,
    );
    scrollElement.scrollTo({ top: desiredTop, behavior });
    return;
  }

  targetElement.scrollIntoView({ behavior, block: "start" });
}

export interface UseCitationScrollOptions {
  chunks: string[];
  segments?: SourceSegment[];
  citationTarget?: SourceCitationTarget | null;
  scrollElement?: HTMLDivElement | null;
  containerRef: RefObject<HTMLDivElement | null>;
  isVirtualized: boolean;
}

export function useCitationScroll({
  chunks,
  segments,
  citationTarget,
  scrollElement,
  containerRef,
  isVirtualized,
}: UseCitationScrollOptions) {
  const targetChunkIndex = useMemo(
    () => resolveCitationChunkIndex(citationTarget, chunks, segments),
    [citationTarget, chunks, segments],
  );

  const scrollRequestId = citationTarget?.requestId;
  const lastScrolledKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (isVirtualized || targetChunkIndex === null) return;

    const scrollKey = `${targetChunkIndex}:${scrollRequestId ?? ""}`;
    if (lastScrolledKeyRef.current === scrollKey) return;

    const root = containerRef.current || scrollElement;
    if (!root) return;

    let cancelled = false;
    let frameId: number | null = null;
    let attempts = 0;

    const runScroll = () => {
      if (cancelled) return;
      if (scrollElement && scrollElement.clientWidth === 0 && attempts < MAX_LAYOUT_WAIT_FRAMES) {
        attempts += 1;
        frameId = requestAnimationFrame(runScroll);
        return;
      }

      const targetElement = root.querySelector<HTMLElement>(
        `[data-chunk-index="${targetChunkIndex}"]`,
      );
      if (!targetElement) return;

      lastScrolledKeyRef.current = scrollKey;
      const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
      scrollElementToTarget(targetElement, scrollElement, behavior);
    };

    runScroll();

    return () => {
      cancelled = true;
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [targetChunkIndex, scrollRequestId, isVirtualized, scrollElement, containerRef]);

  return { targetChunkIndex, scrollRequestId };
}
