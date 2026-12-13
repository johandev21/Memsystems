import { FolderPlus, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/shared/components/ui/drawer";
import {
  RESOURCES,
  KIND_LABEL_KEYS,
  isInScope,
} from "../shared/studio-resources-config";
import type { StudyMaterialKind } from "@/features/study-material-viewer";

export interface MobileStudyMaterialCreateDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasSources?: boolean;
  onGenerate: (kind: StudyMaterialKind) => void;
  onCreateFolder: () => void;
}

export function MobileStudyMaterialCreateDrawer({
  open,
  onOpenChange,
  hasSources = true,
  onGenerate,
  onCreateFolder,
}: MobileStudyMaterialCreateDrawerProps) {
  const { t } = useTranslation(["notebooks", "tree", "sources"]);

  const handleSelectMaterial = (kind: StudyMaterialKind) => {
    onOpenChange(false);
    onGenerate(kind);
  };

  const handleCreateFolder = () => {
    onOpenChange(false);
    onCreateFolder();
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[85vh] p-4 pb-safe-lg" showCloseButton={false}>
        <DrawerHeader className="sr-only">
          <DrawerTitle>
            {t("notebooks:studio.newMaterial", "New study material")}
          </DrawerTitle>
        </DrawerHeader>

        <div className="flex flex-col gap-1 py-1 overflow-y-auto overscroll-contain">
          <button
            type="button"
            data-slot="mobile-create-option-folder"
            onClick={handleCreateFolder}
            className="flex w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-left transition-colors active:bg-muted active:scale-98 touch-manipulation cursor-pointer select-none [@media(hover:hover)]:hover:bg-muted"
          >
            <FolderPlus className="size-5 shrink-0 text-foreground" />
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-sm font-semibold text-foreground">
                {t("tree:actions.newFolder", "New folder")}
              </span>
              <span className="text-xs text-muted-foreground truncate">
                {t("tree:mobile.newFolderDescription", "Organize study materials into folders.")}
              </span>
            </div>
          </button>

          <div className="my-1.5 h-px bg-border/40" />

          {!hasSources && (
            <p className="px-3.5 py-2 text-xs text-muted-foreground">
              {t(
                "notebooks:studio.noSourcesTooltip",
                "Add at least one source to generate study materials.",
              )}
            </p>
          )}

          {RESOURCES.map((resource) => {
            const canGenerate = isInScope(resource.kind) && hasSources;
            const label = t(`notebooks:${KIND_LABEL_KEYS[resource.kind]}`, resource.key);
            const Icon: LucideIcon = resource.icon;

            return (
              <button
                key={resource.key}
                type="button"
                data-slot={`mobile-create-option-${resource.kind}`}
                disabled={!canGenerate}
                onClick={() => canGenerate && handleSelectMaterial(resource.kind)}
                className={`flex w-full items-center gap-3.5 rounded-xl px-3.5 py-3 text-left transition-colors touch-manipulation select-none ${
                  canGenerate
                    ? "cursor-pointer text-foreground active:bg-muted active:scale-98 [@media(hover:hover)]:hover:bg-muted"
                    : "opacity-40 cursor-not-allowed text-muted-foreground"
                }`}
              >
                <Icon className="size-5 shrink-0 text-foreground" />
                <span className="text-sm font-medium text-foreground truncate flex-1">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
