import { createFileRoute } from "@tanstack/react-router";
import { SettingsLayout } from "@/pages/settings";
import { SettingsPageSkeleton } from "@/pages/settings/settings-page-skeleton";
import i18n from "@/shared/i18n/i18n";

export const Route = createFileRoute("/settings")({
  loader: () => {
    void i18n.loadNamespaces(["settings"]).catch(() => {});
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches) {
      void import("@/features/settings/components/mobile-settings-view").catch(() => {});
    }
  },
  component: SettingsLayout,
  pendingComponent: SettingsPageSkeleton,
});
