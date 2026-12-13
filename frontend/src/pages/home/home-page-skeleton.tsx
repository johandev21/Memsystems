import { Logo } from "@/shared/components/layout/logo";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { LibraryGridSkeleton, LibraryHeroSkeleton } from "@/features/notebook-library/components/library-skeleton";

export function HomePageSkeleton() {
  return (
    <div className="min-h-dvh sm:h-dvh flex flex-col sm:overflow-hidden">
      <header className="flex h-11 sm:h-12 w-full items-center justify-center bg-background shrink-0 pt-safe-header">
        <div className="flex w-full max-w-360 items-center justify-between px-3 sm:px-6 lg:px-8 gap-2">
          <div className="flex items-center gap-1.5 select-none shrink-0">
            <Logo className="size-6 text-foreground" aria-hidden="true" />
            <span className="hidden font-heading text-sm font-semibold tracking-tight text-foreground sm:inline">
              Memsystems
            </span>
          </div>
          <div className="shrink-0 flex items-center gap-1">
            <Skeleton className="size-7 rounded-full" />
          </div>
        </div>
      </header>
      <div className="sm:flex-1 sm:min-h-0 sm:overflow-y-auto">
        <main className="w-full mx-auto max-w-360 px-3 sm:px-6 lg:px-8 pb-12">
          <LibraryHeroSkeleton />
          <LibraryGridSkeleton />
        </main>
      </div>
    </div>
  );
}
