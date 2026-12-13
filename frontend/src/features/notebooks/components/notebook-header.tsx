import { Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { MoreVertical, Settings } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Logo } from "@/shared/components/layout/logo";
import { useMediaQuery } from "@/shared/hooks/use-media-query";
import { useIdlePreload, usePreloadHandlers } from "@/shared/hooks/use-preload-handlers";
import { lazyWithPreload } from "@/shared/utils/lazy-preload";
import { notebookQueryOptions } from "../api/notebooks";
import { EditableNotebookTitle } from "./editable-notebook-title";

const MobileNotebookMenuDrawer = lazyWithPreload(
  () =>
    import("./mobile-notebook-menu-drawer").then((m) => ({
      default: m.MobileNotebookMenuDrawer,
    })),
  { namespaces: ["notebooks"] },
);

export function NotebookHeader({ id }: { id: string }) {
  const { t } = useTranslation("notebooks");
  const isMobile = useMediaQuery("(max-width: 639px)");
  const [mobileMenuActivated, setMobileMenuActivated] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { data: notebook } = useQuery(notebookQueryOptions(id));
  const folderId = notebook?.folderId;
  const mobileMenuPreloadHandlers = usePreloadHandlers(MobileNotebookMenuDrawer);

  useIdlePreload([MobileNotebookMenuDrawer], {
    enabled: isMobile && !mobileMenuActivated,
  });

  return (
    <header className="flex h-11 sm:h-12 items-center justify-between px-3 sm:px-6 lg:px-8 bg-background shrink-0 gap-2 pt-safe-header">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <Link
          to="/home"
          search={folderId ? { folderId } : undefined}
          aria-label="Memsystems"
          className="flex items-center gap-1.5 hover:opacity-90 transition-opacity select-none shrink-0"
        >
          <Logo className="size-6 text-foreground" aria-hidden="true" />
        </Link>
        <span className="hidden sm:inline text-muted-foreground/40 font-mono text-xs select-none shrink-0">
          /
        </span>
        <div className="min-w-0 flex-1">
          <EditableNotebookTitle id={id} />
        </div>
      </div>

      <div className="shrink-0 flex items-center gap-1">
        {isMobile ? (
          <>
            <button
              type="button"
              onClick={() => {
                setMobileMenuActivated(true);
                setMobileMenuOpen((prev) => !prev);
              }}
              {...mobileMenuPreloadHandlers}
              aria-haspopup="dialog"
              aria-expanded={mobileMenuOpen}
              className="inline-flex size-8 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted cursor-pointer active:scale-97 touch-manipulation"
              aria-label={t("settings.ariaLabel")}
            >
              <MoreVertical className="size-4.5" />
            </button>
            {mobileMenuActivated && (
              <Suspense fallback={null}>
                <MobileNotebookMenuDrawer
                  notebookId={id}
                  open={mobileMenuOpen}
                  onOpenChange={setMobileMenuOpen}
                />
              </Suspense>
            )}
          </>
        ) : (
          <Link
            to="/settings"
            aria-label={t("settings.ariaLabel")}
            className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer active:scale-97 touch-manipulation"
          >
            <Settings className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </header>
  );
}
