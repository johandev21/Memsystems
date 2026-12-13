import { describe, expect, it } from "vitest";
import {
  prepareCitationText,
  stripCitationMarkers,
  stripCitationMarkersFromContent,
  readMaterialCitations,
} from "./citation";

describe("stripCitationMarkers", () => {
  it("removes [ref:Rn] citation markers from text", () => {
    expect(stripCitationMarkers("Mitochondria generate energy [ref:R1].")).toBe(
      "Mitochondria generate energy.",
    );
  });

  it("removes markdown-style link reference markers", () => {
    expect(stripCitationMarkers("Osmosis moves water [1](#reference-R2).")).toBe(
      "Osmosis moves water.",
    );
  });
});

describe("stripCitationMarkersFromContent", () => {
  it("strips citation markers recursively from strings, arrays, and objects", () => {
    const input = {
      title: "Cell Biology [ref:R1].",
      explanation: "Mitochondria generate energy [ref:R1].",
      bullets: ["Osmosis moves water [1](#reference-R2).", "Diffusion moves solutes [ref:R3]."],
      nested: {
        detail: "Deeply nested fact [ref:R4].",
      },
    };

    expect(stripCitationMarkersFromContent(input)).toEqual({
      title: "Cell Biology.",
      explanation: "Mitochondria generate energy.",
      bullets: ["Osmosis moves water.", "Diffusion moves solutes."],
      nested: {
        detail: "Deeply nested fact.",
      },
    });
  });

  it("leaves non-string primitive values untouched", () => {
    expect(stripCitationMarkersFromContent(42)).toBe(42);
    expect(stripCitationMarkersFromContent(true)).toBe(true);
    expect(stripCitationMarkersFromContent(null)).toBe(null);
  });
});

describe("readMaterialCitations", () => {
  it("reads citations array from content object", () => {
    const content = {
      citations: [
        {
          citationKey: "R1",
          sourceId: "src-1",
          chunkId: "chk-1",
          quote: "A quoted fact.",
        },
      ],
    };

    const citations = readMaterialCitations(content);
    expect(citations).toHaveLength(1);
    expect(citations[0].citationKey).toBe("R1");
    expect(citations[0].quote).toBe("A quoted fact.");
  });

  it("returns empty array when content has no citations", () => {
    expect(readMaterialCitations({})).toEqual([]);
    expect(readMaterialCitations(null)).toEqual([]);
  });
});

describe("prepareCitationText", () => {
  it("preserves markdown headings, lists, blockquotes, and code blocks while smoothing wrapped prose", () => {
    const input = [
      "Su argumento completo requiere",
      "más que el ejemplo.",
      "## Fenómenos y cosas en sí",
      "El fenómeno es el objeto tal como aparece.",
      "- Primer punto",
      "- Segundo punto",
      "> Una cita relevante",
      "```ts",
      "const a = 1;",
      "const b = 2;",
      "```",
    ].join("\n");

    expect(prepareCitationText(input)).toBe(
      [
        "Su argumento completo requiere más que el ejemplo.",
        "## Fenómenos y cosas en sí",
        "El fenómeno es el objeto tal como aparece.",
        "- Primer punto\n- Segundo punto",
        "> Una cita relevante",
        "```ts\nconst a = 1;\nconst b = 2;\n```",
      ].join("\n\n"),
    );
  });
});
