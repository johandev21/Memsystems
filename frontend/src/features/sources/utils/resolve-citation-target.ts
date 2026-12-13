import type {
  SourceCitationTarget,
  SourceSegment,
  SourceSegmentLocator,
} from "../types/source.types";

const SEGMENT_LOCATOR_KEYS = [
  "slideNumber",
  "startOffsetMs",
  "endOffsetMs",
  "speaker",
  "sheetName",
  "cellRange",
  "lineStart",
  "lineEnd",
  "imageRegion",
] as const;

const HEADING_LINE_PATTERN = /^(#{1,6})\s+(.+)$/;

export function createSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function normalizeForMatching(text: string): string {
  if (!text) return "";
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\\([!#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/[`*_~]+/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function tokenizeContentWords(normalizedText: string): Set<string> {
  const tokens = new Set<string>();
  const matches = normalizedText.match(/[a-z0-9]{2,}/g);
  if (!matches) return tokens;
  for (const token of matches) {
    if (token.length >= 3 || /^\d{2,}$/.test(token)) {
      tokens.add(token);
    }
  }
  return tokens;
}

function extractHeadingFromChunk(chunk: string): { level: number; text: string } | null {
  const firstLine = chunk.trim().split("\n")[0]?.trim() ?? "";
  const match = firstLine.match(HEADING_LINE_PATTERN);
  if (!match) return null;
  const level = match[1].length;
  const text = normalizeForMatching(match[2].replace(/\s+#+\s*$/, ""));
  if (!text) return null;
  return { level, text };
}

function buildChunkSectionPaths(chunks: string[]): string[][] {
  const stack: Array<{ level: number; text: string }> = [];
  const paths: string[][] = [];

  for (const chunk of chunks) {
    const heading = extractHeadingFromChunk(chunk);
    if (heading) {
      while (stack.length > 0 && stack[stack.length - 1].level >= heading.level) {
        stack.pop();
      }
      stack.push(heading);
    }
    paths.push(stack.map((item) => item.text));
  }

  return paths;
}

function headingSegmentMatches(targetSegment: string, chunkHeading: string): boolean {
  if (!targetSegment || !chunkHeading) return false;
  if (chunkHeading === targetSegment) return true;
  if (chunkHeading.includes(targetSegment)) return true;
  const targetSlug = createSlug(targetSegment);
  const headingSlug = createSlug(chunkHeading);
  return Boolean(
    targetSlug && headingSlug && (headingSlug === targetSlug || headingSlug.includes(targetSlug)),
  );
}

function scoreSectionAffinity(
  targetPath: string[] | null | undefined,
  chunkPath: string[],
): number {
  if (!targetPath || targetPath.length === 0 || chunkPath.length === 0) return 0;
  const normalizedTarget = targetPath.map(normalizeForMatching).filter(Boolean);
  if (normalizedTarget.length === 0) return 0;

  let score = 0;
  for (let i = 0; i < normalizedTarget.length; i++) {
    const segment = normalizedTarget[i];
    const weight = i === normalizedTarget.length - 1 ? 3 : 1;
    if (chunkPath.some((heading) => headingSegmentMatches(segment, heading))) {
      score += weight;
    }
  }
  return score;
}

function computeTokenCoverage(queryTokens: Set<string>, candidateText: string): {
  matched: number;
  coverage: number;
} {
  if (queryTokens.size === 0 || !candidateText) return { matched: 0, coverage: 0 };
  const candidateTokens = tokenizeContentWords(candidateText);
  if (candidateTokens.size === 0) return { matched: 0, coverage: 0 };

  let matched = 0;
  for (const token of queryTokens) {
    if (candidateTokens.has(token)) matched += 1;
  }
  return { matched, coverage: matched / queryTokens.size };
}

function findSubstringCandidates(needle: string, normalizedChunks: string[]): number[] {
  const exactMatches: number[] = [];
  for (let i = 0; i < normalizedChunks.length; i++) {
    if (normalizedChunks[i].includes(needle)) {
      exactMatches.push(i);
    }
  }
  if (exactMatches.length > 0) return exactMatches;

  // Handle quotes that cross a blank line between two adjacent blocks
  const pairMatches: number[] = [];
  for (let i = 0; i < normalizedChunks.length - 1; i++) {
    const combined = `${normalizedChunks[i]} ${normalizedChunks[i + 1]}`;
    if (combined.includes(needle)) {
      pairMatches.push(i);
    }
  }
  return pairMatches;
}

function pickBestCandidate(
  candidates: number[],
  normalizedChunks: string[],
  chunkSectionPaths: string[][],
  sectionPath: string[] | null | undefined,
  normalizedContext: string,
  contextTokens: Set<string>,
): number {
  if (candidates.length === 1) return candidates[0];

  let bestIndex = candidates[0];
  let bestScore = -1;

  for (const idx of candidates) {
    const sectionScore = scoreSectionAffinity(sectionPath, chunkSectionPaths[idx] ?? []);
    const windowText = [
      normalizedChunks[idx - 1] ?? "",
      normalizedChunks[idx] ?? "",
      normalizedChunks[idx + 1] ?? "",
    ]
      .filter(Boolean)
      .join(" ");
    const exactContextBonus =
      normalizedContext.length >= 16 && windowText.includes(normalizedContext) ? 20 : 0;
    const contextScore =
      contextTokens.size > 0 ? computeTokenCoverage(contextTokens, windowText).coverage : 0;

    const total = exactContextBonus + sectionScore * 10 + contextScore * 5;
    if (total > bestScore) {
      bestScore = total;
      bestIndex = idx;
    }
  }

  return bestIndex;
}

function extractClauses(normalizedText: string): string[] {
  return normalizedText
    .split(/(?<=[.!?])\s+|\s*;\s*/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 20);
}

function findChunkByText(
  quote: string | null | undefined,
  context: string | null | undefined,
  normalizedChunks: string[],
  chunkSectionPaths: string[][],
  sectionPath: string[] | null | undefined,
): number | null {
  const normalizedQuote = normalizeForMatching(quote ?? "");
  const normalizedContext = normalizeForMatching(context ?? "");
  const contextTokens = tokenizeContentWords(normalizedContext);

  // Pass 1: Direct normalized substring match for quote
  if (normalizedQuote.length >= 12) {
    const matches = findSubstringCandidates(normalizedQuote, normalizedChunks);
    if (matches.length > 0) {
      return pickBestCandidate(
        matches,
        normalizedChunks,
        chunkSectionPaths,
        sectionPath,
        normalizedContext,
        contextTokens,
      );
    }
  }

  // Pass 2: Direct normalized substring match for context
  if (normalizedContext.length >= 16) {
    const matches = findSubstringCandidates(normalizedContext, normalizedChunks);
    if (matches.length > 0) {
      return pickBestCandidate(
        matches,
        normalizedChunks,
        chunkSectionPaths,
        sectionPath,
        normalizedContext,
        contextTokens,
      );
    }
  }

  // Pass 3: Clause/sentence anchor matching from quote (or context)
  const primaryText = normalizedQuote || normalizedContext;
  const clauses = extractClauses(primaryText);
  if (clauses.length > 0) {
    const clauseHits = new Map<number, number>();
    for (const clause of clauses) {
      for (const idx of findSubstringCandidates(clause, normalizedChunks)) {
        clauseHits.set(idx, (clauseHits.get(idx) ?? 0) + 1);
      }
    }
    if (clauseHits.size > 0) {
      const maxHits = Math.max(...clauseHits.values());
      const topCandidates = [...clauseHits.entries()]
        .filter(([, hits]) => hits === maxHits)
        .map(([idx]) => idx);
      return pickBestCandidate(
        topCandidates,
        normalizedChunks,
        chunkSectionPaths,
        sectionPath,
        normalizedContext,
        contextTokens,
      );
    }
  }

  // Pass 4: Token-overlap scoring for minor formatting/OCR divergence
  const queryTokens = tokenizeContentWords(primaryText);
  if (queryTokens.size < 2) return null;

  let bestIndex: number | null = null;
  let bestRank = -1;

  for (let i = 0; i < normalizedChunks.length; i++) {
    const { matched, coverage } = computeTokenCoverage(queryTokens, normalizedChunks[i]);
    const meetsThreshold =
      queryTokens.size >= 4
        ? matched >= 4 && coverage >= 0.55
        : matched === queryTokens.size;

    if (!meetsThreshold) continue;

    const sectionScore = scoreSectionAffinity(sectionPath, chunkSectionPaths[i] ?? []);
    const contextBonus =
      contextTokens.size > 0
        ? computeTokenCoverage(contextTokens, normalizedChunks[i]).coverage
        : 0;

    const rank = coverage * 10 + sectionScore * 2 + contextBonus;
    if (rank > bestRank) {
      bestRank = rank;
      bestIndex = i;
    }
  }

  return bestIndex;
}

function findChunkBySymbol(
  symbol: string,
  chunks: string[],
  normalizedChunks: string[],
): number | null {
  const slug = createSlug(symbol);
  const normalizedSymbol = normalizeForMatching(symbol);
  if (!slug && !normalizedSymbol) return null;

  // Prefer heading chunks first
  for (let i = 0; i < chunks.length; i++) {
    const heading = extractHeadingFromChunk(chunks[i]);
    if (!heading) continue;
    const headingSlug = createSlug(heading.text);
    if (
      (slug && (headingSlug === slug || headingSlug.includes(slug))) ||
      (normalizedSymbol && heading.text.includes(normalizedSymbol))
    ) {
      return i;
    }
  }

  // Fallback to any chunk containing the symbol
  for (let i = 0; i < normalizedChunks.length; i++) {
    const chunkSlug = createSlug(chunks[i]);
    if (
      (slug && chunkSlug.includes(slug)) ||
      (normalizedSymbol && normalizedChunks[i].includes(normalizedSymbol))
    ) {
      return i;
    }
  }

  return null;
}

function findChunkBySegmentLocator(
  locator: SourceSegmentLocator,
  segments: SourceSegment[] | undefined,
  normalizedChunks: string[],
  chunkSectionPaths: string[][],
  sectionPath: string[] | null | undefined,
): number | null {
  const selectedKeys = SEGMENT_LOCATOR_KEYS.filter((key) => locator[key] !== undefined);
  if (!segments || selectedKeys.length === 0) return null;

  const matchingSegments = segments.filter((segment) =>
    selectedKeys.every((key) => {
      const selectedValue = locator[key];
      const segmentValue = segment.locator?.[key];
      if (key === "imageRegion") {
        const selectedRegion = locator.imageRegion;
        const segmentRegion = segment.locator?.imageRegion;
        return Boolean(
          selectedRegion &&
            segmentRegion &&
            selectedRegion.x === segmentRegion.x &&
            selectedRegion.y === segmentRegion.y &&
            selectedRegion.width === segmentRegion.width &&
            selectedRegion.height === segmentRegion.height,
        );
      }
      return selectedValue === segmentValue;
    }),
  );

  if (matchingSegments.length !== 1 || !matchingSegments[0].content) return null;

  const normalizedSegment = normalizeForMatching(matchingSegments[0].content);
  if (!normalizedSegment) return null;

  const matches = findSubstringCandidates(normalizedSegment, normalizedChunks);
  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];

  // If duplicate text exists, only disambiguate when sectionPath clearly distinguishes a winner
  if (sectionPath && sectionPath.length > 0) {
    const scored = matches.map((idx) => ({
      idx,
      score: scoreSectionAffinity(sectionPath, chunkSectionPaths[idx] ?? []),
    }));
    const maxScore = Math.max(...scored.map((s) => s.score));
    const winners = scored.filter((s) => s.score === maxScore && s.score > 0);
    if (winners.length === 1) return winners[0].idx;
  }

  return null;
}

function findChunkBySectionPath(
  sectionPath: string[] | null | undefined,
  chunks: string[],
): number | null {
  if (!sectionPath || sectionPath.length === 0) return null;
  const normalizedSegments = sectionPath.map(normalizeForMatching).filter(Boolean);
  if (normalizedSegments.length === 0) return null;

  for (let segIdx = normalizedSegments.length - 1; segIdx >= 0; segIdx--) {
    const targetSegment = normalizedSegments[segIdx];
    for (let i = 0; i < chunks.length; i++) {
      const heading = extractHeadingFromChunk(chunks[i]);
      if (heading && headingSegmentMatches(targetSegment, heading.text)) {
        return i;
      }
    }
  }

  return null;
}

export function resolveCitationChunkIndex(
  target: SourceCitationTarget | null | undefined,
  chunks: string[],
  segments?: SourceSegment[],
): number | null {
  if (!target || chunks.length === 0) return null;

  const normalizedChunks = chunks.map(normalizeForMatching);
  const chunkSectionPaths = buildChunkSectionPaths(chunks);

  // 1. Prefer matching the actual cited passage (quote / context)
  if (target.quote?.trim() || target.context?.trim()) {
    const textMatch = findChunkByText(
      target.quote,
      target.context,
      normalizedChunks,
      chunkSectionPaths,
      target.sectionPath,
    );
    if (textMatch !== null) return textMatch;
  }

  // 2. Structured locator: symbol (heading / code symbol)
  if (target.locator?.symbol) {
    const symbolMatch = findChunkBySymbol(target.locator.symbol, chunks, normalizedChunks);
    if (symbolMatch !== null) return symbolMatch;
  }

  // 3. Structured locator: segment-backed (timestamps, slides, sheets, lines, regions)
  if (target.locator) {
    const segmentMatch = findChunkBySegmentLocator(
      target.locator,
      segments,
      normalizedChunks,
      chunkSectionPaths,
      target.sectionPath,
    );
    if (segmentMatch !== null) return segmentMatch;
  }

  // 4. Section heading fallback
  if (target.sectionPath && target.sectionPath.length > 0) {
    return findChunkBySectionPath(target.sectionPath, chunks);
  }

  return null;
}
