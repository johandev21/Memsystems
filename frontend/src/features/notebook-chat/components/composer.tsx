import type { FileUIPart } from "ai";
import { Suspense, type RefObject, useState } from "react";
import { useTranslation } from "react-i18next";
import { ModelSelectorLogo, ModelSelectorName } from "@/features/ai/components/model-selector-logo";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
} from "@/features/ai/components/prompt-input/prompt-input";
import { PromptInputTextarea } from "@/features/ai/components/prompt-input/prompt-input-textarea";
import {
  PromptInputButton,
  PromptInputSubmit,
  PromptInputTools,
} from "@/features/ai/components/prompt-input/prompt-input-buttons";
import type { ModelOption } from "@/features/ai/types/model.types";
import { useComposerModels } from "../hooks/use-composer-models";
import { useMediaQuery } from "@/shared/hooks/use-media-query";
import { useIdlePreload, usePreloadHandlers } from "@/shared/hooks/use-preload-handlers";
import { lazyWithPreload } from "@/shared/utils/lazy-preload";

const ComposerModelSelector = lazyWithPreload(
  () =>
    import("./composer-model-selector").then((m) => ({ default: m.ComposerModelSelector })),
  { namespaces: ["chat", "ai"] },
);

export interface ComposerProps {
  input: string;
  onInputChange: (value: string) => void;
  onSubmit: (submission: { text: string; files?: FileUIPart[] } | string) => void;
  isLoading: boolean;
  isDisabled?: boolean;
  onStop: () => void;
  models: ModelOption[];
  selectedModel: string;
  onModelChange: (model: string) => void;
  capabilitiesVerified: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}

interface ComposerFieldsProps {
  input: string;
  onInputChange: (value: string) => void;
  isLoading: boolean;
  isDisabled: boolean;
  onStop: () => void;
  models: ModelOption[];
  selectedModel: string;
  onModelChange: (model: string) => void;
  capabilitiesVerified: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}

export function Composer({
  input,
  onInputChange,
  onSubmit,
  isLoading,
  isDisabled = false,
  onStop,
  models,
  selectedModel,
  onModelChange,
  capabilitiesVerified,
  textareaRef,
}: ComposerProps) {
  const hasInput = input.trim().length > 0;

  const handleSubmit = (message: { text: string; files?: FileUIPart[] }) => {
    if (!message.text.trim()) return;
    onSubmit({ text: message.text });
  };

  return (
    <PromptInput
      data-slot="notebook-chat-composer"
      data-composer-state={isLoading ? "streaming" : hasInput ? "ready" : "empty"}
      onSubmit={handleSubmit}
      className="w-full [&_[data-slot=input-group]]:flex-col [&_[data-slot=input-group]]:items-stretch [&_[data-slot=input-group]]:border-composer-border [&_[data-slot=input-group]]:bg-composer-bg [&_[data-slot=input-group]]:p-2 [&_[data-slot=input-group]]:pb-1.5 [&_[data-slot=input-group]]:motion-chrome [&_[data-slot=input-group]]:duration-200 [&_[data-slot=input-group]]:focus-within:border-ring/60 [&_[data-slot=input-group]]:focus-within:ring-2 [&_[data-slot=input-group]]:focus-within:ring-ring/15"
    >
      <ComposerFields
        input={input}
        onInputChange={onInputChange}
        isLoading={isLoading}
        isDisabled={isDisabled}
        onStop={onStop}
        models={models}
        selectedModel={selectedModel}
        onModelChange={onModelChange}
        capabilitiesVerified={capabilitiesVerified}
        textareaRef={textareaRef}
      />
    </PromptInput>
  );
}

function ComposerFields({
  input,
  onInputChange,
  isLoading,
  isDisabled,
  onStop,
  models,
  selectedModel,
  onModelChange,
  capabilitiesVerified,
  textareaRef,
}: ComposerFieldsProps) {
  const { t } = useTranslation("chat");
  const hasInput = input.trim().length > 0;

  return (
    <>
      <PromptInputBody>
        <PromptInputTextarea
          ref={textareaRef}
          value={input}
          onChange={(e) => onInputChange(e.currentTarget.value)}
          placeholder={t("composer.placeholder")}
          className="min-h-9 max-h-48 select-text border-0 px-2.5 py-1.5 text-sm leading-5 placeholder:text-sm focus:ring-0 focus-visible:ring-0 sm:min-h-12 sm:px-3 sm:py-2 sm:leading-6"
        />
      </PromptInputBody>
      <PromptInputFooter className="px-1.5 pt-0 pb-0.5 sm:pt-0.5">
        <PromptInputTools>
          <ComposerModelPicker
            models={models}
            selectedModel={selectedModel}
            onModelChange={onModelChange}
            capabilitiesVerified={capabilitiesVerified}
          />
        </PromptInputTools>
        <PromptInputSubmit
          status={isLoading ? "streaming" : "ready"}
          onStop={onStop}
          disabled={isDisabled || (!hasInput && !isLoading)}
          tooltip={{
            content: isLoading ? t("composer.stopResponse") : t("composer.sendMessage"),
            shortcut: isLoading ? undefined : "Enter",
          }}
          className="size-8 rounded-lg shadow-none motion-interactive duration-150 enabled:shadow-sm touch-manipulation active:scale-97 cursor-pointer sm:rounded-xl"
        />
      </PromptInputFooter>
    </>
  );
}

function ComposerModelPicker({
  models,
  selectedModel,
  onModelChange,
  capabilitiesVerified,
}: Pick<ComposerFieldsProps, "models" | "selectedModel" | "onModelChange" | "capabilitiesVerified">) {
  const isDesktop = useMediaQuery("(min-width: 640px)");
  const [modelSelectorOpen, setModelSelectorOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [search, setSearch] = useState("");
  const modelState = useComposerModels(models, selectedModel, search, { capabilitiesVerified });
  const preloadHandlers = usePreloadHandlers(ComposerModelSelector);

  useIdlePreload([ComposerModelSelector], { enabled: !hasOpened });

  const handleOpen = () => {
    setHasOpened(true);
    setModelSelectorOpen(true);
  };

  const handleSelect = (model: string) => {
    onModelChange(model);
    setModelSelectorOpen(false);
  };

  return (
    <>
      <PromptInputButton
        type="button"
        aria-haspopup="dialog"
        aria-expanded={modelSelectorOpen}
        {...preloadHandlers}
        onClick={handleOpen}
        className="group/model-trigger flex h-8 max-w-[min(18rem,calc(100vw-6rem))] cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground motion-tint duration-150 hover:bg-muted/60 hover:text-foreground aria-expanded:bg-muted/70 aria-expanded:text-foreground touch-manipulation active:scale-97 sm:rounded-xl"
      >
        <ModelSelectorLogo
          provider={modelState.activeProvider}
          className="size-3.5 opacity-80 sm:size-4"
        />
        <ModelSelectorName className="min-w-0">
          {modelState.activeModel?.displayName || selectedModel}
        </ModelSelectorName>
      </PromptInputButton>
      {hasOpened && (
        <Suspense fallback={null}>
          <ComposerModelSelector
            isDesktop={isDesktop}
            open={modelSelectorOpen}
            onOpenChange={setModelSelectorOpen}
            groups={modelState.groups}
            selectedModel={selectedModel}
            capabilitiesVerified={capabilitiesVerified}
            search={search}
            onSearchChange={setSearch}
            onSelect={handleSelect}
          />
        </Suspense>
      )}
    </>
  );
}
