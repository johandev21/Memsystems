import { Logo } from "@/shared/components/layout/logo";
import { Skeleton } from "@/shared/components/ui/skeleton";

const SCHEME_OPTION_COUNT = 3;
const THEME_OPTION_COUNT = 6;
const LANGUAGE_OPTION_COUNT = 2;

export function SettingsPageSkeleton() {
  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <div className="sm:hidden w-full px-3">
        <MobileSettingsSkeleton />
      </div>

      <div className="hidden sm:flex sm:h-dvh sm:overflow-hidden flex-col w-full">
        <header className="flex h-11 sm:h-12 w-full items-center justify-center bg-background shrink-0 pt-safe-header">
          <div className="flex w-full max-w-360 items-center justify-between px-3 sm:px-6 lg:px-8 gap-2">
            <div className="flex items-center gap-1.5 select-none shrink-0">
              <Logo className="size-6 text-foreground" aria-hidden="true" />
              <span className="hidden font-heading text-sm font-semibold tracking-tight text-foreground sm:inline">
                Memsystems
              </span>
            </div>
            <div className="shrink-0 flex items-center gap-1">
              <Skeleton className="size-7 rounded-full shrink-0" />
            </div>
          </div>
        </header>
        <div className="flex-1 min-h-0 overflow-y-auto">
          <main className="w-full mx-auto max-w-260 px-3 sm:px-6 lg:px-8 pb-16 pt-6 sm:pt-10 lg:pt-14">
          <header className="mb-10" aria-hidden="true">
            <Skeleton className="h-9 sm:h-10 w-44" />
          </header>

          <section aria-hidden="true">
            <div className="mb-6">
              <Skeleton className="h-6 w-28" />
              <Skeleton className="mt-1 h-6 w-72 max-w-full" />
            </div>
            <div className="space-y-8">
              <SchemeSelectorSkeleton />
              <ThemeGridSkeleton />
            </div>
          </section>

          <section className="mt-12" aria-hidden="true">
            <div className="mb-6">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="mt-1 h-6 w-64 max-w-full" />
            </div>
            <LanguageSelectorSkeleton />
          </section>

          <section className="mt-12" aria-hidden="true">
            <div className="mb-6">
              <Skeleton className="h-6 w-20" />
              <Skeleton className="mt-1 h-6 w-80 max-w-full" />
            </div>
            <TrashCardSkeleton />
          </section>
          </main>
        </div>
      </div>
    </div>
  );
}

function SchemeSelectorSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-6 w-28" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: SCHEME_OPTION_COUNT }).map((_, i) => (
          <div
            key={i}
            className="flex flex-col gap-2.5 rounded-selector border border-border bg-card p-2.5"
          >
            <Skeleton className="h-20 w-full rounded-xl" />
            <div className="flex h-6 items-center gap-1.5 px-0.5">
              <Skeleton className="size-3.5 shrink-0 rounded-xs" />
              <Skeleton className="h-4 w-16" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ThemeGridSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-6 w-20" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: THEME_OPTION_COUNT }).map((_, i) => (
          <div
            key={i}
            className="flex flex-col gap-2.5 rounded-selector border border-border bg-card p-2.5"
          >
            <Skeleton className="h-20 w-full rounded-xl" />
            <div className="flex h-11 flex-col justify-center gap-1.5 px-0.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3.5 w-44 max-w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LanguageSelectorSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {Array.from({ length: LANGUAGE_OPTION_COUNT }).map((_, i) => (
        <div
          key={i}
          className="flex flex-col gap-2.5 rounded-selector border border-border bg-card p-2.5"
        >
          <Skeleton className="h-20 w-full rounded-xl" />
          <div className="flex h-6 items-center px-0.5">
            <Skeleton className="h-4 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}

function TrashCardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div className="flex flex-col gap-2.5 rounded-selector border border-border bg-card p-2.5 max-sm:min-h-11 max-sm:flex-row max-sm:items-center max-sm:rounded-xl">
        <Skeleton className="h-20 w-full rounded-xl max-sm:size-5 max-sm:shrink-0" />
        <div className="flex h-11 flex-col justify-center gap-1.5 px-0.5 max-sm:min-w-0 max-sm:flex-1">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-3.5 w-48 max-w-full" />
        </div>
      </div>
    </div>
  );
}

function MobileSettingsSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24 w-full" aria-hidden="true">
      <div className="sticky top-0 z-20 flex flex-col pt-4 bg-background/95 backdrop-blur-xs w-full">
        <Skeleton className="h-8 w-32 rounded-lg" />
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <Skeleton className="h-5 w-24 rounded-md" />
          <Skeleton className="h-3.5 w-48 rounded-md" />
        </div>

        <div className="space-y-2">
          <Skeleton className="h-3.5 w-20 rounded-md" />
          <Skeleton className="h-10 w-full rounded-2xl" />
        </div>

        <div className="space-y-2">
          <Skeleton className="h-3.5 w-16 rounded-md" />
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: THEME_OPTION_COUNT }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <Skeleton className="h-5 w-20 rounded-md" />
          <Skeleton className="h-3.5 w-44 rounded-md" />
        </div>
        <Skeleton className="h-10 w-full rounded-2xl" />
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <Skeleton className="h-5 w-16 rounded-md" />
          <Skeleton className="h-3.5 w-52 rounded-md" />
        </div>
        <TrashCardSkeleton />
      </div>
    </div>
  );
}
