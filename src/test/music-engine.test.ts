import { describe, expect, it } from "vitest";
import {
  CHORD_QUALITY_IDS,
  allKeys,
  chordFormula,
  chordNotes,
  formatNote,
  interval,
  mod,
  mustParseNote,
  noteId,
  notePc,
  parseChordSymbol,
  scaleNotes,
} from "@/music/core/theory";
import { METER_IDS, VARIANTS, buildPlan, progressionFromSymbols } from "@/music/core/progression";
import { SEED_LICKS, SEED_PROGRESSIONS } from "@/music/core/seed-templates";
import { availablePositions, clampPosition, pitchAt } from "@/music/guitar/fretboard";
import { realizeLick, realizeProgression } from "@/music/guitar/realize";
import { buildTab, chordFocus } from "@/music/guitar/tab";
import { guitarAudioEvents } from "@/music/audio/schedule";

const names = (notes: { letter: number; acc: number }[]) => notes.map(noteId).join(" ");

describe("harmonic minor spelling", () => {
  it.each([
    ["A", "A B C D E F G#"],
    ["E", "E F# G A B C D#"],
    ["D", "D E F G A Bb C#"],
    ["C", "C D Eb F G Ab B"],
    ["F#", "F# G# A B C# D E#"],
    ["Eb", "Eb F Gb Ab Bb Cb D"],
    ["G#", "G# A# B C# D# E F##"],
  ])("%s harmonic minor", (tonic, expected) => {
    expect(names(scaleNotes(mustParseNote(tonic), "harmonicMinor"))).toBe(expected);
  });

  it("uses every letter exactly once in all twelve keys", () => {
    for (const key of allKeys("minor")) {
      const letters = scaleNotes(key.tonic, "harmonicMinor").map((n) => n.letter);
      expect(new Set(letters).size).toBe(7);
    }
  });
});

describe("note naming", () => {
  it("writes H and B in German, B and Bb internationally", () => {
    expect(formatNote(mustParseNote("B"), "german")).toBe("H");
    expect(formatNote(mustParseNote("Bb"), "german")).toBe("B");
    expect(formatNote(mustParseNote("B"), "international")).toBe("B");
    expect(formatNote(mustParseNote("Bb"), "international")).toBe("Bb");
  });

  it("spells F# major with sharps and Db major with flats", () => {
    expect(names(scaleNotes(mustParseNote("F#"), "major"))).toBe("F# G# A# B C# D# E#");
    expect(names(scaleNotes(mustParseNote("Db"), "major"))).toBe("Db Eb F Gb Ab Bb C");
  });

  it("reads German chord symbols", () => {
    expect(noteId(parseChordSymbol("Hm", "german")!.root)).toBe("B");
    expect(noteId(parseChordSymbol("B", "german")!.root)).toBe("Bb");
    expect(noteId(parseChordSymbol("B", "international")!.root)).toBe("B");
  });
});

describe("chord tones for every chord type in all twelve keys", () => {
  it("has the right pitches and letters", () => {
    for (const key of [...allKeys("major"), ...allKeys("minor")]) {
      for (const quality of CHORD_QUALITY_IDS) {
        const formula = chordFormula(quality);
        const notes = chordNotes(key.tonic, quality);
        expect(notes).toHaveLength(formula.length);
        notes.forEach((note, i) => {
          const tone = interval(formula[i]!);
          expect(notePc(note)).toBe(mod(notePc(key.tonic) + tone.semitones, 12));
          expect(note.letter).toBe(mod(key.tonic.letter + tone.number - 1, 7));
        });
      }
    }
  });

  it("spells well-known chords correctly", () => {
    expect(names(chordNotes(mustParseNote("C"), "maj7"))).toBe("C E G B");
    expect(names(chordNotes(mustParseNote("A"), "m7b5"))).toBe("A C Eb G");
    expect(names(chordNotes(mustParseNote("B"), "dim7"))).toBe("B D F Ab");
    expect(names(chordNotes(mustParseNote("E"), "aug"))).toBe("E G# B#");
    expect(names(chordNotes(mustParseNote("D"), "add9"))).toBe("D F# A E");
  });
});

describe("transposition", () => {
  it("keeps the interval structure of every lick in all twelve keys", () => {
    for (const lick of SEED_LICKS) {
      const shapes = allKeys(lick.content.mode).map((key) => {
        const piece = realizeLick(lick.content, key, { maxFret: 22, position: 5 });
        const first = piece.notes[0]!.midi;
        expect(mod(first - notePc(key.tonic), 12)).toBe(
          mod(piece.notes[0]!.midi - notePc(key.tonic), 12),
        );
        return piece.notes.map((n) => n.midi - first).join(",");
      });
      expect(new Set(shapes).size).toBe(1);
    }
  });

  it("keeps the chord structure of every progression in all twelve keys", () => {
    for (const template of SEED_PROGRESSIONS) {
      for (const { id: variant } of VARIANTS) {
        const shapes = allKeys(template.content.mode).map((key) => {
          const piece = realizeProgression(template.content, key, {
            variant, meter: "4/4", barsPerChord: 1, maxFret: 22, position: 5,
          });
          return piece.segments
            .map((s) => `${mod(notePc(s.resolved.root) - notePc(key.tonic), 12)}:${s.chord.quality}`)
            .join(" ");
        });
        expect(new Set(shapes).size).toBe(1);
      }
    }
  });

  it("turns chord symbols into degrees that transpose", () => {
    const result = progressionFromSymbols("C G Am F", "german");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.content.chords.map((c) => c.root)).toEqual(["1", "5", "6", "4"]);
    expect(noteId(result.value.key.tonic)).toBe("C");
  });
});

