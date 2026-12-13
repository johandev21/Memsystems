import { createElement } from "react";
import { cn } from "@/shared/utils/cn";
import {
  Brain,
  FileQuestion,
  Folder,
  FolderOpen,
  Map as MapIcon,
  Network,
  Presentation,
  Headphones,
  type LucideIcon,
} from "lucide-react";
import type { TreeNode } from "../../model/tree";
import { useTreeControllerContext } from "../controller-state";
import { studyMaterialsTreeVariants } from "./variants";

type DragPreviewProps = {
  node: TreeNode;
};

export function DragPreview({ node }: DragPreviewProps) {
  const controller = useTreeControllerContext();
  return (
    <div
      data-slot="study-materials-tree-drag-preview"
      data-size={controller.size}
      className={cn(
        studyMaterialsTreeVariants({ size: controller.size }),
        "pointer-events-none inline-flex w-fit max-w-[min(14rem,calc(100vw-2rem))] select-none items-center gap-1.5 rounded-xl border border-transparent bg-popover/95 px-(--tree-drag-preview-px) py-(--tree-drag-preview-py) font-sans text-sm font-medium leading-none tracking-normal text-popover-foreground shadow-overlay ring-1 ring-foreground/8 backdrop-blur-panel dark:ring-white/10",
      )}
    >
      {createElement(getTreeIcon(node, true), {
        className: "size-(--tree-icon-size) shrink-0 opacity-80",
        strokeWidth: 1.7,
      })}
      <span className="min-w-0 truncate leading-none">{node.name}</span>
    </div>
  );
}

function getTreeIcon(node: TreeNode, isOpen: boolean): LucideIcon {
  if (node.type === "folder") return isOpen ? FolderOpen : Folder;

  switch (node.materialKind) {
    case "simple_flashcard":
      return Brain;
    case "roadmap":
      return MapIcon;
    case "slides":
      return Presentation;
    case "audio_overview":
      return Headphones;
    case "mind_map":
      return Network;
    case "quiz":
    default:
      return FileQuestion;
  }
}
