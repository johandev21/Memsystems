import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { QueryProvider } from "./query-provider";
import { AppThemeProvider } from "./theme-provider";

const Toaster = lazy(() =>
  import("@/shared/components/ui/sonner").then((m) => ({ default: m.Toaster })),
);

function DeferredToaster() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(() => setMounted(true), { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(() => setMounted(true), 500);
    return () => window.clearTimeout(id);
  }, []);

  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <Toaster />
    </Suspense>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <AppThemeProvider>
        {children}
        <DeferredToaster />
      </AppThemeProvider>
    </QueryProvider>
  );
}

export { QueryProvider } from "./query-provider";
export { AppThemeProvider } from "./theme-provider";
