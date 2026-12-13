import { AppHeader } from "@/shared/components/layout";
import { NotebookLibrary } from "@/features/notebook-library";

export function HomePage() {
  return (
    <div className="min-h-dvh sm:h-dvh flex flex-col sm:overflow-hidden">
      <AppHeader />
      <div className="sm:flex-1 sm:min-h-0 sm:overflow-y-auto">
        <main className="w-full mx-auto max-w-360 px-3 sm:px-6 lg:px-8 pb-12">
          <NotebookLibrary />
        </main>
      </div>
    </div>
  );
}
