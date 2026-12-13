import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { VirtualizedDocumentContainer } from "./virtualized-document-container";

function createMockScrollContainer() {
  const el = document.createElement("div");
  const scrollToMock = vi.fn<(options?: ScrollToOptions | number, y?: number) => void>();
  Object.defineProperty(el, "clientHeight", { value: 600 });
  Object.defineProperty(el, "clientWidth", { value: 800 });
  Object.defineProperty(el, "scrollHeight", { value: 5000 });
  Object.defineProperty(el, "offsetHeight", { value: 600 });
  Object.defineProperty(el, "offsetWidth", { value: 800 });
  Object.defineProperty(el, "scrollTop", { value: 0, writable: true });
  el.scrollTo = scrollToMock as HTMLDivElement["scrollTo"];
  el.getBoundingClientRect = () => ({
    width: 800,
    height: 600,
    top: 0,
    left: 0,
    bottom: 600,
    right: 800,
    x: 0,
    y: 0,
    toJSON: () => {},
  });
  return { el, scrollToMock };
}

function getCitationScrollCalls(
  scrollToMock: ReturnType<typeof vi.fn<(options?: ScrollToOptions | number, y?: number) => void>>,
): ScrollToOptions[] {
  return scrollToMock.mock.calls
    .map((args) => args[0])
    .filter(
      (arg): arg is ScrollToOptions =>
        typeof arg === "object" && arg !== null && typeof arg.behavior === "string",
    );
}

describe("VirtualizedDocumentContainer", () => {
  it("renders virtual items with custom getItemKey", () => {
    const items = ["Item A", "Item B", "Item C"];
    const { el: scrollElement } = createMockScrollContainer();

    const { container } = render(
      <VirtualizedDocumentContainer
        items={items}
        scrollElement={scrollElement}
        getItemKey={(item, index) => `custom-${index}-${item}`}
        renderItem={(item) => <div>{item}</div>}
      />,
    );

    const renderedItems = container.querySelectorAll("[data-index]");
    expect(renderedItems.length).toBeGreaterThan(0);
  });

  it("returns null when items array is empty", () => {
    const { el: scrollElement } = createMockScrollContainer();

    const { container } = render(
      <VirtualizedDocumentContainer
        items={[]}
        scrollElement={scrollElement}
        renderItem={(item: string) => <div>{item}</div>}
      />,
    );

    expect(container.firstChild).toBeNull();
  });

  it("performs a two-step approach and smooth settle scroll for far targets", () => {
    const rafCallbacks: FrameRequestCallback[] = [];
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    const offsetHeightSpy = vi
      .spyOn(HTMLElement.prototype, "offsetHeight", "get")
      .mockReturnValue(60);
    const rectSpy = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      width: 800,
      height: 60,
      top: 0,
      left: 0,
      bottom: 60,
      right: 800,
      x: 0,
      y: 0,
      toJSON: () => {},
    });

    const items = Array.from({ length: 60 }, (_, i) => `Paragraph ${i}`);
    const { el: scrollElement, scrollToMock } = createMockScrollContainer();

    render(
      <VirtualizedDocumentContainer
        items={items}
        scrollElement={scrollElement}
        estimateSize={() => 60}
        targetIndex={40}
        scrollRequestId={1}
        renderItem={(item) => <div>{item}</div>}
      />,
    );

    // Step 1: instant approach jump close to target (40 * 60 = 2400; desired = 2352; approach = 2152)
    const afterApproach = getCitationScrollCalls(scrollToMock);
    expect(afterApproach).toHaveLength(1);
    expect(afterApproach[0]).toEqual({ top: 2152, behavior: "auto" });

    // Step 2: smooth settle on next animation frame into exact top-offset position (2352)
    expect(rafCallbacks).toHaveLength(1);
    rafCallbacks[0](16);
    const afterSettle = getCitationScrollCalls(scrollToMock);
    expect(afterSettle).toHaveLength(2);
    expect(afterSettle[1]).toEqual({ top: 2352, behavior: "smooth" });

    offsetHeightSpy.mockRestore();
    rectSpy.mockRestore();
    rafSpy.mockRestore();
  });

  it("re-triggers scroll when scrollRequestId changes for the same targetIndex", () => {
    const items = Array.from({ length: 40 }, (_, i) => `Paragraph ${i}`);
    const { el: scrollElement, scrollToMock } = createMockScrollContainer();

    const { rerender } = render(
      <VirtualizedDocumentContainer
        items={items}
        scrollElement={scrollElement}
        estimateSize={() => 60}
        targetIndex={2}
        scrollRequestId={1}
        renderItem={(item) => <div>{item}</div>}
      />,
    );

    const firstCalls = getCitationScrollCalls(scrollToMock);
    expect(firstCalls).toHaveLength(1);
    expect(firstCalls[0].behavior).toBe("smooth");

    rerender(
      <VirtualizedDocumentContainer
        items={items}
        scrollElement={scrollElement}
        estimateSize={() => 60}
        targetIndex={2}
        scrollRequestId={2}
        renderItem={(item) => <div>{item}</div>}
      />,
    );

    const secondCalls = getCitationScrollCalls(scrollToMock);
    expect(secondCalls).toHaveLength(2);
    expect(secondCalls[1].behavior).toBe("smooth");
  });
});
