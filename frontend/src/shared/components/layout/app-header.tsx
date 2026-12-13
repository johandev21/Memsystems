import { Link } from "@tanstack/react-router";
import { Settings } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Logo } from "./logo";

export function AppHeader() {
  const { t } = useTranslation("common");

  return (
    <header className="flex h-11 sm:h-12 w-full items-center justify-center bg-background shrink-0 pt-safe-header">
      <div className="flex w-full max-w-360 items-center justify-between px-3 sm:px-6 lg:px-8 gap-2">
        <Link
          to="/home"
          className="flex cursor-pointer items-center gap-1.5 hover:opacity-90 transition-opacity select-none shrink-0"
          aria-label="Memsystems"
        >
          <Logo className="size-6 text-foreground" aria-hidden="true" />
          <span className="hidden font-heading text-sm font-semibold tracking-tight text-foreground sm:inline">
            Memsystems
          </span>
        </Link>
        <div className="shrink-0 flex items-center gap-1">
          <Link
            to="/settings"
            aria-label={t("nav.settings", "Settings")}
            className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer active:scale-97 touch-manipulation"
          >
            <Settings className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}
