import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Maximize2,
  Minimize2,
  Palette,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { cn } from "@/shared/utils/cn";
import { formatDisplayTitle } from "../utils/format-title";
import type {
  SlideDesignPresetType,
  SlidesContentType,
  SlidesSlideType,
} from "../shapes/slides";
import { slideBodyLines } from "../utils/slides-preview";
import { useSlidesExport } from "../hooks/use-slides-export";
import { SlideCanvas } from "./slides/SlideCanvas";
import styles from "./slides/slide-canvas.module.css";
import {
  cleanSlideHeading,
  resolveSlideDesign,
  SLIDE_DESIGN_PRESET_ORDER,
  SLIDE_DESIGN_SYSTEMS,
  type ResolvedSlideDesign,
} from "./slides/slide-design-systems";

export interface SlidesViewProps {
  materialId: string;
  materialTitle: string;
  content: SlidesContentType;
}

const SEND_CHAT_PROMPT_EVENT = "send-chat-prompt";

function dispatchChatPrompt(promptText: string): void {
  window.dispatchEvent(
    new CustomEvent(SEND_CHAT_PROMPT_EVENT, {
      detail: { prompt: promptText, autoSend: false, focusChat: true },
    }),
  );
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function SlidesView({ materialId, materialTitle, content }: SlidesViewProps) {
  const { t } = useTranslation("viewer");
  const slides = useMemo(() => content.slides ?? [], [content.slides]);

  const [presetOverride, setPresetOverride] = useState<SlideDesignPresetType | undefined>(
    undefined,
  );
  const design = useMemo(
    () => resolveSlideDesign(content.design, presetOverride),
    [content.design, presetOverride],
  );

  // Precompute section ordinal (1, 2, 3...) for section divider slides.
  const sectionNumbers = useMemo(() => {
    const map = new Map<string, number>();
    let count = 0;
    for (const slide of slides) {
      if (slide.role === "section") {
        count += 1;
        map.set(slide.id, count);
      }
    }
    return map;
  }, [slides]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const { isDownloading, downloadPptx } = useSlidesExport(
    materialId,
    materialTitle,
    presetOverride,
  );

  const clampedIndex = slides.length === 0 ? 0 : Math.min(activeIndex, slides.length - 1);
  const activeSlide = slides[clampedIndex];

  const goTo = useCallback(
    (index: number) => {
      if (slides.length === 0) return;
      setActiveIndex((index + slides.length) % slides.length);
    },
    [slides.length],
  );

  const toggleFullscreen = useCallback(async () => {
    const el = stageRef.current;
    if (!el || typeof document === "undefined") return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (typeof el.requestFullscreen === "function") {
        await el.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen rejections (e.g., unsupported or blocked by browser policy)
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (slides.length === 0 || isEditableTarget(event.target)) return;
      if (event.key === "ArrowRight") {
        setActiveIndex((prev) => (prev + 1) % slides.length);
      } else if (event.key === "ArrowLeft") {
        setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
      } else if (
        (event.key === "f" || event.key === "F") &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        void toggleFullscreen();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [slides.length, toggleFullscreen]);

  const handleStudyInChat = () => {
    if (!activeSlide) return;
    const role = activeSlide.role ?? activeSlide.layout ?? "content";
    const lines = slideBodyLines(activeSlide);
    const bullets = (activeSlide.bullets ?? []).map((b, i) => `${i + 1}. ${b}`).join("\n");
    const keyPoints = bullets ? `${t("slides.prompt.keyPoints", { points: bullets })}\n` : "";
    const body = activeSlide.body ? `${t("slides.prompt.body", { body: activeSlide.body })}\n` : "";
    const contentBlock =
      lines.length > 0
        ? `${t("slides.prompt.content", { lines: lines.slice(0, 12).join("\n") })}\n`
        : "";
    dispatchChatPrompt(
      t("slides.prompt.study", {
        number: clampedIndex + 1,
        title: activeSlide.title,
        role,
        deck: formatDisplayTitle(materialTitle),
        subtitle: activeSlide.subtitle || t("slides.prompt.notAvailable"),
        keyPoints,
        body,
        content: contentBlock,
      }),
    );
  };

  if (slides.length === 0) {
    return <div className="p-8 text-center text-text-tertiary">{t("slides.empty")}</div>;
  }

  return (
    <div className="flex w-full max-w-4xl mx-auto flex-col gap-4 animate-in fade-in duration-300 pb-safe pb-16 sm:pb-20 px-2.5 sm:px-4">
      <SlidesHeaderBar
        clampedIndex={clampedIndex}
        totalSlides={slides.length}
        design={design}
        onSelectPreset={setPresetOverride}
        onPresent={toggleFullscreen}
        isDownloading={isDownloading}
        onDownload={downloadPptx}
      />

      <div
        ref={stageRef}
        className={cn("group relative w-full", isFullscreen && styles.stageFullscreen)}
      >
        <div
          className={cn(
            "relative w-full overflow-hidden rounded-xl sm:rounded-2xl border border-surface-border-subtle shadow-sm transition-shadow",
            isFullscreen && cn(styles.stageFrameFullscreen, "shadow-2xl"),
          )}
        >
          <SlideCanvas
            slide={activeSlide}
            index={clampedIndex}
            total={slides.length}
            sectionNumber={sectionNumbers.get(activeSlide.id)}
            design={design}
            ariaLabel={t("slides.previewAlt", {
              number: clampedIndex + 1,
              title: cleanSlideHeading(activeSlide.title),
            })}
          />

          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2 sm:pl-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => goTo(clampedIndex - 1)}
              aria-label={t("slides.previous")}
              className="pointer-events-auto min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 sm:h-9 sm:w-9 rounded-full bg-surface-1/85 text-text-primary hover:bg-surface-1 border border-surface-border-subtle shadow-sm backdrop-blur-md transition-all cursor-pointer touch-manipulation active:scale-97 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-85"
            >
              <ChevronLeft className="size-5" />
            </Button>
          </div>

          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2 sm:pr-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => goTo(clampedIndex + 1)}
              aria-label={t("slides.next")}
              className="pointer-events-auto min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 sm:h-9 sm:w-9 rounded-full bg-surface-1/85 text-text-primary hover:bg-surface-1 border border-surface-border-subtle shadow-sm backdrop-blur-md transition-all cursor-pointer touch-manipulation active:scale-97 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-85"
            >
              <ChevronRight className="size-5" />
            </Button>
          </div>
        </div>

        {isFullscreen && (
          <div className="mt-4 flex items-center gap-3 rounded-full bg-white/10 px-4 py-1.5 text-xs text-white/85 backdrop-blur-md">
            <span className="tabular-nums">
              {t("slides.position", { current: clampedIndex + 1, total: slides.length })}
            </span>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={t("slides.exitPresent")}
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-white/90 hover:bg-white/15 cursor-pointer"
            >
              <Minimize2 className="size-3.5" />
              {t("slides.exitPresent")}
            </button>
          </div>
        )}
      </div>

      <SlideThumbnailStrip
        slides={slides}
        sectionNumbers={sectionNumbers}
        design={design}
        clampedIndex={clampedIndex}
        onSelectSlide={goTo}
      />

      {activeSlide && <SlideSpeakerNotes slide={activeSlide} />}

      <div className="flex justify-center pb-safe">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleStudyInChat}
          className="min-h-11 sm:min-h-8 sm:h-8 px-4 rounded-xl text-xs sm:text-sm font-medium cursor-pointer touch-manipulation active:scale-97 transition-transform"
        >
          {t("slides.studyInChat")}
        </Button>
      </div>
    </div>
  );
}

interface SlidesHeaderBarProps {
  clampedIndex: number;
  totalSlides: number;
  design: ResolvedSlideDesign;
  onSelectPreset: (preset: SlideDesignPresetType) => void;
  onPresent: () => void;
  isDownloading: boolean;
  onDownload: () => void;
}

function SlidesHeaderBar({
  clampedIndex,
  totalSlides,
  design,
  onSelectPreset,
  onPresent,
  isDownloading,
  onDownload,
}: SlidesHeaderBarProps) {
  const { t } = useTranslation("viewer");
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs font-medium text-text-tertiary tabular-nums">
        {t("slides.position", { current: clampedIndex + 1, total: totalSlides })}
      </span>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={t("slides.designPickerAria")}
                className="min-h-11 sm:min-h-8 sm:h-8 rounded-xl text-xs font-medium cursor-pointer touch-manipulation active:scale-97 transition-transform gap-1.5"
              >
                <span
                  aria-hidden="true"
                  data-slide-preset={design.preset}
                  className={cn(styles.slideTheme, "inline-flex items-center -space-x-1")}
                >
                  <span className={cn(styles.swatchBg, "size-3 rounded-full ring-1 ring-foreground/15")} />
                  <span className={cn(styles.swatchPrimary, "size-3 rounded-full ring-1 ring-foreground/15")} />
                </span>
                <span className="hidden sm:inline">{t(`slides.presets.${design.preset}`)}</span>
                <Palette className="size-3.5 sm:hidden" />
              </Button>
            }
          />
          <PopoverContent align="end" className="w-60 p-2 rounded-2xl gap-1">
            {SLIDE_DESIGN_PRESET_ORDER.map((presetKey) => {
              const sys = SLIDE_DESIGN_SYSTEMS[presetKey];
              const active = sys.preset === design.preset;
              return (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => {
                    onSelectPreset(presetKey);
                    setPickerOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "bg-surface-2 text-text-primary"
                      : "text-text-secondary hover:bg-surface-2/60",
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      aria-hidden="true"
                      data-slide-preset={presetKey}
                      className={cn(styles.slideTheme, "flex shrink-0 items-center -space-x-1")}
                    >
                      <span className={cn(styles.swatchBg, "size-3.5 rounded-full ring-1 ring-foreground/15")} />
                      <span className={cn(styles.swatchPrimary, "size-3.5 rounded-full ring-1 ring-foreground/15")} />
                    </span>
                    <span className="truncate">{t(`slides.presets.${presetKey}`)}</span>
                  </span>
                  {active && <Check className="size-3.5 shrink-0 text-primary" />}
                </button>
              );
            })}
          </PopoverContent>
        </Popover>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onPresent}
          aria-label={t("slides.presentAria")}
          className="min-h-11 sm:min-h-8 sm:h-8 rounded-xl text-xs font-medium cursor-pointer touch-manipulation active:scale-97 transition-transform"
        >
          <Maximize2 className="size-3.5" />
          <span className="hidden sm:inline">{t("slides.present")}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onDownload}
          disabled={isDownloading}
          className="min-h-11 sm:min-h-8 sm:h-8 rounded-xl text-xs font-medium cursor-pointer touch-manipulation active:scale-97 transition-transform"
        >
          {isDownloading ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Download className="size-3.5" />
          )}
          {t("slides.exportPptx")}
        </Button>
      </div>
    </div>
  );
}

