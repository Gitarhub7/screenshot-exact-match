import { AppHeader } from "@/components/AppHeader";
import { Segmented } from "@/components/music/controls";
import { FretboardPractice } from "@/components/music/FretboardPractice";
import { Workspace } from "@/components/music/Workspace";
import type { PracticeSection, WorkspaceSearch } from "@/lib/workspace-search";
import { usePageContent } from "@/hooks/use-page-content";
import { fieldText } from "@/lib/page-content";

const SECTIONS: { value: PracticeSection; label: string }[] = [
  { value: "akkordfolge", label: "Akkordfolge" },
  { value: "skala", label: "Skala" },
  { value: "akkorde", label: "Akkorde" },
];

/** Übungen: the start page with one section per kind of practice. */
export function PracticePage({
  search,
  onSearch,
}: {
  search: WorkspaceSearch;
  onSearch: (patch: Partial<WorkspaceSearch>) => void;
}) {
  const page = usePageContent("uebungen");
  const section: PracticeSection = search.bereich ?? "akkordfolge";
  const choose = (next: PracticeSection) => {
    if (next === section) return;
    onSearch({ bereich: next === "akkordfolge" ? undefined : next, alle: undefined });
  };

  return (
    <div className="min-h-screen overflow-x-hidden pb-[calc(8.5rem+env(safe-area-inset-bottom))] md:pb-24">
      <AppHeader />
      <main className="mx-auto w-full max-w-[90rem] min-w-0 space-y-2 px-4 py-2 sm:px-8">
        <h1 className="sr-only">{fieldText(page, "title", "Übungen")}</h1>
        <Segmented
          variant="switch"
          label="Übungsbereich"
          className="flex w-full sm:inline-flex sm:w-auto [&>button]:flex-auto sm:[&>button]:flex-none [&>button]:px-2 sm:[&>button]:px-5"
          value={section}
          onChange={choose}
          options={SECTIONS}
        />
        {section === "akkordfolge" ? (
          <Workspace search={search} onSearch={onSearch} />
        ) : (
          <div>
            <FretboardPractice
              view={section === "akkorde" ? "chords" : "scales"}
              onView={(view) => choose(view === "chords" ? "akkorde" : "skala")}
            />
          </div>
        )}
      </main>
    </div>
  );
}
