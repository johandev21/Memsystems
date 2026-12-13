import { useTranslation } from "react-i18next";
import {
  MobileModelSelectorDrawer,
  ModelSelector,
  ModelSelectorContent,
  ModelSelectorInput,
  ModelSelectorModels,
  type ModelOption,
} from "@/features/ai";

export interface ComposerModelSelectorProps {
  isDesktop: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: Record<string, ModelOption[]>;
  selectedModel: string;
  capabilitiesVerified: boolean;
  search: string;
  onSearchChange: (search: string) => void;
  onSelect: (model: string) => void;
}

export function ComposerModelSelector({
  isDesktop,
  open,
  onOpenChange,
  groups,
  selectedModel,
  capabilitiesVerified,
  search,
  onSearchChange,
  onSelect,
}: ComposerModelSelectorProps) {
  const { t } = useTranslation("chat");

  if (isDesktop) {
    return (
      <ModelSelector open={open} onOpenChange={onOpenChange}>
        <ModelSelectorContent title={t("composer.selectModelTitle")}>
          <ModelSelectorInput
            placeholder={t("composer.searchPlaceholder")}
            value={search}
            onValueChange={onSearchChange}
          />
          <ModelSelectorModels
            groups={groups}
            selectedModel={selectedModel}
            capabilitiesVerified={capabilitiesVerified}
            emptyLabel={t("composer.noModelsFound")}
            onSelect={onSelect}
          />
        </ModelSelectorContent>
      </ModelSelector>
    );
  }

  return (
    <MobileModelSelectorDrawer
      open={open}
      onOpenChange={onOpenChange}
      groups={groups}
      selectedModel={selectedModel}
      onSelect={onSelect}
      search={search}
      onSearchChange={onSearchChange}
      title={t("composer.selectModelTitle")}
      searchPlaceholder={t("composer.searchPlaceholder")}
      emptyLabel={t("composer.noModelsFound")}
    />
  );
}
