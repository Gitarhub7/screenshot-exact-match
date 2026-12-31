import { memo, useEffect, useState } from "react";
import { TabLegend, TabView } from "@/components/music/TabView";
import { cn } from "@/lib/utils";
import type { Naming } from "@/music/core/theory";
import {
  PRACTICE_TAB_LABELS,
  defaultPracticeTabRole,
  practiceTabRoles,
  shownPracticePiece,
  type PracticeTabRole,
  type PracticeTabSet,
} from "@/music/guitar/practice-tabs";

interface Props {
  tabs: PracticeTabSet;
  naming: Naming;
  beat?: number | null;
  bpm?: number;
  onRoleChange?: (role: PracticeTabRole) => void;
}

/** Übungstab first when practice notes exist; otherwise the backing tab. */
export const PracticeTabs = memo(function PracticeTabs({
  tabs,
  naming,
  beat = null,
  bpm = 90,
  onRoleChange,
}: Props) {
  const roles = practiceTabRoles(tabs);
  const fallback = defaultPracticeTabRole(tabs);
  const [role, setRole] = useState<PracticeTabRole | null>(fallback);

  useEffect(() => {
    setRole(fallback);
  }, [fallback, tabs.uebung, tabs.backing]);

  const active = role && roles.includes(role) ? role : fallback;
  const piece = shownPracticePiece(tabs, active);
  const showSwitch = roles.length > 1;

  useEffect(() => {
    if (active) onRoleChange?.(active);
  }, [active, onRoleChange]);

  if (!piece) return null;

  return (
    <div className="min-w-0" data-testid="tab-area" data-tab-role={active ?? ""}>
      {showSwitch && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Tab-Inhalt" className="flex flex-wrap gap-1">
            {roles.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={active === value}
                onClick={() => setRole(value)}
                className={cn(
                  "min-h-9 rounded-lg border px-3 text-sm font-semibold",
                  active === value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-secondary",
                )}
              >
                {PRACTICE_TAB_LABELS[value]}
              </button>
            ))}
          </div>
        </div>
      )}
      <TabView piece={piece} naming={naming} beat={beat} bpm={bpm} />
      <div className="mt-2">
        <TabLegend />
      </div>
    </div>
  );
});
