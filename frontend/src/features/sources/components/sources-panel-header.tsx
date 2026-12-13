import { PanelLeftClose, PanelLeftOpen, Plus, Search } from "lucide-react";
import { Suspense, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { buttonVariants } from "@/shared/components/ui/button-variants";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/components/ui/tooltip";
import { useIdlePreload, usePreloadHandlers } from "@/shared/hooks/use-preload-handlers";
import { cn } from "@/shared/utils/cn";
import { lazyWithPreload } from "@/shared/utils/lazy-preload";

import { useDroppable } from "@dnd-kit/core";
import { getTreeDragData } from "@/shared/components/ui/tree";

const AddSourceDialog = lazyWithPreload(
  () => import("./add-source-dialog").then((m) => ({ default: m.AddSourceDialog })),
  { namespaces: ["sources", "notebooks"] },
);

export interface SourcesPanelHeaderProps {
  collapsed: boolean;
  notebookId: string;
  onToggleCollapse?: () => void;
  canMove?: (draggedItemId: string, targetFolderId: string | null) => boolean;
  isSearchOpen?: boolean;
  onToggleSearch?: () => void;
  searchToggleRef?: RefObject<HTMLButtonElement | null>;
  onAddSource?: () => void;
}

export function SourcesPanelHeader({
  collapsed,
  notebookId,
  onToggleCollapse,
  canMove,
  isSearchOpen,
  onToggleSearch,
  searchToggleRef,
  onAddSource,
}: SourcesPanelHeaderProps) {
  const { t } = useTranslation("notebooks");
  const [localAddSourceOpen, setLocalAddSourceOpen] = useState(false);
  const addSourcePreloadHandlers = usePreloadHandlers(AddSourceDialog);

  useIdlePreload([AddSourceDialog], { enabled: !collapsed && !localAddSourceOpen });

  const handleAddSourceClick = onAddSource ?? (() => setLocalAddSourceOpen(true));

  const { active, isOver, setNodeRef } = useDroppable({
    id: "sources-root",
    data: { type: "tree-root", folderId: null } as const,
  });
  const activeData = getTreeDragData(active?.data.current);
  const isValidRootTarget = Boolean(activeData && (canMove ? canMove(activeData.itemId, null) : true));

  return (
    <header
      ref={setNodeRef}
      data-slot="sources-panel-header"
      data-valid-drop-target={isOver && isValidRootTarget ? "true" : undefined}
      className={cn(
        "flex items-center justify-between p-1.5 bg-panel-header-bg min-h-11 select-none transition-colors",
        isOver && isValidRootTarget && "bg-accent/80 ring-2 ring-primary/40",
      )}
    >
      <h2 className={`text-sm font-semibold pl-1.5 ${collapsed ? "hidden" : ""}`}>
        {t("panels.sources")}
      </h2>
      <div className="flex items-center gap-0.5">
        {!collapsed && (
          <>
            {onToggleSearch && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      ref={searchToggleRef}
                      variant="ghost"
                      size="icon"
                      className={cn(
                        "h-7 w-7 cursor-pointer active:scale-97 transition-transform touch-manipulation",
                        isSearchOpen && "bg-accent text-accent-foreground font-semibold",
                      )}
                      aria-label={t("panels.searchSources")}
                      aria-expanded={Boolean(isSearchOpen)}
                      onClick={onToggleSearch}
                    >
                      <Search className="size-4" />
                    </Button>
                  }
                />
                <TooltipContent>{t("panels.searchSources")}</TooltipContent>
              </Tooltip>
            )}

            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    {...addSourcePreloadHandlers}
                    onClick={handleAddSourceClick}
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "icon" }),
                      "h-7 w-7 cursor-pointer active:scale-97 transition-transform touch-manipulation",
                    )}
                    aria-label={t("panels.addSource")}
                  >
                    <Plus className="size-4" />
                  </button>
                }
              />
              <TooltipContent>{t("panels.addSource")}</TooltipContent>
            </Tooltip>
            {!onAddSource && localAddSourceOpen && (
              <Suspense fallback={null}>
                <AddSourceDialog
                  notebookId={notebookId}
                  open={localAddSourceOpen}
                  onOpenChange={setLocalAddSourceOpen}
                />
              </Suspense>
            )}
          </>
        )}
        {onToggleCollapse && (
          <Button
            variant="ghost"
            size="icon"
            className={collapsed ? "mx-auto cursor-pointer" : "h-7 w-7 cursor-pointer active:scale-97 transition-transform touch-manipulation"}
            aria-label={collapsed ? t("panels.expandSources") : t("panels.collapseSources")}
            onClick={onToggleCollapse}
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </Button>
        )}
      </div>
    </header>
  );
}
