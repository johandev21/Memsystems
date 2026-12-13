import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./shared/i18n/i18n";
import { AppRoot } from "./app/app-root";
import "./styles/globals.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Suspense fallback={null}>
      <AppRoot />
    </Suspense>
  </StrictMode>,
);
