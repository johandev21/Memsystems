import { describe, expect, it } from "vitest";
import { splitTextIntoChunks } from "./detect-document-type";
import { normalizeForMatching, resolveCitationChunkIndex } from "./resolve-citation-target";

describe("normalizeForMatching", () => {
  it("strips markdown syntax, escapes, and normalizes punctuation and whitespace", () => {
    expect(
      normalizeForMatching(
        "## 5\\. Plato’s _indirectness_ and [Dialogue](https://example.com) — **notes**",
      ),
    ).toBe("5. plato's indirectness and dialogue - notes");
  });
});

describe("resolveCitationChunkIndex", () => {
  it("matches a quote when locator is null (web, text, markdown sources)", () => {
    const chunks = splitTextIntoChunks(
      [
        "# Aristotle's Logic",
        "Logic begins with primary principles and definitions.",
        "Demonstrations depend on necessary premises that cannot be otherwise.",
        "Later chapters discuss dialectical reasoning.",
      ].join("\n\n"),
    );

    expect(
      resolveCitationChunkIndex(
        {
          locator: null,
          quote: "Demonstrations depend on necessary premises",
        },
        chunks,
      ),
    ).toBe(2);
  });

  it("matches markdown-formatted source text against plain-text quotes", () => {
    const chunks = splitTextIntoChunks(
      [
        "# Plato",
        "Why did Plato write so many works (for example: _Phaedo_, _Symposium_, **Republic**) in which [one character](https://example.com) dominates?",
      ].join("\n\n"),
    );

    expect(
      resolveCitationChunkIndex(
        {
          locator: null,
          quote: "for example: Phaedo, Symposium, Republic in which one character dominates",
        },
        chunks,
      ),
    ).toBe(1);
  });

  it("matches quotes that span across a blank line between adjacent chunks", () => {
    const chunks = splitTextIntoChunks(
      [
        "# Overview",
        "First part of the argument explains the premise.",
        "Second part of the argument draws the conclusion.",
      ].join("\n\n"),
    );

    expect(
      resolveCitationChunkIndex(
        {
          quote: "explains the premise. Second part of the argument draws",
        },
        chunks,
      ),
    ).toBe(1);
  });

  it("disambiguates duplicate quotes using sectionPath", () => {
    const chunks = splitTextIntoChunks(
      [
        "# Chapter 1",
        "## Early Works",
        "This principle recurs throughout the text.",
        "## Late Works",
        "This principle recurs throughout the text.",
      ].join("\n\n"),
    );

    expect(
      resolveCitationChunkIndex(
        {
          quote: "This principle recurs throughout the text.",
          sectionPath: ["Chapter 1", "Late Works"],
        },
        chunks,
      ),
    ).toBe(4);
  });

  it("disambiguates duplicate quotes using surrounding context", () => {
    const chunks = splitTextIntoChunks(
      [
        "# Intro",
        "Alpha preamble about astronomy.",
        "The model converges quickly.",
        "Beta preamble about thermodynamics.",
        "The model converges quickly.",
      ].join("\n\n"),
    );

    expect(
      resolveCitationChunkIndex(
        {
          quote: "The model converges quickly.",
          context: "Beta preamble about thermodynamics. The model converges quickly.",
        },
        chunks,
      ),
    ).toBe(4);
  });

  it("falls back to token-overlap matching when minor formatting or OCR differs", () => {
    const chunks = splitTextIntoChunks(
      [
        "# Methods",
        "We evaluated retrieval precision across twelve benchmark datasets using hybrid dense and sparse scoring.",
        "# Conclusion",
        "Future work will explore multimodal indexing.",
      ].join("\n\n"),
    );

    expect(
      resolveCitationChunkIndex(
        {
          quote: "evaluated retrieval precision across 12 benchmark datasets with hybrid dense sparse scoring",
        },
        chunks,
      ),
    ).toBe(1);
  });

  it("does not false-positive match an unrelated quote", () => {
    const chunks = splitTextIntoChunks(
      [
        "# Introduction",
        "Classical mechanics describes the motion of macroscopic objects.",
      ].join("\n\n"),
    );

    expect(
      resolveCitationChunkIndex(
        {
          quote: "Quantum chromodynamics governs the strong nuclear interaction.",
        },
        chunks,
      ),
    ).toBeNull();
  });

  it("never maps locator.pageNumber to a paragraph index", () => {
    const chunks = splitTextIntoChunks(
      ["# Title", "Paragraph 1", "Paragraph 2", "Paragraph 3"].join("\n\n"),
    );

    expect(
      resolveCitationChunkIndex(
        {
          locator: { pageNumber: 3 },
        },
        chunks,
      ),
    ).toBeNull();
  });

  it("resolves locator.symbol to the matching heading chunk", () => {
    const chunks = splitTextIntoChunks(
      ["# Introduction", "Intro text", "## Deep Architecture", "Architecture details"].join("\n\n"),
    );

    expect(
      resolveCitationChunkIndex(
        {
          locator: { symbol: "Deep Architecture" },
        },
        chunks,
      ),
    ).toBe(2);
  });

  it("resolves unique segment-backed locators and rejects missing or ambiguous segments", () => {
    const uniqueChunks = splitTextIntoChunks("Opening\n\nCited transcript words");
    expect(
      resolveCitationChunkIndex(
        { locator: { startOffsetMs: 1200, endOffsetMs: 2400 } },
        uniqueChunks,
        [{ content: "Cited transcript words", locator: { startOffsetMs: 1200, endOffsetMs: 2400 } }],
      ),
    ).toBe(1);

    expect(
      resolveCitationChunkIndex(
        { locator: { slideNumber: 3 } },
        uniqueChunks,
        [{ content: "Text absent from source", locator: { slideNumber: 3 } }],
      ),
    ).toBeNull();

    const ambiguousChunks = splitTextIntoChunks("Repeated text\n\nRepeated text");
    expect(
      resolveCitationChunkIndex(
        { locator: { startOffsetMs: 1200 } },
        ambiguousChunks,
        [{ content: "Repeated text", locator: { startOffsetMs: 1200 } }],
      ),
    ).toBeNull();
  });

  it("falls back to the deepest matching sectionPath heading when quote is absent", () => {
    const chunks = splitTextIntoChunks(
      [
        "# Plato",
        "General intro.",
        "## 5\\. Plato's indirectness",
        "Detailed table content not matching quote.",
      ].join("\n\n"),
    );

    expect(
      resolveCitationChunkIndex(
        {
          quote: null,
          sectionPath: ["Plato", "5\\. Plato's indirectness"],
        },
        chunks,
      ),
    ).toBe(2);
  });
});
