import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SlidesView } from "./SlidesView";
import type { SlidesContentType } from "../shapes/slides";

const content: SlidesContentType = {
  design: { preset: "editorial" },
  slides: [
    {
      id: "s1",
      role: "title",
      title: "Opening Title",
      subtitle: "Concise framing for the talk",
    },
    {
      id: "s2",
      role: "comparison",
      title: "01. KEY IDEAS · CONTRAST",
      elements: [
        {
          type: "comparison",
          left: { heading: "Approach A", points: ["First point · detail"] },
          right: { heading: "Approach B", points: ["Second point"] },
        },
      ],
    },
  ],
};

describe("SlidesView", () => {
  it("renders native slide canvas sequentially with a counter", () => {
    const { container } = render(
      <SlidesView materialId="m1" materialTitle="deck-slides" content={{ ...content }} />,
    );
    expect(container.textContent).toContain("Slide 1 / 2");
    expect(screen.getByRole("region", { name: /Preview of slide 1: Opening Title/ })).toBeDefined();
    expect(container.textContent).toContain("Concise framing for the talk");
  });

  it("advances slides with next/previous controls and applies anti-slop cleanup", () => {
    const { container } = render(
      <SlidesView materialId="m1" materialTitle="deck-slides" content={{ ...content }} />,
    );
    fireEvent.click(screen.getByLabelText("Next slide"));
    expect(container.textContent).toContain("Slide 2 / 2");
    expect(container.textContent).toContain("Approach A");
    // Anti-slop: middle dots and leading-zero ALL CAPS are cleaned
    expect(container.textContent).not.toContain(" · ");
    expect(container.textContent).not.toContain("01.");
    fireEvent.click(screen.getByLabelText("Previous slide"));
    expect(container.textContent).toContain("Slide 1 / 2");
  });

  it("exposes style picker, fullscreen present, and pptx export actions", () => {
    render(<SlidesView materialId="m1" materialTitle="deck-slides" content={{ ...content }} />);
    expect(screen.getByRole("button", { name: /Choose slide visual style/ })).toBeDefined();
    expect(screen.getByRole("button", { name: /Present fullscreen/ })).toBeDefined();
    expect(screen.getByRole("button", { name: /Export \.pptx/ })).toBeDefined();
  });

  it("renders legacy slides without previews using native SlideCanvas", () => {
    const legacyDeck: SlidesContentType = {
      design: { preset: "light" },
      slides: [
        {
          id: "s1",
          role: "content",
          title: "Legacy Slide",
          bullets: ["First legacy bullet"],
        },
      ],
    };
    const { container } = render(
      <SlidesView materialId="m1" materialTitle="deck-slides" content={legacyDeck} />,
    );
    expect(container.textContent).toContain("Legacy Slide");
    expect(container.textContent).toContain("First legacy bullet");
  });
});
