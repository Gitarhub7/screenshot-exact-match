import {
  compact,
  isVariant,
  num,
  str,
} from "@/lib/workspace-params";
import { type Meter, METER_IDS, type Variant } from "@/music/core/progression";
import { clampMaxFret } from "@/music/guitar/fretboard";

export interface WorkspaceSearch {
  t?: string | undefined;
  c?: string | undefined;
  k?: string | undefined;
  v?: Variant | undefined;
  p?: number | undefined;
  f?: number | undefined;
  ov?: string | undefined;
  item?: string | undefined;
  n?: string | undefined;
  bpm?: number | undefined;
  m?: Meter | undefined;
  len?: number | undefined;
}

export function parseWorkspaceSearch(search: Record<string, unknown>): WorkspaceSearch {
  const v = search["v"];
  const m = search["m"];
  const maxFret = num(search["f"]);
  return compact({
    t: str(search["t"]),
    c: str(search["c"]),
    k: str(search["k"]),
    v: isVariant(v) ? v : undefined,
    p: num(search["p"]),
    f: maxFret === undefined ? undefined : clampMaxFret(maxFret),
    ov: str(search["ov"]),
    item: str(search["item"]),
    n: str(search["n"]),
    bpm: num(search["bpm"]),
    m: METER_IDS.includes(m as Meter) ? (m as Meter) : undefined,
    len: num(search["len"]),
  });
}
