import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "@/shared/components/ui/button-variants";
import { cn } from "@/shared/utils/cn";

interface GatewayKeyPromptProps {
  className?: string;
  description?: string;
}

export function GatewayKeyPrompt({ className = "", description }: GatewayKeyPromptProps) {
  const { t } = useTranslation("ai");
  const resolvedDescription = description ?? t("gatewayKeyPrompt.description");

  return (
    <div className={cn("w-full rounded-selector border border-border bg-card p-4", className)}>
      <div className="space-y-1">
        <h4 className="text-sm font-semibold text-foreground">{t("gatewayKeyPrompt.title")}</h4>
        <p className="text-sm leading-relaxed text-muted-foreground">{resolvedDescription}</p>
        <div className="pt-2">
          <Link
            to="/settings"
            hash="gateway"
            className={cn(
              buttonVariants({ variant: "default", size: "sm" }),
              "max-sm:min-h-11",
            )}
          >
            {t("gatewayKeyPrompt.action")}
          </Link>
        </div>
      </div>
    </div>
  );
}
