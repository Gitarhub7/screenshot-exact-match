/** Public scan API: local heuristics first, optional AI later. */
export { LICENSE_HINT, emptyScan } from "./types";
export type { ImagePixels, ScanInput, ScanResult, ScanUncertainty } from "./types";
export { scanLocally } from "./local";
export { parseTabText } from "./parse-tab-text";
export { parseChordText } from "./parse-chord-text";
export { parseSvgScan } from "./svg-scan";
export { scanImagePixels } from "./image-heuristic";
export { parseAiScanPayload, extractJsonObject } from "./ai-parse";
export { lickFromScan, chordFromScan } from "./to-builder";
export {
  createPixels,
  drawGlyph,
  drawHLine,
  drawVLine,
  fillCircle,
  drawCircle,
  drawX,
} from "./pixels";
