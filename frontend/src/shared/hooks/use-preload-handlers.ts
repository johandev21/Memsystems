import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type TouchEvent,
} from "react";
import {
  invokePreload,
  scheduleIdlePreload,
  type IdlePreloadOptions,
  type Preloadable,
  type PreloadIntent,
} from "@/shared/utils/lazy-preload";

export interface UsePreloadHandlersOptions {
  hoverDelayMs?: number;
  disabled?: boolean;
  onPreload?: (intent: PreloadIntent) => void;
}

export interface PreloadEventHandlers {
  onPointerEnter: (event: PointerEvent<HTMLElement>) => void;
  onPointerLeave: () => void;
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onTouchStart: (event: TouchEvent<HTMLElement>) => void;
}

const DEFAULT_HOVER_DELAY_MS = 60;

export function usePreloadHandlers(
  target: Preloadable | readonly (Preloadable | null | undefined)[] | null | undefined,
  options?: UsePreloadHandlersOptions,
): PreloadEventHandlers {
  const targetRef = useRef(target);
  const optionsRef = useRef(options);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    targetRef.current = target;
    optionsRef.current = options;
  });

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current !== null) {
        clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
    };
  }, []);

  return useMemo<PreloadEventHandlers>(() => {
    const clearHoverTimer = () => {
      if (hoverTimerRef.current !== null) {
        clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
    };

    const trigger = (intent: PreloadIntent) => {
      if (optionsRef.current?.disabled) return;
      const currentTarget = targetRef.current;
      if (Array.isArray(currentTarget)) {
        for (const item of currentTarget) {
          invokePreload(item, intent);
        }
      } else {
        invokePreload(currentTarget as Preloadable | null | undefined, intent);
      }
      optionsRef.current?.onPreload?.(intent);
    };

    return {
      onPointerEnter(event) {
        if (optionsRef.current?.disabled) return;
        if (event.pointerType === "touch") return;
        clearHoverTimer();
        const delay = optionsRef.current?.hoverDelayMs ?? DEFAULT_HOVER_DELAY_MS;
        if (delay <= 0) {
          trigger("hover");
          return;
        }
        hoverTimerRef.current = setTimeout(() => {
          hoverTimerRef.current = null;
          trigger("hover");
        }, delay);
      },
      onPointerLeave() {
        clearHoverTimer();
      },
      onFocus() {
        clearHoverTimer();
        trigger("focus");
      },
      onPointerDown() {
        clearHoverTimer();
        trigger("press");
      },
      onTouchStart() {
        clearHoverTimer();
        trigger("press");
      },
    };
  }, []);
}

export interface UseIdlePreloadOptions extends IdlePreloadOptions {
  enabled?: boolean;
}

export function useIdlePreload(
  tasks: readonly (Preloadable | null | undefined)[],
  options?: UseIdlePreloadOptions,
): void {
  const tasksRef = useRef(tasks);

  useEffect(() => {
    tasksRef.current = tasks;
  });

  const enabled = options?.enabled ?? true;
  const initialDelayMs = options?.initialDelayMs;
  const staggerMs = options?.staggerMs;
  const timeoutMs = options?.timeoutMs;

  useEffect(() => {
    if (!enabled) return;
    return scheduleIdlePreload(tasksRef.current, {
      initialDelayMs,
      staggerMs,
      timeoutMs,
    });
  }, [enabled, initialDelayMs, staggerMs, timeoutMs]);
}

export function useDelayedBusy(active: boolean, delayMs = 120): boolean {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!active) {
      return;
    }
    const timer = setTimeout(() => {
      setBusy(true);
    }, delayMs);
    return () => {
      clearTimeout(timer);
      setBusy(false);
    };
  }, [active, delayMs]);

  return active && busy;
}