describe("guitar limits", () => {
  const setups = [
    { maxFret: 15, positions: [0, 5, 12] },
    { maxFret: 12, positions: [0, 9] },
    { maxFret: 22, positions: [0, 7, 19] },
  ];

  it("never generates a note above the maximum fret", () => {
    for (const { maxFret, positions } of setups) {
      for (const position of positions) {
        for (const template of SEED_PROGRESSIONS) {
          for (const key of allKeys(template.content.mode)) {
            for (const { id: variant } of VARIANTS) {
              for (const meter of METER_IDS) {
                const piece = realizeProgression(template.content, key, {
                  variant, meter, barsPerChord: 1, maxFret, position,
                });
                expect(piece.notes.length).toBeGreaterThan(0);
                for (const note of piece.notes) {
                  expect(note.fret).toBeLessThanOrEqual(maxFret);
                  expect(note.fret).toBeGreaterThanOrEqual(0);
                }
                for (const segment of piece.segments) {
                  expect(segment.voicing.highFret - segment.voicing.lowFret).toBeLessThanOrEqual(3);
                  expect(segment.voicing.fingers).toBeLessThanOrEqual(4);
                }
              }
            }
          }
        }
        for (const lick of SEED_LICKS) {
          for (const key of allKeys(lick.content.mode)) {
            for (const note of realizeLick(lick.content, key, { maxFret, position }).notes) {
              expect(note.fret).toBeLessThanOrEqual(maxFret);
            }
          }
        }
      }
    }
  }, 180_000);

  it("opens higher positions on the electric guitar and keeps the idea on the western guitar", () => {
    const western = availablePositions(15);
    const electric = availablePositions(22);
    expect(Math.max(...western) + 3).toBeLessThanOrEqual(15);
    expect(Math.max(...electric)).toBeGreaterThan(Math.max(...western));
    expect(western.every((p) => electric.includes(p))).toBe(true);
    expect(clampPosition(19, 15)).toBe(12);
  });

  it("only plays chord tones in every voicing", () => {
    for (const template of SEED_PROGRESSIONS) {
      for (const key of allKeys(template.content.mode)) {
        for (const { id: variant } of VARIANTS) {
          const piece = realizeProgression(template.content, key, {
            variant, meter: "4/4", barsPerChord: 1, maxFret: 15, position: variant === "profi" ? 5 : 0,
          });
          for (const note of piece.notes.filter((n) => n.role === "chord")) {
            const chord = piece.segments[note.segment]!.resolved;
            expect(chord.notes.map(notePc)).toContain(mod(note.midi, 12));
          }
        }
      }
    }
  }, 60_000);
});

describe("tab, fretboard and audio agree", () => {
  it("uses the same pitch everywhere", () => {
    for (const template of SEED_PROGRESSIONS) {
      for (const key of allKeys(template.content.mode)) {
        for (const { id: variant } of VARIANTS) {
          const piece = realizeProgression(template.content, key, {
            variant, meter: "4/4", barsPerChord: 1, maxFret: 15, position: variant === "profi" ? 5 : 0,
          });
          const audio = guitarAudioEvents(piece);
          const tabCells = buildTab(piece).flatMap((bar) => bar.cells);
          expect(audio).toHaveLength(piece.notes.length);
          expect(tabCells).toHaveLength(piece.notes.length);
          piece.notes.forEach((note, i) => {
            expect(note.midi).toBe(pitchAt(note.string, note.fret));
            expect(audio[i]!.midi).toBe(note.midi);
          });
          for (const cell of tabCells) expect(cell.midi).toBe(pitchAt(cell.string, cell.fret));
          expect(tabCells.map((c) => c.midi).sort()).toEqual(audio.map((a) => a.midi!).sort());

          // Every fretted chord note of the tab is marked on the fretboard with the same pitch.
          piece.segments.forEach((segment) => {
            const focus = chordFocus(piece, segment.index, { labels: "intervals", naming: "german", targetRole: "third" });
            const played = focus.markers.filter((m) => m.played).map((m) => `${m.string}:${m.fret}:${m.midi}`);
            for (const note of piece.notes.filter((n) => n.segment === segment.index)) {
              expect(played).toContain(`${note.string}:${note.fret}:${note.midi}`);
            }
          });
        }
      }
    }
  }, 60_000);
});

describe("variants", () => {
  const template = SEED_PROGRESSIONS[0]!;
  it("keeps the base chords in Basis and colours them in Aufgepeppt", () => {
    const basis = buildPlan(template.content, { variant: "basis", meter: "4/4", barsPerChord: 1 });
    const spiced = buildPlan(template.content, { variant: "aufgepeppt", meter: "4/4", barsPerChord: 1 });
    expect(basis.segments.map((s) => s.chord.quality)).toEqual(["maj", "maj", "m", "maj"]);
    expect(spiced.segments.map((s) => s.chord.quality)).toEqual(["add9", "sus4", "maj", "m7", "maj7"]);
    expect(spiced.events.some((e) => e.role === "bass")).toBe(true);
  });

  it("ends the Profi variant with a lick that lands on the third of the first chord", () => {
    const profi = buildPlan(template.content, { variant: "profi", meter: "4/4", barsPerChord: 1 });
    const target = profi.events.filter((e) => e.target);
    expect(target).toHaveLength(1);
    expect(target[0]!.degree).toBe("3");
    expect(profi.events.some((e) => e.kind === "rest")).toBe(true);
  });
});
