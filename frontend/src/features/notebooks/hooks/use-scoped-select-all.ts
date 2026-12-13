import { useEffect, useRef } from "react";

const SELECT_ALL_SCOPE_SELECTOR = "[data-select-all-scope]";
const FULLSCREEN_SCOPE_SELECTOR = '[data-select-all-scope][data-select-all-priority="fullscreen"]';
const DEFAULT_SCOPE_SELECTOR = '[data-select-all-scope][data-select-all-default="true"]';
const DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"]';
const OPEN_DIALOG_SELECTOR =
  '[role="dialog"]:not([hidden]):not([data-closed]), [role="alertdialog"]:not([hidden]):not([data-closed])';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target instanceof HTMLElement && target.isContentEditable) return true;
  if (target.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']")) {
    return true;
  }
  return false;
}

function isInsideDialog(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(DIALOG_SELECTOR) !== null;
}

function hasOpenModalDialog(): boolean {
  return document.querySelector(OPEN_DIALOG_SELECTOR) !== null;
}

function isVisibleScope(element: HTMLElement | null): element is HTMLElement {
  if (!element || !element.isConnected) return false;
  if (element.closest("[hidden], [data-hidden]")) return false;
  let current: HTMLElement | null = element;
  while (current && current !== document.body) {
    const style = window.getComputedStyle(current);
    if (style.display === "none" || style.visibility === "hidden") {
      return false;
    }
    current = current.parentElement;
  }
  return true;
}

function findScopeForNode(node: EventTarget | Node | null): HTMLElement | null {
  let element: Element | null = null;
  if (node instanceof Element) {
    element = node;
  } else if (node instanceof Node) {
    element = node.parentElement;
  }
  const scope = element?.closest<HTMLElement>(SELECT_ALL_SCOPE_SELECTOR) ?? null;
  return isVisibleScope(scope) ? scope : null;
}

function findLastVisibleScope(selector: string): HTMLElement | null {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    const candidate = candidates[i];
    if (isVisibleScope(candidate)) return candidate;
  }
  return null;
}

function isSelectAllShortcut(event: KeyboardEvent): boolean {
  return (
    (event.ctrlKey || event.metaKey) &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "a"
  );
}

/**
 * Scopes Ctrl+A / Cmd+A inside the notebook workspace to the active reading
 * surface (chat transcript, source reader, or study material viewer) instead
 * of selecting the entire document chrome and composer.
 */
export function useScopedSelectAll(): void {
  const lastInteractedScopeRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      lastInteractedScopeRef.current = findScopeForNode(event.target);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !isSelectAllShortcut(event)) return;
      if (isEditableElement(event.target) || isEditableElement(document.activeElement)) return;
      if (
        isInsideDialog(event.target) ||
        isInsideDialog(document.activeElement) ||
        hasOpenModalDialog()
      ) {
        return;
      }

      const selection = window.getSelection();
      const targetScope =
        findScopeForNode(event.target) ??
        findScopeForNode(document.activeElement) ??
        findScopeForNode(selection?.anchorNode ?? null) ??
        (isVisibleScope(lastInteractedScopeRef.current) ? lastInteractedScopeRef.current : null) ??
        findLastVisibleScope(FULLSCREEN_SCOPE_SELECTOR) ??
        findLastVisibleScope(DEFAULT_SCOPE_SELECTOR);

      if (!targetScope || !selection) return;

      event.preventDefault();
      const range = document.createRange();
      range.selectNodeContents(targetScope);
      selection.removeAllRanges();
      selection.addRange(range);
    };

    document.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);
}