interface SlideThumbnailStripProps {
  slides: SlidesSlideType[];
  sectionNumbers: Map<string, number>;
  design: ResolvedSlideDesign;
  clampedIndex: number;
  onSelectSlide: (index: number) => void;
}

function SlideThumbnailStrip({
  slides,
  sectionNumbers,
  design,
  clampedIndex,
  onSelectSlide,
}: SlideThumbnailStripProps) {
  const { t } = useTranslation("viewer");

  return (
    <div className="flex gap-2.5 overflow-x-auto pb-1 touch-pan-x overscroll-x-contain">
      {slides.map((slide, index) => {
        const selected = index === clampedIndex;
        return (
          <button
            key={slide.id}
            type="button"
            onClick={() => onSelectSlide(index)}
            aria-label={t("slides.goToSlide", { number: index + 1 })}
            aria-current={selected}
            className={cn(
              "shrink-0 w-28 sm:w-32 overflow-hidden rounded-xl border text-left transition-all cursor-pointer touch-manipulation active:scale-97",
              selected
                ? "border-primary ring-1 ring-primary opacity-100"
                : "border-surface-border-subtle opacity-75 hover:opacity-100",
            )}
          >
            <SlideCanvas
              slide={slide}
              index={index}
              total={slides.length}
              sectionNumber={sectionNumbers.get(slide.id)}
              design={design}
              thumbnail
            />
            <span className="block truncate px-2 py-1 text-xs font-medium text-text-secondary bg-surface-1">
              {index + 1}. {cleanSlideHeading(slide.title)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SlideSpeakerNotes({ slide }: { slide: SlidesSlideType }) {
  const { t } = useTranslation("viewer");
  const notes = slide.speakerNotes ?? slide.notes;
  if (!notes) return null;

  return (
    <div className="rounded-xl border border-surface-border-subtle bg-surface-2/60 p-3 sm:p-4 text-xs leading-relaxed text-text-secondary">
      <p className="whitespace-pre-wrap break-words">{t("slides.speakerNotes", { notes })}</p>
    </div>
  );
}

export default SlidesView;
