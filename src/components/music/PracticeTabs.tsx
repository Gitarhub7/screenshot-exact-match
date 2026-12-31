import { memo, useEffect, useState } from "react";
import { Segmented } from "@/components/music/controls";
import { TabLegend, TabView } from "@/components/music/TabView";
import type { Naming } from "@/music/core/theory";
import {
  BOARD_TAB_LABELS,
  PRACTICE_TAB_LABELS,
  defaultPracticeTabRole,
  practiceTabRoles,
  shownPracticePiece,
  type BoardPracticeTab,
  type PracticeTabRole,
  type PracticeTabSet,
} from "@/music/guitar/practice-tabs";

interface Props {
  tabs: PracticeTabSet;
  naming: Naming;
  beat?: number | null;
  onRoleChange?: (role: PracticeTabRole) => void;
}

/** Übungstab first when practice notes exist; otherwise the backing tab. */
export const PracticeTabs = memo(function PracticeTabs({
  tabs,
  naming,
  beat = null,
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
        <div className="mb-2">
          <Segmented
            variant="switch"
            label="Tab-Inhalt"
            value={active ?? fallback ?? "backing"}
            onChange={(next) => setRole(next)}
            options={roles.map((value) => ({ value, label: PRACTICE_TAB_LABELS[value] }))}
          />
        </div>
      )}
      <TabView piece={piece} naming={naming} beat={beat} />
      <div className="mt-2">
        <TabLegend piece={piece} />
      </div>
    </div>
  );
});

/** Scale shows Beispieltab, chords show Tab, both switch to Übungstab after a choice. */
export const BoardPracticeTabs = memo(function BoardPracticeTabs({
  tab,
  naming,
}: {
  tab: BoardPracticeTab | null;
  naming: Naming;
}) {
  if (!tab) return null;
  return (
    <div className="min-w-0" data-testid="tab-area" data-tab-role={tab.role}>
      <p className="mb-2 text-sm font-medium">{BOARD_TAB_LABELS[tab.role]}</p>
      <TabView piece={tab.piece} naming={naming} />
      <div className="mt-2">
        <TabLegend piece={tab.piece} />
      </div>
    </div>
  );
});
