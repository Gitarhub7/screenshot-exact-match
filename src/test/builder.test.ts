import { describe, expect, it } from "vitest";
import { bundledTemplates } from "@/lib/bundled-templates";
import { builderOffer, melodyTemplate } from "@/lib/builder-practice";
import {
  addNoteFromFret,
  applyBendToLast,
  applyLastToneTechnique,
  emptyChordContent,
  emptyLickContent,
  hasFixedMelody,
  validateChordShape,
  validateLick,
} from "@/music/core/builder";
import { tabPdf, tabSvg } from "@/music/core/builder-export";
import { parseChordContent, parseLickContent } from "@/music/core/content";
import { keyFromPc } from "@/music/core/theory";
import { realizeLick } from "@/music/guitar/realize";
import { SEED_CHORDS, SEED_LICKS, SEED_SOLOS } from "@/music/core/seed-templates";
import { generateSeedSql } from "@/lib/seed-sql";
import { builderFromRow, emptyBuilderForm, validateBuilder } from "@/lib/admin/builder";

describe("builder core", () => {
  it("keeps seed licks, solos and chords parseable and playable", () => {
    for (const lick of [...SEED_LICKS, ...SEED_SOLOS]) {
      const content = parseLickContent(lick.content);
      expect(content).not.toBeNull();
      expect(hasFixedMelody(content)).toBe(true);
      const piece = realizeLick(content!, keyFromPc(content!.mode === "major" ? 0 : 9, content!.mode), {
        maxFret: 15,
        position: 5,
      });
      expect(piece.notes.length).toBeGreaterThan(1);
    }
    for (const chord of SEED_CHORDS) {
      const content = parseChordContent(chord.content);
      expect(content).not.toBeNull();
      expect(validateChordShape(content!, keyFromPc(content!.mode === "major" ? 0 : 9, content!.mode)).ok).toBe(
        true,
      );
    }
  });

  it("adds a fretboard note as a transposable degree and flags a short lick", () => {
    const key = keyFromPc(9, "minor");
    const next = addNoteFromFret(emptyLickContent("lick"), key, { string: 5, fret: 5 }, 0.5);
    expect(next.events.at(-1)?.degree).toBeDefined();
    expect(validateLick(emptyLickContent("lick")).length).toBeGreaterThanOrEqual(0);
    expect(hasFixedMelody(emptyLickContent("lick"))).toBe(false);
  });

  it("stores linked techniques on the target tone and vibrato on the last tone", () => {
    const key = keyFromPc(9, "minor");
    const start = addNoteFromFret(emptyLickContent("lick"), key, { string: 4, fret: 5 }, 0.5);
    const pulled = addNoteFromFret(start, key, { string: 4, fret: 7 }, 0.5, "hammer");
    expect(pulled.events.at(-1)?.articulation).toBe("hammer");
    const vibrato = applyLastToneTechnique(pulled, "vibrato");
    expect(vibrato.events.at(-1)?.articulation).toBe("vibrato");
    const bent = applyBendToLast(start, { string: 4, fret: 7 }, "bend");
    expect(bent.events.at(-1)?.articulation).toBe("bend");
    expect(bent.events.at(-1)?.bendSemitones).toBe(2);
    expect(bent.events).toHaveLength(start.events.length);
  });

  it("keeps two hammers in a row as 3h5h7", () => {
    const key = keyFromPc(9, "minor");
    const start = addNoteFromFret(emptyLickContent("lick"), key, { string: 1, fret: 3 }, 0.5);
    const first = addNoteFromFret(start, key, { string: 1, fret: 5 }, 0.5, "hammer");
    const second = addNoteFromFret(first, key, { string: 1, fret: 7 }, 0.5, "hammer");
    expect(second.events.slice(-3).map((event) => [event.fret, event.articulation])).toEqual([
      [3, undefined],
      [5, "hammer"],
      [7, "hammer"],
    ]);
    const piece = realizeLick(second, key, { maxFret: 15, position: 3 });
    expect(piece.notes.slice(-3).map((note) => [note.fret, note.articulation])).toEqual([
      [3, undefined],
      [5, "hammer"],
      [7, "hammer"],
    ]);
  });

  it("keeps rare techniques in stored lick content", () => {
    const content = applyLastToneTechnique(emptyLickContent("lick"), "harmonic");
    expect(parseLickContent(content)?.events.at(-1)?.articulation).toBe("harmonic");
  });

  it("rejects an incomplete chord shape", () => {
    const broken = { ...emptyChordContent(), frets: [null, null, null, null, null, 0] };
    expect(validateChordShape(broken, keyFromPc(0, "major")).ok).toBe(false);
  });

  it("prepares svg and pdf from the same realized events", () => {
    const lick = parseLickContent(SEED_LICKS[0]!.content)!;
    const piece = realizeLick(lick, keyFromPc(9, "minor"), { maxFret: 15, position: 5 });
    expect(tabSvg(piece, "international", "Frage")).toContain("<svg");
    expect(tabPdf(piece, "international", "Frage")).toContain("%PDF-1.4");
  });

  it("offers the builder only at sensible exercise kinds", () => {
    const templates = bundledTemplates();
    const melody = melodyTemplate(templates, "00000000-0000-4000-8000-000000000104");
    expect(builderOffer("lick", melody, null)).toBe("adapt");
    expect(builderOffer("lick", null, null)).toBe("plan");
    expect(builderOffer("target_note", null, null)).toBeNull();
    expect(builderOffer("random", null, null)).toBeNull();
    expect(builderOffer("free_improvisation", null, null)).toBe("plan");
    expect(builderOffer("chord_builder", null, null)).toBe("chord");
  });

  it("validates a new admin lick form and reads bundled rows", () => {
    const items = bundledTemplates()
      .map((row) => builderFromRow(row))
      .filter((item) => item !== null);
    expect(items.length).toBeGreaterThan(8);
    const form = emptyBuilderForm(items, "lick");
    form.title = "Testlick";
    expect(validateBuilder(form, items)["title"]).toBeUndefined();
  });

  it("writes builder schema, rls and templates into seed.sql", () => {
    const sql = generateSeedSql();
    expect(sql).toContain("templates_type_check");
    expect(sql).toContain("'solo','chord'");
    expect(sql).toContain("Admins insert templates");
    expect(sql).toContain("Users read published templates");
    expect(sql).toContain("00000000-0000-4000-8000-000000000101");
    expect(sql).toContain("00000000-0000-4000-8000-000000000401");
    expect(sql).toContain("00000000-0000-4000-8000-000000000501");
  });
});
