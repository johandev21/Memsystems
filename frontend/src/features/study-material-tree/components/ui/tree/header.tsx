import { Button } from "@/shared/components/ui/button";
import { CardHeader } from "@/shared/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/components/ui/tooltip";
import { cn } from "@/shared/utils/cn";
import { useDroppable } from "@dnd-kit/core";
import { Maximize2, Minimize2, Search } from "lucide-react";
import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import { getTreeDragData, ROOT_DROP_ID, useTreeControllerContext } from "../controller-state";

export interface TreeHeaderProps {
  isPanelExpanded?: boolean;
  onPanelToggle?: () => void;
  isSearchOpen?: boolean;
  onToggleSearch?: () => void;
  searchButtonRef?: RefObject<HTMLButtonElement | null>;
}

export function TreeHeader({
  isPanelExpanded,
  onPanelToggle,
  isSearchOpen: controlledIsSearchOpen,
  onToggleSearch: controlledOnToggleSearch,
  searchButtonRef,
}: TreeHeaderProps) {
  const { t } = useTranslation("tree");
  const controller = useTreeControllerContext();
  const isSearchOpen = controlledIsSearchOpen ?? controller.isSearchOpen ?? false;
  const onToggleSearch = controlledOnToggleSearch ?? controller.onToggleSearch;

  const { active, isOver, setNodeRef } = useDroppable({
    id: ROOT_DROP_ID,
    data: { type: "study-materials-root", folderId: null } as const,
  });
  const activeData = getTreeDragData(active?.data.current);
  const isValidRootTarget = Boolean(activeData && controller.canMove(activeData.itemId, null));

  return (
    <CardHeader
      data-slot="study-materials-tree-header"
      data-size={controller.size}
      className={cn(
        "p-0 overflow-hidden shrink-0",
        isPanelExpanded ? "!rounded-none" : "!rounded-t-2xl",
      )}
    >
      <div
        ref={setNodeRef}
        data-slot="study-materials-tree-header-drop-target"
        data-size={controller.size}
        data-valid-drop-target={isOver && isValidRootTarget ? "true" : undefined}
        className={cn(
          "flex items-center justify-between select-none transition-colors",
          isPanelExpanded
            ? "min-h-11 p-1.5 bg-panel-header-bg !rounded-none"
            : "min-h-(--tree-header-min-height) gap-2 bg-panel-header-bg px-2.5 !rounded-t-2xl",
          isOver && isValidRootTarget && "bg-accent/80 ring-2 ring-primary/40",
        )}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={cn(
              "truncate font-sans text-sm font-semibold text-foreground",
              isPanelExpanded && "pl-1.5",
            )}
          >
            {t("header.title")}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          {onToggleSearch && (
            <SearchHeaderAction
              isPanelExpanded={isPanelExpanded}
              isSearchOpen={isSearchOpen}
              onToggleSearch={onToggleSearch}
              buttonRef={searchButtonRef}
            />
          )}
          {onPanelToggle && (
            <PanelHeaderAction isPanelExpanded={isPanelExpanded} onPanelToggle={onPanelToggle} />
          )}
        </div>
      </div>
    </CardHeader>
  );
}

function SearchHeaderAction({
  isPanelExpanded,
  isSearchOpen,
  onToggleSearch,
  buttonRef,
}: {
  isPanelExpanded?: boolean;
  isSearchOpen: boolean;
  onToggleSearch: () => void;
  buttonRef?: RefObject<HTMLButtonElement | null>;
}) {
  const { t } = useTranslation("tree");
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            ref={buttonRef}
            variant="ghost"
            size="icon"
            className={cn(
              "cursor-pointer active:scale-97 transition-transform touch-manipulation",
              isPanelExpanded ? "h-7 w-7" : "size-6",
              isSearchOpen && "bg-accent text-accent-foreground font-semibold",
            )}
            aria-label={t("header.search")}
            aria-expanded={isSearchOpen}
            onClick={onToggleSearch}
          >
            <Search className={isPanelExpanded ? "size-4" : "size-3.5"} />
          </Button>
        }
      />
      <TooltipContent>{t("header.search")}</TooltipContent>
    </Tooltip>
  );
}

function PanelHeaderAction({
  isPanelExpanded,
  onPanelToggle,
}: { isPanelExpanded?: boolean; onPanelToggle: () => void }) {
  const { t } = useTranslation("tree");
  const label = isPanelExpanded ? t("header.collapsePanel") : t("header.expandPanel");

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={onPanelToggle}
      className={cn(
        "cursor-pointer active:scale-97 transition-transform touch-manipulation",
        isPanelExpanded ? "h-7 w-7" : "size-6 ml-0.5",
      )}
    >
      {isPanelExpanded ? <Minimize2 className="size-4" /> : <Maximize2 className="h-4 w-4" />}
    </Button>
  );
}
