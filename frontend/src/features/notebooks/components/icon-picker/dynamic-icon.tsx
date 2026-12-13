import { lazy, Suspense } from "react";
import { cn } from "@/shared/utils/cn";
import type { LucideProps } from "lucide-react";
import type { IconName } from "lucide-react/dynamic";
import type { BookOpen } from "lucide-react";
import { STATIC_ICONS, normalizeIconName } from "./static-icons";

const DynamicIconImpl = lazy(() =>
  import("./dynamic-icon-impl").then((m) => ({ default: m.DynamicIcon })),
);

export interface DynamicIconProps extends Omit<LucideProps, "ref" | "name"> {
  name?: string | null;
  fallbackIcon?: typeof BookOpen;
}

function IconPlaceholder({ className, size, fallbackIcon: Fallback }: DynamicIconProps) {
  if (Fallback) return <Fallback aria-hidden="true" className={className} size={size} />;
  const px = typeof size === "number" ? size : undefined;
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block w-(--icon-size) h-(--icon-size)", className)}
      style={{
        "--icon-size": px !== undefined ? `${px}px` : (size ?? "1em"),
      } as React.CSSProperties}
    />
  );
}

export function DynamicIcon({ name, fallbackIcon, ...props }: DynamicIconProps) {
  const normalized = normalizeIconName(name);
  const StaticIcon = Object.hasOwn(STATIC_ICONS, normalized)
    ? STATIC_ICONS[normalized]
    : undefined;

  if (StaticIcon) {
    return <StaticIcon {...props} />;
  }

  return (
    <Suspense fallback={<IconPlaceholder fallbackIcon={fallbackIcon} {...props} />}>
      <DynamicIconImpl name={name} fallbackIcon={fallbackIcon} {...props} />
    </Suspense>
  );
}

export type { IconName };
