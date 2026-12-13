import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import i18n from "@/shared/i18n/i18n";

export type PreloadIntent = "idle" | "hover" | "focus" | "press" | "eager";

export interface PreloadableObject {
  preload: (intent?: PreloadIntent) => Promise<void>;
}

export type Preloadable =
  | PreloadableObject
  | ((intent?: PreloadIntent) => Promise<unknown> | void);

export interface LazyPreloadOptions {
  namespaces?: readonly string[];
}

export type LazyPreloadableComponent<T extends ComponentType<any>> = LazyExoticComponent<T> &
  PreloadableObject;

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

interface NavigatorWithConnection extends Navigator {
  connection?: NetworkInformationLike;
}

const SLOW_EFFECTIVE_TYPES = new Set(["slow-2g", "2g"]);

export function canSpeculativelyPreload(intent: PreloadIntent): boolean {
  if (intent === "press" || intent === "focus" || intent === "eager") {
    return true;
  }

  if (
    intent === "idle" &&
    typeof document !== "undefined" &&
    document.visibilityState === "hidden"
  ) {
    return false;
  }

  if (typeof navigator !== "undefined") {
    const connection = (navigator as NavigatorWithConnection).connection;
    if (connection?.saveData) {
      return false;
    }
    if (connection?.effectiveType && SLOW_EFFECTIVE_TYPES.has(connection.effectiveType)) {
      return false;
    }
  }

  return true;
}

function warmNamespaces(namespaces?: readonly string[]): Promise<unknown> | null {
  if (!namespaces || namespaces.length === 0) {
    return null;
  }
  return i18n.loadNamespaces([...namespaces]).catch(() => {});
}

export function invokePreload(
  target: Preloadable | null | undefined,
  intent: PreloadIntent = "hover",
): void {
  if (!target) return;
  if (typeof target === "function") {
    if (!canSpeculativelyPreload(intent)) return;
    try {
      const result = target(intent);
      if (result && typeof (result as Promise<unknown>).catch === "function") {
        void (result as Promise<unknown>).catch(() => {});
      }
    } catch {
      // Speculative preload errors are ignored; real user actions retry.
    }
    return;
  }
  void target.preload(intent).catch(() => {});
}

export function createPreloader(
  loader: () => Promise<unknown>,
  options?: LazyPreloadOptions,
): PreloadableObject {
  let cachedPromise: Promise<unknown> | null = null;

  const load = (): Promise<unknown> => {
    if (!cachedPromise) {
      cachedPromise = loader().catch((error: unknown) => {
        cachedPromise = null;
        throw error;
      });
    }
    return cachedPromise;
  };

  return {
    preload(intent: PreloadIntent = "hover"): Promise<void> {
      if (!canSpeculativelyPreload(intent)) {
        return Promise.resolve();
      }
      const tasks: Promise<unknown>[] = [load().catch(() => {})];
      const nsTask = warmNamespaces(options?.namespaces);
      if (nsTask) {
        tasks.push(nsTask);
      }
      return Promise.all(tasks).then(() => undefined);
    },
  };
}

export function lazyWithPreload<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  options?: LazyPreloadOptions,
): LazyPreloadableComponent<T> {
  let cachedPromise: Promise<{ default: T }> | null = null;

  const load = (): Promise<{ default: T }> => {
    if (!cachedPromise) {
      cachedPromise = factory().catch((error: unknown) => {
        cachedPromise = null;
        throw error;
      });
    }
    return cachedPromise;
  };

  const Component = lazy(load) as LazyPreloadableComponent<T>;
  Component.preload = (intent: PreloadIntent = "hover"): Promise<void> => {
    if (!canSpeculativelyPreload(intent)) {
      return Promise.resolve();
    }
    const tasks: Promise<unknown>[] = [load().catch(() => {})];
    const nsTask = warmNamespaces(options?.namespaces);
    if (nsTask) {
      tasks.push(nsTask);
    }
    return Promise.all(tasks).then(() => undefined);
  };

  return Component;
}

export interface IdlePreloadOptions {
  initialDelayMs?: number;
  staggerMs?: number;
  timeoutMs?: number;
}

export function scheduleIdlePreload(
  tasks: readonly (Preloadable | null | undefined)[],
  options?: IdlePreloadOptions,
): () => void {
  if (typeof window === "undefined" || tasks.length === 0) {
    return () => {};
  }

  const initialDelayMs = options?.initialDelayMs ?? 1500;
  const staggerMs = options?.staggerMs ?? 150;
  const timeoutMs = options?.timeoutMs ?? 2000;

  let cancelled = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const idleIds = new Set<number>();

  const scheduleWhenIdle = (fn: () => void) => {
    if (cancelled) return;
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(
        () => {
          idleIds.delete(id);
          if (!cancelled && canSpeculativelyPreload("idle")) {
            fn();
          }
        },
        { timeout: timeoutMs },
      );
      idleIds.add(id);
      return;
    }

    const timer = setTimeout(() => {
      timers.delete(timer);
      if (!cancelled && canSpeculativelyPreload("idle")) {
        fn();
      }
    }, 100);
    timers.add(timer);
  };

  const startTimer = setTimeout(() => {
    timers.delete(startTimer);
    if (cancelled || !canSpeculativelyPreload("idle")) {
      return;
    }

    tasks.forEach((task, index) => {
      if (!task) return;
      const run = () => {
        invokePreload(task, "idle");
      };
      if (index === 0) {
        scheduleWhenIdle(run);
        return;
      }
      const staggerTimer = setTimeout(() => {
        timers.delete(staggerTimer);
        scheduleWhenIdle(run);
      }, index * staggerMs);
      timers.add(staggerTimer);
    });
  }, initialDelayMs);
  timers.add(startTimer);

  return () => {
    cancelled = true;
    for (const timer of timers) {
      clearTimeout(timer);
    }
    timers.clear();
    if (typeof window.cancelIdleCallback === "function") {
      for (const id of idleIds) {
        window.cancelIdleCallback(id);
      }
    }
    idleIds.clear();
  };
}
