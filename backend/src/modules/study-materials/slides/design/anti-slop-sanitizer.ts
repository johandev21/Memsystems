/**
 * Deterministic anti-AI-slop text sanitizer for slide content.
 * Enforces human-grade-presentations rules:
 *  - Zero middle dots (` · `)
 *  - No leading-zero numbering (`01`, `02`, ...)
 *  - No gratuitous ALL CAPS on titles/labels (preserving genuine acronyms)
 */

const MIDDLE_DOT_RE = /\s*[·•]\s+/g;
const STANDALONE_MIDDLE_DOT_RE = /\s+·\s+/g;
const LEADING_ZERO_STEP_RE = /^0([1-9])(?=\s*[.):\-–—]|\s+\S)/;

/**
 * Strips middle dots (` · `) from slide copy, replacing them with clean
 * punctuation (`: ` for short lead-in pairs, `, ` otherwise).
 */
export function stripMiddleDots(input: string): string {
  if (!input.includes('·')) return input;
  let result = input.replace(STANDALONE_MIDDLE_DOT_RE, ', ');
  result = result.replace(/\s*·\s*/g, ', ');
  result = result.replace(MIDDLE_DOT_RE, (match) =>
    match.includes('·') ? ', ' : match,
  );
  return result.replace(/,\s*,/g, ',').trim();
}

/**
 * Normalizes leading-zero numbering (`01. Contexto` -> `1. Contexto`,
 * `02 Paso` -> `2 Paso`).
 */
export function normalizeLeadingZeroNumbering(input: string): string {
  return input.replace(LEADING_ZERO_STEP_RE, '$1');
}

function isLikelyAcronym(word: string): boolean {
  const letters = word.replace(/[^A-Za-zÁÉÍÓÚÜÑ]/g, '');
  if (letters.length === 0) return false;
  return letters.length <= 5 && letters === letters.toUpperCase();
}

/**
 * Converts gratuitous ALL-CAPS headings/labels into natural Sentence case,
 * while leaving normal mixed-case text and genuine acronyms untouched.
 */
export function normalizeAllCapsHeading(input: string): string {
  const trimmed = input.trim();
  const letters = trimmed.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '');
  if (letters.length < 6) return trimmed;
  if (letters !== letters.toUpperCase()) return trimmed;

  const words = trimmed.split(/\s+/);
  // Single short acronym token
  if (words.length === 1 && isLikelyAcronym(words[0])) return trimmed;

  return words
    .map((word, idx) => {
      if (idx === 0) {
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      }
      return word.toLowerCase();
    })
    .join(' ');
}

/**
 * Applies full anti-slop sanitization to a slide heading, label, or card title.
 */
export function sanitizeSlideHeading(input: string): string {
  const withoutDots = stripMiddleDots(input);
  const withoutZeros = normalizeLeadingZeroNumbering(withoutDots);
  return normalizeAllCapsHeading(withoutZeros);
}

/**
 * Applies anti-slop sanitization to body copy, bullets, and descriptions.
 */
export function sanitizeSlideCopy(input: string): string {
  const withoutDots = stripMiddleDots(input);
  return normalizeLeadingZeroNumbering(withoutDots);
}
