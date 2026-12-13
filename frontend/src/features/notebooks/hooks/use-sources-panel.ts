import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SourceCitationTarget, SourceSegmentLocator } from "@/features/sources";

export interface OpenSourceViewerDetail {
  sourceId: string;
  locator?: SourceSegmentLocator | null;
  quote?: string | null;
  context?: string | null;
  sectionPath?: string[] | null;
}

function buildCitationTarget(
  detail: Omit<OpenSourceViewerDetail, "sourceId">,
  requestId: number,
): SourceCitationTarget | null {
  const hasLocator = Boolean(detail.locator && Object.keys(detail.locator).length > 0);
  const hasQuote = Boolean(detail.quote?.trim());
  const hasContext = Boolean(detail.context?.trim());
  const hasSectionPath = Boolean(detail.sectionPath && detail.sectionPath.length > 0);

  if (!hasLocator && !hasQuote && !hasContext && !hasSectionPath) {
    return null;
  }

  return {
    locator: detail.locator ?? null,
    quote: detail.quote ?? null,
    context: detail.context ?? null,
    sectionPath: detail.sectionPath ?? null,
    requestId,
  };
}

export function useSourcesPanel() {
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [citationTarget, setCitationTarget] = useState<SourceCitationTarget | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const handleOpenSource = (event: Event) => {
      const detail = (event as CustomEvent<OpenSourceViewerDetail>).detail;
      if (detail?.sourceId) {
        requestIdRef.current += 1;
        setSelectedSourceId(detail.sourceId);
        setCitationTarget(buildCitationTarget(detail, requestIdRef.current));
      }
    };

    window.addEventListener("open-source-viewer", handleOpenSource);
    return () => window.removeEventListener("open-source-viewer", handleOpenSource);
  }, []);

  const handleSelectSource = useCallback(
    (id: string | null, target?: SourceCitationTarget | null) => {
      setSelectedSourceId(id);
      if (!target) {
        setCitationTarget(null);
        return;
      }
      requestIdRef.current += 1;
      setCitationTarget({
        ...target,
        requestId: target.requestId ?? requestIdRef.current,
      });
    },
    [],
  );

  return useMemo(
    () => ({
      selectedSourceId,
      setSelectedSourceId: handleSelectSource,
      citationTarget,
      setCitationTarget,
    }),
    [selectedSourceId, handleSelectSource, citationTarget],
  );
}

export type UseSourcesPanelReturn = ReturnType<typeof useSourcesPanel>;
