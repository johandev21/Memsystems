import { render, screen } from "@testing-library/react";
import { createElement, Suspense } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/shared/i18n/i18n";
import {
  canSpeculativelyPreload,
  createPreloader,
  lazyWithPreload,
  scheduleIdlePreload,
} from "./lazy-preload";

function setNavigatorConnection(connection: { saveData?: boolean; effectiveType?: string } | undefined) {
  Object.defineProperty(navigator, "connection", {
    configurable: true,
    value: connection,
  });
}

describe("lazy-preload", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setNavigatorConnection(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    setNavigatorConnection(undefined);
  });

  it("deduplicates preload calls and warms i18n namespaces in parallel", async () => {
    const loadNamespacesSpy = vi.spyOn(i18n, "loadNamespaces").mockResolvedValue(undefined);
    const factory = vi.fn().mockResolvedValue({ default: () => null });

    const LazyComponent = lazyWithPreload(factory, { namespaces: ["trash", "settings"] });

    await Promise.all([LazyComponent.preload("hover"), LazyComponent.preload("hover")]);

    expect(factory).toHaveBeenCalledTimes(1);
    expect(loadNamespacesSpy).toHaveBeenCalledWith(["trash", "settings"]);
  });

  it("clears cached promise when a speculative preload fails so future attempts retry", async () => {
    const factory = vi
      .fn()
      .mockRejectedValueOnce(new Error("network blip"))
      .mockResolvedValueOnce({ default: () => null });

    const LazyComponent = lazyWithPreload(factory);

    await expect(LazyComponent.preload("hover")).resolves.toBeUndefined();
    expect(factory).toHaveBeenCalledTimes(1);

    await expect(LazyComponent.preload("press")).resolves.toBeUndefined();
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it("respects saveData and slow connections for hover/idle but still allows press/focus", async () => {
    setNavigatorConnection({ saveData: true, effectiveType: "4g" });

    expect(canSpeculativelyPreload("hover")).toBe(false);
    expect(canSpeculativelyPreload("idle")).toBe(false);
    expect(canSpeculativelyPreload("focus")).toBe(true);
    expect(canSpeculativelyPreload("press")).toBe(true);

    const loader = vi.fn().mockResolvedValue("ok");
    const preloader = createPreloader(loader);

    await preloader.preload("hover");
    expect(loader).not.toHaveBeenCalled();

    await preloader.preload("press");
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("skips hover/idle preload on 2g and slow-2g networks", () => {
    setNavigatorConnection({ effectiveType: "2g" });
    expect(canSpeculativelyPreload("hover")).toBe(false);
    expect(canSpeculativelyPreload("idle")).toBe(false);

    setNavigatorConnection({ effectiveType: "slow-2g" });
    expect(canSpeculativelyPreload("hover")).toBe(false);
    expect(canSpeculativelyPreload("idle")).toBe(false);

    setNavigatorConnection({ effectiveType: "4g" });
    expect(canSpeculativelyPreload("hover")).toBe(true);
    expect(canSpeculativelyPreload("idle")).toBe(true);
  });

  it("schedules idle preloads with initial delay and stagger, and cancels cleanly", () => {
    const first = vi.fn();
    const second = vi.fn();

    const cancel = scheduleIdlePreload([first, second], {
      initialDelayMs: 1000,
      staggerMs: 200,
    });

    vi.advanceTimersByTime(999);
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();

    vi.advanceTimersByTime(150);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();

    cancel();
    vi.advanceTimersByTime(1000);
    expect(second).not.toHaveBeenCalled();
  });

  it("renders a preloaded component inside Suspense without re-invoking factory", async () => {
    vi.useRealTimers();
    const factory = vi.fn().mockResolvedValue({
      default: () => createElement("div", null, "Preloaded Content"),
    });
    const LazyBox = lazyWithPreload(factory);

    await LazyBox.preload("press");
    expect(factory).toHaveBeenCalledTimes(1);

    render(createElement(Suspense, { fallback: null }, createElement(LazyBox)));
    expect(await screen.findByText("Preloaded Content")).toBeDefined();
    expect(factory).toHaveBeenCalledTimes(1);
  });
});
