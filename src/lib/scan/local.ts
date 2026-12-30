/** Local recognition without an API key: text, SVG and screenshot heuristics. */
import { chordTextLooksPresent, parseChordText } from "./parse-chord-text";
import { scanImagePixels } from "./image-heuristic";
import { parseTabText, tabTextLooksPresent } from "./parse-tab-text";
import { parseSvgScan } from "./svg-scan";
import type { ScanInput, ScanResult } from "./types";
import { emptyScan } from "./types";

function preferKind(result: ScanResult, input: ScanInput): ScanResult {
  if (!result.recognized || !input.preferredKind || input.preferredKind === "auto") return result;
  if (input.preferredKind === "chord" && result.kind !== "chord") {
    return {
      ...result,
      warnings: [...result.warnings, "Gewählt war Akkord, erkannt wurde aber eine Melodie."],
    };
  }
  if (input.preferredKind !== "chord" && result.kind === "chord") {
    return {
      ...result,
      warnings: [
        ...result.warnings,
        "Gewählt war Lick oder Solo, erkannt wurde aber ein Akkordgriff.",
      ],
    };
  }
  if (input.preferredKind === "solo" || input.preferredKind === "lick") {
    return { ...result, kind: input.preferredKind };
  }
  return result;
}

export function scanLocally(input: ScanInput): ScanResult {
  const text = input.text?.trim() ?? "";
  if (text) {
    if (
      input.preferredKind === "chord" ||
      (!tabTextLooksPresent(text) && chordTextLooksPresent(text))
    ) {
      const chord = parseChordText(text);
      if (chord.recognized) return preferKind(chord, input);
    }
    const tab = parseTabText(text);
    if (tab.recognized) return preferKind(tab, input);
    const chord = parseChordText(text);
    if (chord.recognized) return preferKind(chord, input);
  }

  if (input.svg?.trim()) {
    const svg = parseSvgScan(input.svg);
    if (svg.recognized) return preferKind(svg, input);
    if (!input.pixels) return svg;
  }

  if (input.pixels) {
    return preferKind(scanImagePixels(input.pixels), input);
  }

  if (text) {
    return emptyScan("Weder Tab noch Akkordgriff ließen sich aus dem Text lesen.", {
      source: "local-text",
      rawText: text,
    });
  }

  return emptyScan("Bitte einen Screenshot hochladen oder Tab- bzw. Akkordtext einfügen.");
}
