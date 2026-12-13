import { memo, Suspense, useEffect } from "react";
import { RouterProvider } from "@tanstack/react-router";
import { AppProviders } from "@/app/providers";
import { router } from "@/app/router/router";

const MemoizedRouter = memo(function MemoizedRouter() {
  return <RouterProvider router={router} />;
});

export function App() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const pathname = window.location.pathname;
    void router
      .preloadRoute({ to: pathname as never })
      .catch(() => {});
  }, []);

  return (
    <Suspense fallback={null}>
      <AppProviders>
        <MemoizedRouter />
      </AppProviders>
    </Suspense>
  );
}

export default App;
