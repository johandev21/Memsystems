import { memo, useEffect, useMemo, useRef } from "react";
import { cn } from "@/shared/utils/cn";
import type { SlideElementType, SlidesSlideType } from "../../shapes/slides";
import {
  cleanSlideCopy,
  cleanSlideHeading,
  type ResolvedSlideDesign,
} from "./slide-design-systems";
import styles from "./slide-canvas.module.css";

const SLIDE_WIDTH = 1280;

export interface SlideCanvasProps {
  slide: SlidesSlideType;
  index: number;
  total: number;
  sectionNumber?: number;
  design: ResolvedSlideDesign;
  /** When true, disables text selection and pointer events (used for thumbnails). */
  thumbnail?: boolean;
  /** Optional explicit aria-label for the main stage slide. */
  ariaLabel?: string;
}

function resolveRenderElements(slide: SlidesSlideType): SlideElementType[] {
  const structured = (slide.elements ?? []).filter((el) => el.type !== "shape");
  if (structured.length > 0) return structured;

  const fallback: SlideElementType[] = [];
  if (slide.role === "quote" || slide.layout === "quote") {
    const quoteText = slide.body || slide.bullets?.[0];
    if (quoteText) {
      fallback.push({
        type: "quote",
        quote: quoteText,
        attribution: slide.subtitle,
      });
    }
    return fallback;
  }
  if (slide.bullets && slide.bullets.length > 0) {
    fallback.push({
      type: "bullet-list",
      items: slide.bullets,
      style: slide.layout === "two-column" ? { columns: 2 } : undefined,
    });
  }
  if (slide.body) {
    fallback.push({ type: "text", text: slide.body, style: { variant: "body" } });
  }
  return fallback;
}

function stepsGridClass(count: number): string {
  if (count <= 2) return styles.stepsGrid2;
  if (count === 3) return styles.stepsGrid3;
  if (count === 4) return styles.stepsGrid4;
  return styles.stepsGrid5;
}

function SlideElementsView({
  elements,
  role,
}: {
  elements: SlideElementType[];
  role: string;
}) {
  return (
    <div className="flex flex-col gap-7">
      {elements.map((element, idx) => (
        <SlideElementBlock key={`${element.type}-${idx}`} element={element} role={role} />
      ))}
    </div>
  );
}

