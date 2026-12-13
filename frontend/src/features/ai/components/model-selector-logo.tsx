import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/utils/cn";

export type ModelSelectorLogoProps = Omit<ComponentProps<"span">, "aria-label"> & {
  provider: string;
};

export const ModelSelectorLogo = ({ provider, className, ...props }: ModelSelectorLogoProps) => {
  const { t } = useTranslation("ai");

  return (
    <span
      {...props}
      aria-label={t("modelSelector.providerLogo", { provider })}
      className={cn(
        "size-4.5 shrink-0 bg-(--model-icon-color) text-(--model-icon-color)",
        "[mask-position:center] [mask-repeat:no-repeat] [mask-size:contain] [mask-image:var(--model-mask)]",
        "[-webkit-mask-position:center] [-webkit-mask-repeat:no-repeat] [-webkit-mask-size:contain] [-webkit-mask-image:var(--model-mask)]",
        className,
      )}
      style={{ "--model-mask": `url(https://models.dev/logos/${provider}.svg)` } as React.CSSProperties}
    />
  );
};

export type ModelSelectorLogoGroupProps = ComponentProps<"div">;

export const ModelSelectorLogoGroup = ({ className, ...props }: ModelSelectorLogoGroupProps) => (
  <div
    className={cn(
      "flex shrink-0 items-center -space-x-1 [&>span]:rounded-full [&>span]:bg-background [&>span]:p-px [&>span]:ring-1 dark:[&>span]:bg-foreground",
      className,
    )}
    {...props}
  />
);

export type ModelSelectorNameProps = ComponentProps<"span">;

export const ModelSelectorName = ({ className, ...props }: ModelSelectorNameProps) => (
  <span className={cn("flex-1 truncate text-left", className)} {...props} />
);
