import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/utils/cn";
import type { SourceCitationTarget, SourceWithContent } from "../../types/source.types";
import { sourceDisplayTitle } from "../../utils/source-display-title";
import { MarkdownDocumentViewer } from "../renderers/markdown-document-viewer";
import type { ReaderControls } from "./source-content-types";

export interface SourceDocumentProps {
  source: SourceWithContent;
  controls: ReaderControls;
  forceFullscreen?: boolean;
  citationTarget?: SourceCitationTarget | null;
}

export function SourceDocument({
  source,
  controls,
  forceFullscreen,
  citationTarget,
}: SourceDocumentProps) {
  const showImagePreview = source.modality === "image" && Boolean(source.mediaUrl);

  return (
    <div className="flex-1 min-h-0 overflow-hidden">
      <ScrollableDocumentContainer controls={controls}>
        {showImagePreview && source.mediaUrl && (
          <SourceImagePreview
            key={source.mediaUrl}
            mediaUrl={source.mediaUrl}
            alt={sourceDisplayTitle(source)}
            controls={controls}
            forceFullscreen={forceFullscreen}
          />
        )}
        <MarkdownDocumentViewer
          content={source.rawText}
          segments={source.segments}
          citationTarget={citationTarget}
          scrollElement={controls.scrollElement}
        />
      </ScrollableDocumentContainer>
    </div>
  );
}

function SourceImagePreview({
  mediaUrl,
  alt,
  controls,
  forceFullscreen,
}: {
  mediaUrl: string;
  alt: string;
  controls: ReaderControls;
  forceFullscreen?: boolean;
}) {
  const { t } = useTranslation("sources");
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (failed) return null;

  const toggleLabel = controls.isFullscreen
    ? t("reader.exitFullscreen")
    : t("reader.fullscreenMode");

  const frame = (
    <div
      className={cn(
        "relative flex w-full items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-muted/20",
        !loaded && "min-h-40",
      )}
    >
      {!loaded && <div aria-hidden="true" className="absolute inset-0 animate-pulse bg-muted/40" />}
      <img
        src={mediaUrl}
        alt={alt}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={cn(
          "w-full object-contain transition-opacity duration-200",
          controls.isEffectivelyFullscreen ? "max-h-128" : "max-h-80",
          loaded ? "opacity-100" : "opacity-0",
        )}
      />
    </div>
  );

  if (forceFullscreen) {
    return <div className="w-full">{frame}</div>;
  }

  return (
    <button
      type="button"
      onClick={controls.toggleFullscreen}
      aria-label={toggleLabel}
      title={toggleLabel}
      className={cn(
        "block w-full cursor-pointer rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        !controls.isEffectivelyFullscreen && "mb-4",
      )}
    >
      {frame}
    </button>
  );
}

function ScrollableDocumentContainer({
  controls,
  children,
}: {
  controls: ReaderControls;
  children: ReactNode;
}) {
  const { setScrollElement, isEffectivelyFullscreen } = controls;
  return (
    <div
      ref={setScrollElement}
      data-select-all-scope="source-reader"
      data-select-all-priority={isEffectivelyFullscreen ? "fullscreen" : undefined}
      className="h-full w-full overflow-y-auto overscroll-contain"
    >
      <div
        className={cn(
          "w-full flex flex-col",
          isEffectivelyFullscreen
            ? "px-4 sm:px-8 py-4 sm:py-6 max-w-4xl mx-auto gap-4"
            : "p-3 sm:p-4",
        )}
      >
        {children}
      </div>
    </div>
  );
}
