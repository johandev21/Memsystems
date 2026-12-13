import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useScopedSelectAll } from "./use-scoped-select-all";

function WorkspaceHarness({
  showSourceReader = false,
  showMaterialViewer = false,
  fullscreenSource = false,
  showDialog = false,
  hideMaterialViewer = false,
}: {
  showSourceReader?: boolean;
  showMaterialViewer?: boolean;
  fullscreenSource?: boolean;
  showDialog?: boolean;
  hideMaterialViewer?: boolean;
}) {
  useScopedSelectAll();

  return (
    <div>
      <header className="select-none">
        <h2>Sources</h2>
      </header>

      {showSourceReader && (
        <div
          data-testid="source-reader"
          data-select-all-scope="source-reader"
          data-select-all-priority={fullscreenSource ? "fullscreen" : undefined}
        >
          <p>Source document paragraph</p>
        </div>
      )}

      <section>
        <header className="select-none">
          <h2>Chat</h2>
        </header>
        <div
          role="log"
          tabIndex={0}
          data-testid="chat-scope"
          data-select-all-scope="chat"
          data-select-all-default="true"
        >
          <p>Notebook description text</p>
          <p>Assistant response message</p>
        </div>
        <textarea aria-label="Composer" defaultValue="Draft prompt in composer" />
      </section>

      {showMaterialViewer && (
        <div hidden={hideMaterialViewer}>
          <div data-testid="material-viewer" data-select-all-scope="material-viewer">
            <p>Study material quiz question</p>
          </div>
        </div>
      )}

      {showDialog && (
        <div role="dialog" aria-modal="true">
          <p>Dialog content</p>
        </div>
      )}
    </div>
  );
}

describe("useScopedSelectAll", () => {
  afterEach(() => {
    window.getSelection()?.removeAllRanges();
  });

  it("selects only the default chat scope (description + messages) on Ctrl+A with neutral focus", () => {
    render(<WorkspaceHarness />);

    const event = new KeyboardEvent("keydown", {
      key: "a",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    const selectedText = window.getSelection()?.toString() ?? "";
    expect(selectedText).toContain("Notebook description text");
    expect(selectedText).toContain("Assistant response message");
    expect(selectedText).not.toContain("Sources");
    expect(selectedText).not.toContain("Chat");
    expect(selectedText).not.toContain("Draft prompt in composer");
  });

  it("supports Cmd+A (metaKey) as well", () => {
    render(<WorkspaceHarness />);

    const event = new KeyboardEvent("keydown", {
      key: "a",
      metaKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(window.getSelection()?.toString()).toContain("Assistant response message");
  });

  it("does not intercept Ctrl+A when focus is inside the composer textarea", () => {
    render(<WorkspaceHarness />);
    const composer = screen.getByLabelText("Composer");
    composer.focus();

    const event = new KeyboardEvent("keydown", {
      key: "a",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    composer.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(window.getSelection()?.toString()).toBe("");
  });

  it("selects the source reader content after clicking inside it", () => {
    render(<WorkspaceHarness showSourceReader />);
    const sourceParagraph = screen.getByText("Source document paragraph");
    fireEvent.pointerDown(sourceParagraph);

    const event = new KeyboardEvent("keydown", {
      key: "a",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    const selectedText = window.getSelection()?.toString() ?? "";
    expect(selectedText).toBe("Source document paragraph");
    expect(selectedText).not.toContain("Assistant response message");
  });

  it("selects the study material viewer content after clicking inside it", () => {
    render(<WorkspaceHarness showMaterialViewer />);
    const materialParagraph = screen.getByText("Study material quiz question");
    fireEvent.pointerDown(materialParagraph);

    const event = new KeyboardEvent("keydown", {
      key: "a",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(window.getSelection()?.toString()).toBe("Study material quiz question");
  });

  it("prefers a visible fullscreen viewer over the default chat scope", () => {
    render(<WorkspaceHarness showSourceReader fullscreenSource />);

    const event = new KeyboardEvent("keydown", {
      key: "a",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(window.getSelection()?.toString()).toBe("Source document paragraph");
  });

  it("ignores hidden scopes and falls back to the default chat scope", () => {
    render(<WorkspaceHarness showMaterialViewer hideMaterialViewer />);
    const materialParagraph = screen.getByText("Study material quiz question");
    fireEvent.pointerDown(materialParagraph);

    const event = new KeyboardEvent("keydown", {
      key: "a",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(window.getSelection()?.toString()).toContain("Assistant response message");
  });

  it("does not intercept Ctrl+A while a modal dialog is open", () => {
    render(<WorkspaceHarness showDialog />);

    const event = new KeyboardEvent("keydown", {
      key: "a",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(window.getSelection()?.toString()).toBe("");
  });
});
