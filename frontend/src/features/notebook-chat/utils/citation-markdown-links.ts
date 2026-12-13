import type { CitedSourceDTO } from "../api/chat";

export {
  getCitationExcerpt as getReferenceExcerpt,
  getCitationLocatorLabel as getReferenceLocatorLabel,
  getSafeCitationUrl as getSafeReferenceUrl,
} from "../citations/citation";

const REFERENCE_HREF_PREFIX = "#reference-";
const REF_MARKER_PATTERN =
  /`?\[ref:([a-zA-Z0-9_-]+(?:\s*[,;]\s*(?:ref:)?[a-zA-Z0-9_-]+)*)\]`?/gi;
const LINK_SHAPE_PATTERN = /`?\[(\d+)\]\(#reference-([a-zA-Z0-9_-]+)\)`?/gi;
const EVIDENCE_MARKER_PATTERN =
  /\[evidence\s+([a-zA-Z0-9_-]+(?:\s*[,;]\s*(?:evidence\s+)?[a-zA-Z0-9_-]+)*)\](?!\()/gi;
const SHORTHAND_MARKER_PATTERN =
  /\[([a-zA-Z0-9_-]+(?:\s*[,;]\s*[a-zA-Z0-9_-]+)*)\](?!\()/g;
const PURE_REFERENCE_LINKS_PATTERN = /^(?:\[\d+\]\(#reference-[a-zA-Z0-9_-]+\)\s*)+$/i;
const TRAILING_REFERENCE_PATTERN = /\s*\[ref:[^\]\n]*$/i;
const TRAILING_LINK_SHAPE_PATTERN = /\s*`?\[\d+\]\(#reference-[^\s)\n]*$/i;
const ADJACENT_CITATION_LINKS_PATTERN = /(\]\(#reference-[^)\s]+\))(?=\[)/gi;
const FENCED_BLOCK_SPLIT = /(```[\s\S]*?(?:```|$))/g;
const INLINE_CODE_SPLIT = /(`+[^`\n]*`+)/g;

export interface PreparedReferenceMessage {
  markdown: string;
  inlineCitationKeys: Set<string>;
}

export function prepareReferenceMessage(
  text: string,
  references: CitedSourceDTO[],
  isStreaming: boolean,
): PreparedReferenceMessage {
  const referencesByKey = new Map(
    references.map((reference) => [reference.citationKey.toUpperCase(), reference]),
  );
  const inlineCitationKeys = new Set<string>();

  let sourceText = text;
  if (isStreaming) {
    sourceText = sourceText
      .replace(TRAILING_REFERENCE_PATTERN, "")
      .replace(TRAILING_LINK_SHAPE_PATTERN, "");
  }

  const resolveRefMarker = (_marker: string, rawKeys: string): string => {
    const keys = rawKeys
      .split(/[,;]/)
      .map((part) => part.trim().replace(/^ref:/i, "").toUpperCase())
      .filter(Boolean);
    const links: string[] = [];
    for (const key of keys) {
      const reference = referencesByKey.get(key);
      if (!reference) continue;
      inlineCitationKeys.add(reference.citationKey);
      links.push(createReferenceMarkdownLink(reference));
    }
    return links.join(" ");
  };

  const resolveLinkShape = (_marker: string, displayNumber: string, rawKey: string): string => {
    const reference = referencesByKey.get(rawKey.toUpperCase());
    if (!reference) return displayNumber;

    inlineCitationKeys.add(reference.citationKey);
    return createReferenceMarkdownLink(reference);
  };

  const resolveEvidenceMarker = (marker: string, rawKeys: string): string => {
    const keys = rawKeys
      .split(/[,;]/)
      .map((part) => part.trim().replace(/^evidence\s+/i, "").toUpperCase())
      .filter(Boolean);
    if (keys.length === 0 || !keys.every((key) => referencesByKey.has(key))) {
      return marker;
    }
    return keys
      .map((key) => {
        const reference = referencesByKey.get(key)!;
        inlineCitationKeys.add(reference.citationKey);
        return createReferenceMarkdownLink(reference);
      })
      .join(" ");
  };

  const resolveShorthandMarker = (marker: string, rawKeys: string): string => {
    const keys = rawKeys
      .split(/[,;]/)
      .map((part) => part.trim().toUpperCase())
      .filter(Boolean);
    if (keys.length === 0 || !keys.every((key) => referencesByKey.has(key))) {
      return marker;
    }
    return keys
      .map((key) => {
        const reference = referencesByKey.get(key)!;
        inlineCitationKeys.add(reference.citationKey);
        return createReferenceMarkdownLink(reference);
      })
      .join(" ");
  };

  const normalizeProse = (prose: string): string =>
    prose
      .replace(REF_MARKER_PATTERN, resolveRefMarker)
      .replace(LINK_SHAPE_PATTERN, resolveLinkShape)
      .replace(EVIDENCE_MARKER_PATTERN, resolveEvidenceMarker)
      .replace(SHORTHAND_MARKER_PATTERN, resolveShorthandMarker);

  const containsKnownCitation = (value: string): boolean => {
    let match: RegExpExecArray | null;
    REF_MARKER_PATTERN.lastIndex = 0;
    while ((match = REF_MARKER_PATTERN.exec(value)) !== null) {
      const keys = match[1]
        .split(/[,;]/)
        .map((part) => part.trim().replace(/^ref:/i, "").toUpperCase())
        .filter(Boolean);
      if (keys.some((key) => referencesByKey.has(key))) return true;
    }
    LINK_SHAPE_PATTERN.lastIndex = 0;
    while ((match = LINK_SHAPE_PATTERN.exec(value)) !== null) {
      if (referencesByKey.has(match[2].toUpperCase())) return true;
    }
    const trimmed = value.trim();
    if (!trimmed) return false;
    const candidate = trimmed
      .replace(EVIDENCE_MARKER_PATTERN, (marker, rawKeys: string) => {
        const keys = rawKeys
          .split(/[,;]/)
          .map((part) => part.trim().replace(/^evidence\s+/i, "").toUpperCase())
          .filter(Boolean);
        if (keys.length === 0 || !keys.every((key) => referencesByKey.has(key))) {
          return marker;
        }
        return keys
          .map((key) => createReferenceMarkdownLink(referencesByKey.get(key)!))
          .join(" ");
      })
      .replace(SHORTHAND_MARKER_PATTERN, (marker, rawKeys: string) => {
        const keys = rawKeys
          .split(/[,;]/)
          .map((part) => part.trim().toUpperCase())
          .filter(Boolean);
        if (keys.length === 0 || !keys.every((key) => referencesByKey.has(key))) {
          return marker;
        }
        return keys
          .map((key) => createReferenceMarkdownLink(referencesByKey.get(key)!))
          .join(" ");
      });
    return candidate !== trimmed && PURE_REFERENCE_LINKS_PATTERN.test(candidate);
  };

  const normalizeInlineChunk = (chunk: string): string => {
    if (!INLINE_CODE_SPLIT.source) return normalizeProse(chunk);
    const parts = chunk.split(INLINE_CODE_SPLIT);
    return parts
      .map((part) => {
        if (!part) return part;
        if (part.startsWith("`")) {
          const inner = part.replace(/^`+|`+$/g, "");
          if (containsKnownCitation(inner)) return normalizeProse(inner);
          return part;
        }
        return normalizeProse(part);
      })
      .join("");
  };

  let markdown = sourceText
    .split(FENCED_BLOCK_SPLIT)
    .map((chunk) => {
      if (chunk.startsWith("```")) return chunk;
      return normalizeInlineChunk(chunk);
    })
    .join("")
    .replace(ADJACENT_CITATION_LINKS_PATTERN, "$1 ");

  for (const reference of references) {
    if (reference.schemaVersion !== 0) continue;

    const legacyLabel = `(${reference.title})`;
    if (!markdown.includes(legacyLabel)) continue;

    inlineCitationKeys.add(reference.citationKey);
    markdown = markdown.replaceAll(legacyLabel, createReferenceMarkdownLink(reference));
  }

  return {
    markdown,
    inlineCitationKeys,
  };
}

export function createReferenceMarkdownLink(reference: CitedSourceDTO): string {
  const label = typeof reference.number === "number" ? String(reference.number) : "\u2022";
  return `[${label}](${REFERENCE_HREF_PREFIX}${reference.citationKey})`;
}

export function getReferenceKeyFromHref(href?: string): string | null {
  if (!href || !href.toLowerCase().startsWith(REFERENCE_HREF_PREFIX)) return null;

  try {
    return decodeURIComponent(href.slice(REFERENCE_HREF_PREFIX.length));
  } catch {
    return null;
  }
}
