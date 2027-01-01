import { compact, isVariant, num, str } from "@/lib/workspace-params";
import { type Meter, METER_IDS, type Variant } from "@/music/core/progression";
import { clampMaxFret } from "@/music/guitar/fretboard";

/** Sections of the practice page. The chord progression is the default and stays out of the URL. */
export type PracticeSection = "akkordfolge" | "skala" | "akkorde";

export interface WorkspaceSearch {
  bereich?: Exclude<PracticeSection, "akkordfolge"> | undefined;
  /** Opens the overview of all chord progressions. */
  alle?: 1 | undefined;
  t?: string | undefined;
  c?: string | undefined;
  k?: string | undefined;
  v?: Variant | undefined;
  p?: number | undefined;
  f?: number | undefined;
  ov?: string | undefined;
  rt?: string | undefined;
  bpm?: number | undefined;
  m?: Meter | undefined;
  len?: number | undefined;
}

export function parseWorkspaceSearch(search: Record<string, unknown>): WorkspaceSearch {
  const v = search["v"];
  const m = search["m"];
  const maxFret = num(search["f"]);
  const section = search["bereich"];
  const parsed: WorkspaceSearch = {
    bereich: section === "skala" || section === "akkorde" ? section : undefined,
    alle: num(search["alle"]) === 1 ? 1 : undefined,
    t: str(search["t"]),
    c: str(search["c"]),
    k: str(search["k"]),
    v: isVariant(v) ? v : undefined,
    p: num(search["p"]),
    f: maxFret === undefined ? undefined : clampMaxFret(maxFret),
    ov: str(search["ov"]),
    rt: str(search["rt"]),
    bpm: num(search["bpm"]),
    m: METER_IDS.includes(m as Meter) ? (m as Meter) : undefined,
    len: num(search["len"]),
  };
  return compact({ ...parsed });
}