function SlideElementBlock({ element, role }: { element: SlideElementType; role: string }) {
  switch (element.type) {
    case "text": {
      const text = cleanSlideCopy(element.text ?? "");
      if (!text) return null;
      const variant = (element.style?.variant as string | undefined) ?? "body";
      const centered = element.style?.align === "center";
      if (variant === "heading") {
        return (
          <p className={cn(styles.textHeading, centered && "text-center")}>
            {cleanSlideHeading(text)}
          </p>
        );
      }
      if (variant === "caption") {
        return <p className={cn(styles.textCaption, centered && "text-center")}>{text}</p>;
      }
      return (
        <p className={cn(styles.textBody, centered && styles.textBodyCenter)}>{text}</p>
      );
    }

    case "bullet-list": {
      const items = (element.items ?? []).slice(0, 6).map(cleanSlideCopy).filter(Boolean);
      if (items.length === 0) return null;
      const twoCols = element.style?.columns === 2 || items.length >= 5;
      const numbered = role === "takeaways";
      const compact = items.length >= 5;

      return (
        <ul className={twoCols ? styles.bulletListTwoCol : styles.bulletList}>
          {items.map((item, idx) => (
            <li key={`${idx}-${item.slice(0, 20)}`} className="flex items-start gap-4">
              {numbered ? (
                <span className={styles.bulletNum}>{idx + 1}</span>
              ) : (
                <span aria-hidden="true" className={styles.bulletDot} />
              )}
              <span className={cn(styles.bulletText, compact && styles.bulletTextCompact)}>
                {item}
              </span>
            </li>
          ))}
        </ul>
      );
    }

    case "card-group": {
      const cards = (element.cards ?? []).slice(0, 6);
      if (cards.length === 0) return null;
      const twoCols = element.columns === 2 || cards.length === 2 || cards.length === 4;
      const compact = cards.length > 3;

      return (
        <div className={twoCols ? styles.columns2 : styles.columns3}>
          {cards.map((card, idx) => (
            <div key={`${idx}-${card.title.slice(0, 20)}`} className="flex flex-col gap-2.5">
              <span className={styles.cardNum}>{idx + 1}</span>
              <h3 className={cn(styles.cardTitle, compact && styles.cardTitleCompact)}>
                {cleanSlideHeading(card.title)}
              </h3>
              {card.body && (
                <p className={cn(styles.cardBody, compact && styles.cardBodyCompact)}>
                  {cleanSlideCopy(card.body)}
                </p>
              )}
            </div>
          ))}
        </div>
      );
    }

    case "comparison": {
      if (!element.left || !element.right) return null;
      const cols = [element.left, element.right];
      return (
        <div className={styles.comparisonGrid}>
          {cols.map((col, colIdx) => (
            <div key={colIdx} className="flex flex-col gap-5">
              <h3
                className={cn(
                  styles.comparisonHeading,
                  colIdx === 0 && styles.comparisonHeadingPrimary,
                )}
              >
                {cleanSlideHeading(col.heading)}
              </h3>
              <ul className="flex flex-col gap-4">
                {col.points.slice(0, 5).map((point, pIdx) => (
                  <li key={pIdx} className="flex items-start gap-3.5">
                    <span
                      aria-hidden="true"
                      className={
                        colIdx === 0 ? styles.comparisonDotLeft : styles.comparisonDotRight
                      }
                    />
                    <span className={styles.comparisonPoint}>{cleanSlideCopy(point)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      );
    }

    case "timeline": {
      const steps = (element.steps ?? []).slice(0, 5);
      if (steps.length === 0) return null;
      const dense = steps.length >= 5;
      return (
        <div className="relative pt-2">
          <div aria-hidden="true" className={styles.timelineTrack} />
          <div className={cn("relative", stepsGridClass(steps.length))}>
            {steps.map((step, idx) => (
              <div key={idx} className="flex flex-col gap-3">
                <div aria-hidden="true" className={styles.timelineNode} />
                <h3 className={cn(styles.stepTitle, dense && styles.stepTitleDense)}>
                  {cleanSlideHeading(step.title)}
                </h3>
                {step.body && (
                  <p className={cn(styles.stepBody, dense && styles.stepBodyDense)}>
                    {cleanSlideCopy(step.body)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "process": {
      const steps = (element.steps ?? []).slice(0, 5);
      if (steps.length === 0) return null;
      const dense = steps.length >= 5;
      return (
        <div className={stepsGridClass(steps.length)}>
          {steps.map((step, idx) => (
            <div key={idx} className="flex flex-col gap-2.5">
              <span className={styles.processNum}>{idx + 1}</span>
              <h3 className={cn(styles.stepTitle, dense && styles.stepTitleDense)}>
                {cleanSlideHeading(step.title)}
              </h3>
              {step.body && (
                <p className={cn(styles.stepBody, dense && styles.stepBodyDense)}>
                  {cleanSlideCopy(step.body)}
                </p>
              )}
            </div>
          ))}
        </div>
      );
    }

    case "statistic": {
      const value = cleanSlideCopy(element.value ?? "");
      const label = cleanSlideHeading(element.label ?? "");
      if (!value || !label) return null;
      return (
        <div className="flex flex-col gap-3 py-2">
          <div className={cn(styles.statValue, value.length > 8 && styles.statValueLong)}>
            {value}
          </div>
          <p className={styles.statLabel}>{label}</p>
          {element.context && (
            <p className={styles.statContext}>{cleanSlideCopy(element.context)}</p>
          )}
        </div>
      );
    }

    case "quote": {
      const quote = cleanSlideCopy(element.quote ?? "");
      if (!quote) return null;
      const stripped = quote.replace(/^[“"«]+|[”"»]+$/g, "");
      return (
        <blockquote className={styles.quoteBlock}>
          <p className={cn(styles.quoteText, stripped.length > 180 && styles.quoteTextLong)}>
            “{stripped}”
          </p>
          {element.attribution && (
            <footer className={styles.quoteAttribution}>
              — {cleanSlideCopy(element.attribution)}
            </footer>
          )}
        </blockquote>
      );
    }

    default:
      return null;
  }
}

function SlideInner({
  slide,
  index,
  sectionNumber,
}: {
  slide: SlidesSlideType;
  index: number;
  sectionNumber?: number;
}) {
  const role = slide.role ?? slide.layout ?? "content";
  const title = cleanSlideHeading(slide.title);
  const subtitle = slide.subtitle ? cleanSlideCopy(slide.subtitle) : undefined;
  const elements = useMemo(() => resolveRenderElements(slide), [slide]);

  if (role === "title") {
    return (
      <div className={styles.coverLayout}>
        <div aria-hidden="true" className={styles.coverRule} />
        <h1 className={cn(styles.coverTitle, title.length > 52 && styles.coverTitleLong)}>
          {title}
        </h1>
        {subtitle && <p className={styles.coverSubtitle}>{subtitle}</p>}
      </div>
    );
  }

  if (role === "section") {
    return (
      <div className={styles.coverLayout}>
        {sectionNumber !== undefined && (
          <span className={styles.sectionNum}>{sectionNumber}</span>
        )}
        <h2 className={cn(styles.sectionTitle, title.length > 48 && styles.sectionTitleLong)}>
          {title}
        </h2>
        {subtitle && <p className={styles.sectionSubtitle}>{subtitle}</p>}
      </div>
    );
  }

  if (role === "closing") {
    return (
      <div className={styles.coverLayout}>
        <h2 className={cn(styles.sectionTitle, title.length > 52 && styles.sectionTitleLong)}>
          {title}
        </h2>
        {subtitle && <p className={styles.sectionSubtitle}>{subtitle}</p>}
        {elements.length > 0 && (
          <div className="mt-10">
            <SlideElementsView elements={elements} role={role} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={styles.contentLayout}>
      <header className="shrink-0">
        <h2 className={cn(styles.contentTitle, title.length > 64 && styles.contentTitleLong)}>
          {title}
        </h2>
        {subtitle && <p className={styles.contentSubtitle}>{subtitle}</p>}
      </header>

      <div className="flex flex-1 flex-col justify-center pt-8">
        <SlideElementsView elements={elements} role={role} />
      </div>

      <span aria-hidden="true" className={styles.pageNum}>
        {index + 1}
      </span>
    </div>
  );
}

export const SlideCanvas = memo(function SlideCanvas({
  slide,
  index,
  sectionNumber,
  design,
  thumbnail = false,
  ariaLabel,
}: SlideCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const update = () => {
      const width = node.clientWidth;
      if (width > 0) {
        node.style.setProperty("--slide-scale", String(width / SLIDE_WIDTH));
      }
    };

    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      data-slide-preset={design.preset}
      role={thumbnail ? undefined : "region"}
      aria-label={thumbnail ? undefined : ariaLabel}
      aria-hidden={thumbnail ? true : undefined}
      className={cn(
        styles.slideTheme,
        styles.canvasViewport,
        "relative w-full aspect-video overflow-hidden",
        thumbnail ? "pointer-events-none select-none" : "select-text",
      )}
    >
      <div className={cn(styles.canvasSurface, thumbnail && styles.canvasSurfaceThumb)}>
        <SlideInner slide={slide} index={index} sectionNumber={sectionNumber} />
      </div>
    </div>
  );
});
