import { memo, useMemo } from "react";
import { normalizeSearchText, tokenizeSearchQuery } from "./use-tree-search";

export interface HighlightMatchProps {
  text: string;
  query?: string;
  className?: string;
  highlightClassName?: string;
}

interface HighlightSegment {
  text: string;
  highlighted: boolean;
  key: string;
}

const COMBINING_DIACRITIC_RE = /[\u0300-\u036f]/;

function buildNormalizedIndexMap(text: string): {
  normalized: string;
  indexMap: Array<{ start: number; end: number }>;
} {
  let normalized = "";
  const indexMap: Array<{ start: number; end: number }> = [];

  let i = 0;
  while (i < text.length) {
    const unitStart = i;
    const codePoint = text.codePointAt(i);
    i += codePoint !== undefined && codePoint > 0xffff ? 2 : 1;

    while (i < text.length && COMBINING_DIACRITIC_RE.test(text[i]!)) {
      i += 1;
    }
    const unitEnd = i;

    const normUnit = normalizeSearchText(text.slice(unitStart, unitEnd));
    for (let j = 0; j < normUnit.length; j += 1) {
      normalized += normUnit[j];
      indexMap.push({ start: unitStart, end: unitEnd });
    }
  }

  return { normalized, indexMap };
}

function computeHighlightSegments(text: string, query: string): HighlightSegment[] | null {
  const tokens = tokenizeSearchQuery(query);
  if (tokens.length === 0) return null;

  const { normalized, indexMap } = buildNormalizedIndexMap(text);
  if (!normalized) return null;

  const ranges: Array<{ start: number; end: number }> = [];
  for (const token of tokens) {
    let pos = normalized.indexOf(token, 0);
    while (pos !== -1) {
      const startEntry = indexMap[pos];
      const endEntry = indexMap[pos + token.length - 1];
      if (startEntry && endEntry) {
        ranges.push({ start: startEntry.start, end: endEntry.end });
      }
      pos = normalized.indexOf(token, pos + 1);
    }
  }

  if (ranges.length === 0) return null;

  ranges.sort((a, b) => a.start - b.start || a.end - b.end);

  const merged: Array<{ start: number; end: number }> = [];
  for (const range of ranges) {
    const prev = merged[merged.length - 1];
    if (prev && range.start <= prev.end) {
      prev.end = Math.max(prev.end, range.end);
    } else {
      merged.push({ start: range.start, end: range.end });
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const { start, end } of merged) {
    if (start > cursor) {
      segments.push({
        text: text.slice(cursor, start),
        highlighted: false,
        key: `${cursor}:${start}:plain`,
      });
    }
    segments.push({
      text: text.slice(start, end),
      highlighted: true,
      key: `${start}:${end}:mark`,
    });
    cursor = end;
  }

  if (cursor < text.length) {
    segments.push({
      text: text.slice(cursor),
      highlighted: false,
      key: `${cursor}:${text.length}:plain`,
    });
  }

  return segments;
}

export const HighlightMatch = memo(function HighlightMatch({
  text,
  query,
  className,
  highlightClassName = "bg-primary/20 text-foreground font-semibold rounded-xs px-0.5",
}: HighlightMatchProps) {
  const segments = useMemo(() => {
    if (!query || !query.trim()) {
      return null;
    }
    return computeHighlightSegments(text, query);
  }, [text, query]);

  if (!segments) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className}>
      {segments.map(({ text: part, highlighted, key }) =>
        highlighted ? (
          <mark key={key} className={highlightClassName}>
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </span>
  );
});
