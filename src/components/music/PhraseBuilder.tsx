import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChordDiagram } from "@/components/music/ChordDiagram";
import { CompactSelect } from "@/components/music/controls";
import { Fretboard } from "@/components/music/Fretboard";
import { PracticePlayer, type PlayerSettings } from "@/components/music/PracticePlayer";
import { TabLegend, TabView } from "@/components/music/TabView";
import { uiBeatChanged } from "@/lib/tab-scroll";
import { downloadText, tabPdf, tabSvg } from "@/music/core/builder-export";
import {
  DURATION_OPTIONS,
  PRIMARY_TECHNIQUES,
  RARE_TECHNIQUES,
  TECHNIQUE_LABELS,
  addNoteFromFret,
  addRest,
  applyBendToLast,
  applyLastToneTechnique,
  chordRootKey,
  isBendTechnique,
  isLastToneTechnique,
  isLinkedTechnique,
  lastSoundingIndex,
  lickBars,
  lickMeter,
  markTarget,
  originalKeyOf,
  parseMelodyBars,
  removeLastEvent,
  setLickBars,
  changeLickMeter,
  syncLickTiming,
  toggleChordFret,
  validateChordShape,
  validateLick,
} from "@/music/core/builder";
import type { ChordContent, LickContent } from "@/music/core/content";
import { METER_IDS, chordDisplayName, type Articulation, type Meter } from "@/music/core/progression";
import { cn } from "@/lib/utils";
import {
  CHORD_QUALITIES,
  SCALE_IDS,
  SCALES,
  type ChordQuality,
  type IntervalName,
  type Mode,
  type Naming,
  type ScaleId,
  allKeys,
  chordSymbol,
  formatKey,
  formatNote,
  keyFromPc,
  keyId,
  notePc,
  parseKeyId,
  visibleChordQualityIds,
} from "@/music/core/theory";
import {
  GUITAR_TYPE_IDS,
  GUITAR_TYPES,
  type GuitarType,
  availablePositions,
  clampPosition,
  pcAt,
  pitchAt,
} from "@/music/guitar/fretboard";
import { realizeChordContent, realizeLick } from "@/music/guitar/realize";
import { scaleMarkers, type FretMarker } from "@/music/guitar/tab";
import { voicingFromFrets } from "@/music/guitar/voicings";
import { lageWindow } from "@/lib/neck-view";

const SCALE_OPTIONS = SCALE_IDS.map((id) => ({ value: id, label: SCALES[id].label }));

export function MelodyBuilder({
  title,
  content,
  naming,
  maxFret,
  guitarType,
  readOnly = false,
  allowExport = false,
  stickyPlayer = true,
  onChange,
}: {
  title: string;
  content: LickContent;
  naming: Naming;
  maxFret: number;
  guitarType: GuitarType;
  readOnly?: boolean;
  allowExport?: boolean;
  /** Keep the player at the viewport edge. Off when another mini player is already on the page. */
  stickyPlayer?: boolean;
  onChange?: (content: LickContent) => void;
}) {
  const storedKey = originalKeyOf(content);
  const [pc, setPc] = useState(notePc(storedKey.tonic));
  const [position, setPosition] = useState(content.position ?? 5);
  useEffect(() => {
    setPc(notePc(originalKeyOf(content).tonic));
  }, [content.originalKey, content.mode]);
  const [duration, setDuration] = useState(0.5);
  const [pending, setPending] = useState<Articulation | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [beat, setBeat] = useState<number | null>(null);
  const [barDraft, setBarDraft] = useState(String(lickBars(content)));
  const [barError, setBarError] = useState<string | null>(null);
  useEffect(() => {
    setBarDraft(String(lickBars(content)));
    setBarError(null);
  }, [content.bars, content.beats, content.meter, content.events]);
  const key = useMemo(() => keyFromPc(pc, content.mode), [pc, content.mode]);
  const lage = clampPosition(position, maxFret);
  const piece = useMemo(() => {
    try {
      return realizeLick(content, key, { maxFret, position: lage });
    } catch {
      return null;
    }
  }, [content, key, maxFret, lage]);
  const issues = validateLick(content, { maxFret });
  const [low, high] = lageWindow(lage, maxFret);
  const markers: FretMarker[] = scaleMarkers(key, content.scale, {
    labels: "notes",
    naming,
    maxFret,
    position: lage,
  }).map((marker) => ({
    ...marker,
    played: Boolean(
      piece?.notes.some((note) => note.string === marker.string && note.fret === marker.fret),
    ),
    target: Boolean(
      piece?.notes.some(
        (note) => note.isTarget && note.string === marker.string && note.fret === marker.fret,
      ),
    ),
  }));
  const player: PlayerSettings = {
    bpm: content.bpmMin ?? 80,
    meter: lickMeter(content),
    barsPerChord: 1,
    countInBars: 0,
    beat: true,
    chords: true,
  };

  const patch = (next: LickContent) => onChange?.(syncLickTiming(next));
  const applyBars = (bars: number) => {
    const next = setLickBars(content, bars);
    onChange?.(next);
    setBarDraft(String(lickBars(next)));
    setBarError(null);
  };
  const commitBarDraft = () => {
    const parsed = parseMelodyBars(barDraft);
    if (!parsed.ok) {
      setBarError(parsed.message);
      setBarDraft(String(lickBars(content)));
      return;
    }
    applyBars(parsed.bars);
  };
  const lastIndex = lastSoundingIndex(content.events);
  const lastNote = lastIndex >= 0 ? content.events[lastIndex] : undefined;
  const realizedLast = piece?.notes.at(-1);
  const lastString = lastNote?.string ?? realizedLast?.string;
  const lastFret = lastNote?.fret ?? realizedLast?.fret;
  const hasStart = Boolean(lastNote);
  const placedContent = (): LickContent => {
    if (lastIndex < 0 || lastString === undefined || lastFret === undefined) return content;
    if (lastNote?.string !== undefined && lastNote.fret !== undefined) return content;
    return {
      ...content,
      events: content.events.map((event, index) =>
        index === lastIndex ? { ...event, string: lastString, fret: lastFret } : event,
      ),
    };
  };

  const chooseTechnique = (technique: Articulation) => {
    if (readOnly) return;
    if (!hasStart) {
      setHint("Zuerst den Ausgangston auf das Griffbrett tippen.");
      return;
    }
    if (isLastToneTechnique(technique)) {
      patch(applyLastToneTechnique(placedContent(), technique));
      setPending(null);
      setHint(`${TECHNIQUE_LABELS[technique]} gilt für den letzten Ton.`);
      return;
    }
    setPending(technique);
    setHint(`${TECHNIQUE_LABELS[technique]}: Zielton auf derselben Saite tippen.`);
  };

  const sameStringTarget = (marker: { string: number; fret: number }) =>
    lastString === marker.string && lastFret !== marker.fret;

  const placeNote = (marker: { string: number; fret: number }) => {
    const current = placedContent();
    if (pending && isBendTechnique(pending)) {
      if (!sameStringTarget(marker)) {
        setHint("Bend und PreBend brauchen den Zielton auf derselben Saite.");
        return;
      }
      patch(applyBendToLast(current, marker, pending));
      setPending(null);
      setHint(null);
      return;
    }
    if (pending && isLinkedTechnique(pending)) {
      if (!sameStringTarget(marker)) {
        setHint("Pull, Hammer, Slide und Triller brauchen den Zielton auf derselben Saite.");
        return;
      }
      patch(
        addNoteFromFret(
          current,
          key,
          { string: marker.string, fret: marker.fret },
          duration,
          pending,
        ),
      );
      setPending(null);
      setHint(null);
      return;
    }
    patch(addNoteFromFret(current, key, { string: marker.string, fret: marker.fret }, duration));
    setPending(null);
    setHint(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <CompactSelect
          toolbar
          label="Tonart"
          value={pc}
          onChange={(next) => {
            setPc(next);
            const nextKey = keyFromPc(next, content.mode);
            patch({ ...content, originalKey: keyId(nextKey) });
          }}
          options={allKeys(content.mode).map((entry) => ({
            value: notePc(entry.tonic),
            label: formatKey(entry, naming),
          }))}
        />
        <CompactSelect
          toolbar
          label="Lage"
          value={lage}
          onChange={setPosition}
          options={availablePositions(maxFret).map((value) => ({
            value,
            label: value === 0 ? "Offene Lage" : `${value}. Bund`,
          }))}
        />
        {!readOnly && (
          <CompactSelect
            toolbar
            label="Taktart"
            value={lickMeter(content)}
            onChange={(meter: Meter) => onChange?.(changeLickMeter(content, meter))}
            options={METER_IDS.filter((id) => id === "4/4" || id === "6/8").map((id) => ({
              value: id,
              label: id,
            }))}
          />
        )}
        {!readOnly ? (
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-[11px] text-muted-foreground">Takte</span>
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Taktzahl">
              {[1, 2, 3, 4].map((bars) => (
                <button
                  key={bars}
                  type="button"
                  aria-pressed={lickBars(content) === bars}
                  aria-label={`${bars} ${bars === 1 ? "Takt" : "Takte"}`}
                  onClick={() => applyBars(bars)}
                  className={cn(
                    "h-11 min-w-11 rounded-md border px-2 text-sm font-semibold",
                    lickBars(content) === bars
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-secondary",
                  )}
                >
                  {bars}
                </button>
              ))}
              <Input
                aria-label="Takte"
                inputMode="numeric"
                className="h-11 w-16"
                value={barDraft}
                onChange={(event) => setBarDraft(event.target.value)}
                onBlur={commitBarDraft}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commitBarDraft();
                  }
                }}
              />
            </div>
            {barError && (
              <p className="text-xs text-destructive" role="alert">
                {barError}
              </p>
            )}
          </div>
        ) : (
          <p className="flex h-11 items-center text-sm text-muted-foreground">
            {lickBars(content)} {lickBars(content) === 1 ? "Takt" : "Takte"}
          </p>
        )}
        {!readOnly && (
          <CompactSelect
            toolbar
            label="Dauer"
            value={duration}
            onChange={setDuration}
            options={DURATION_OPTIONS.map((option) => ({
              value: option.value,
              label: option.label,
            }))}
          />
        )}
      </div>
      {!readOnly && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-end gap-1.5">
            <div role="group" aria-label="Technik" className="flex flex-wrap gap-1">
              {PRIMARY_TECHNIQUES.map((technique) => {
                const active = pending === technique;
                return (
                  <button
                    key={technique}
                    type="button"
                    aria-pressed={active}
                    disabled={!hasStart}
                    onClick={() => chooseTechnique(technique)}
                    className={cn(
                      "h-8 min-w-8 rounded-md border px-2 text-xs font-semibold",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-secondary",
                      !hasStart && "opacity-60",
                    )}
                  >
                    {TECHNIQUE_LABELS[technique]}
                  </button>
                );
              })}
            </div>
            <CompactSelect
              toolbar
              label="Weitere"
              value={
                pending && (RARE_TECHNIQUES as readonly string[]).includes(pending) ? pending : ""
              }
              onChange={(value) => {
                if (!value) {
                  setPending(null);
                  return;
                }
                chooseTechnique(value as Articulation);
              }}
              options={[
                { value: "", label: "Keine" },
                ...RARE_TECHNIQUES.map((id) => ({ value: id, label: TECHNIQUE_LABELS[id] })),
              ]}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Ausgangston, dann Technik, dann Zielton. Vibrato gilt für den letzten Ton.
          </p>
          {hint && (
            <p className="text-xs font-medium text-foreground" role="status">
              {hint}
            </p>
          )}
        </div>
      )}
      <Fretboard
        markers={markers}
        lowFret={low}
        highFret={high}
        maxFret={maxFret}
        naming={naming}
        pickAny={!readOnly}
        interactive
        label="Griffbrett des Builders"
        {...(readOnly ? {} : { onSelect: placeNote })}
      />
      {piece && (
        <>
          <TabView piece={piece} naming={naming} beat={beat} />
          <TabLegend piece={piece} />
          <PracticePlayer
            mini={stickyPlayer}
            piece={piece}
            settings={player}
            guitarType={guitarType}
            onSettings={() => undefined}
            fixedForm
            onBeat={(next) => setBeat((prev) => (uiBeatChanged(prev, next) ? next : prev))}
            label="Melodie abspielen"
          />
        </>
      )}
      {!readOnly && (
        <div className="flex flex-wrap gap-1.5">
          <Button
            variant="secondary"
            className="h-8"
            onClick={() => patch(addRest(content, duration))}
          >
            Pause setzen
          </Button>
          <Button
            variant="secondary"
            className="h-8"
            onClick={() => patch(removeLastEvent(content))}
            disabled={content.events.length === 0}
          >
            Letztes Event löschen
          </Button>
          <Button
            variant="secondary"
            className="h-8"
            onClick={() => {
              if (lastIndex >= 0) patch(markTarget(content, lastIndex));
            }}
          >
            Letzten Ton als Zielton
          </Button>
        </div>
      )}
      {allowExport && piece && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            className="h-8"
            onClick={() =>
              downloadText(`${title || "tab"}.svg`, tabSvg(piece, naming, title), "image/svg+xml")
            }
          >
            Bild exportieren
          </Button>
          <Button
            variant="secondary"
            className="h-8"
            onClick={() =>
              downloadText(`${title || "tab"}.pdf`, tabPdf(piece, naming, title), "application/pdf")
            }
          >
            PDF exportieren
          </Button>
        </div>
      )}
      {issues.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-destructive">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
      <ol className="space-y-1 text-sm">
        {content.events.map((event, index) => (
          <li key={`${event.start}-${index}`}>
            {event.degree
              ? `Ton ${event.degree}${event.target ? " · Zielton" : ""}${event.articulation ? ` · ${TECHNIQUE_LABELS[event.articulation]}` : ""}`
              : "Pause"}{" "}
            · Start {event.start} · Dauer {event.duration}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ChordBuilder({
  content,
  naming,
  maxFret,
  readOnly = false,
  allowExport = false,
  showSpecialModes = false,
  customType = false,
  onChange,
}: {
  content: ChordContent;
  naming: Naming;
  maxFret: number;
  readOnly?: boolean;
  allowExport?: boolean;
  showSpecialModes?: boolean;
  customType?: boolean;
  onChange?: (content: ChordContent) => void;
}) {
  const storedKey = originalKeyOf(content);
  const [pc, setPc] = useState(notePc(storedKey.tonic));
  useEffect(() => {
    setPc(notePc(originalKeyOf(content).tonic));
  }, [content.originalKey, content.mode, content.root]);
  const key = keyFromPc(pc, content.mode);
  const root = chordRootKey(content, key);
  const qualities = visibleChordQualityIds(showSpecialModes);
  const check = validateChordShape(content, key, maxFret, customType ? { matchFormula: false } : undefined);
  const voicing = voicingFromFrets(content.frets);
  const lage = clampPosition(content.position ?? 0, maxFret);
  const [low, high] = lageWindow(lage, maxFret);
  const piece = voicing ? realizeChordContent(content, key, { maxFret, position: lage }) : null;
  const chordName = customType
    ? chordDisplayName(root.tonic, content.quality, naming, content.typeLabel)
    : chordSymbol(root.tonic, content.quality, naming);
  const markers: FretMarker[] = [];
  for (let string = 0; string < 6; string++) {
    for (let fret = low; fret <= high; fret++) {
      const chosen = content.frets[string] === fret;
      markers.push({
        string,
        fret,
        midi: pitchAt(string, fret),
        label: String(fret),
        kind: chosen ? "tone" : "scale",
        played: chosen,
        target: false,
      });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <CompactSelect
          toolbar
          label="Grundton"
          value={notePc(root.tonic)}
          onChange={(next) => {
            const nextRoot = keyFromPc(next, content.mode);
            onChange?.({
              ...content,
              root: "1",
              originalKey: keyId(nextRoot),
            });
            setPc(next);
          }}
          options={Array.from({ length: 12 }, (_, value) => ({
            value,
            label: formatNote(keyFromPc(value, content.mode).tonic, naming),
          }))}
        />
        {customType ? (
          <label className="flex min-w-0 flex-col gap-1 text-[11px] text-muted-foreground">
            Akkordtyp
            <Input
              aria-label="Akkordtyp"
              className="h-8"
              value={content.typeLabel ?? ""}
              disabled={readOnly}
              onChange={(event) => onChange?.({ ...content, typeLabel: event.target.value })}
            />
          </label>
        ) : (
          <CompactSelect
            toolbar
            label="Akkordtyp"
            value={content.quality}
            onChange={(quality: ChordQuality) => onChange?.({ ...content, quality })}
            options={qualities.map((id) => ({
              value: id,
              label: CHORD_QUALITIES[id].label,
            }))}
          />
        )}
      </div>
      <Fretboard
        markers={markers}
        lowFret={low}
        highFret={high}
        maxFret={maxFret}
        naming={naming}
        pickAny={!readOnly}
        showLabels={false}
        label="Griffbrett des Akkordbuilders"
        {...(readOnly
          ? {}
          : {
              onSelect: (marker: { string: number; fret: number; midi: number }) =>
                onChange?.({
                  ...content,
                  frets: toggleChordFret(content.frets, marker.string, marker.fret),
                }),
            })}
      />
      {voicing && (
        <ChordDiagram
          voicing={voicing}
          root={root.tonic}
          quality={content.quality}
          name={chordName}
          naming={naming}
          {...(customType ? { labels: "builder" as const } : {})}
        />
      )}
      {piece && (
        <>
          <TabView piece={piece} naming={naming} />
          <TabLegend piece={piece} />
        </>
      )}
      {allowExport && piece && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            className="h-8"
            onClick={() =>
              downloadText(
                `${chordName || "akkord"}.svg`,
                tabSvg(piece, naming, chordName),
                "image/svg+xml",
              )
            }
          >
            Bild exportieren
          </Button>
          <Button
            variant="secondary"
            className="h-8"
            onClick={() =>
              downloadText(
                `${chordName || "akkord"}.pdf`,
                tabPdf(piece, naming, chordName),
                "application/pdf",
              )
            }
          >
            PDF exportieren
          </Button>
        </div>
      )}
      <p className="text-sm">
        {check.ok
          ? "Der Griff ist vollständig und spielbar."
          : "Der Griff erfüllt noch nicht alle Prüfungen."}
      </p>
      {check.issues.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-destructive">
          {check.issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        Gegriffene Töne:{" "}
        {content.frets
          .map((fret, string) => (fret === null ? "x" : `${pcAt(string, fret)}`))
          .join(" ")}
      </p>
    </div>
  );
}

export function MelodyProperties({
  content,
  onChange,
}: {
  content: LickContent;
  onChange: (content: LickContent) => void;
}) {
  const set = (patch: Partial<LickContent>) => onChange(syncLickTiming({ ...content, ...patch }));
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <p className="text-sm">
        Takte
        <span className="mt-1 flex h-8 items-center font-semibold">
          {lickBars(content)} {lickBars(content) === 1 ? "Takt" : "Takte"}
        </span>
      </p>
      <CompactSelect
        label="Taktart"
        value={content.meter ?? "4/4"}
        onChange={(meter: Meter) => set({ meter })}
        options={METER_IDS.map((id) => ({ value: id, label: id }))}
      />
      <label className="text-sm">
        BPM min
        <input
          className="mt-1 block h-8 w-full rounded-md border border-input bg-background px-2"
          type="number"
          value={content.bpmMin ?? 60}
          onChange={(event) => set({ bpmMin: Number(event.target.value) })}
        />
      </label>
      <label className="text-sm">
        BPM max
        <input
          className="mt-1 block h-8 w-full rounded-md border border-input bg-background px-2"
          type="number"
          value={content.bpmMax ?? 100}
          onChange={(event) => set({ bpmMax: Number(event.target.value) })}
        />
      </label>
      <CompactSelect
        label="Tonleiter"
        value={content.scale}
        onChange={(scale: ScaleId) => set({ scale, mode: SCALES[scale].family })}
        options={SCALE_OPTIONS}
      />
      <CompactSelect
        label="Tonart"
        value={content.originalKey ?? (content.mode === "major" ? "C" : "Am")}
        onChange={(originalKey) => {
          const parsed = parseKeyId(originalKey);
          set({ originalKey, mode: parsed?.mode ?? content.mode });
        }}
        options={[...allKeys("major"), ...allKeys("minor")].map((key) => ({
          value: keyId(key),
          label: formatKey(key),
        }))}
      />
      <CompactSelect
        label="Zielton"
        value={content.targetTone ?? "1"}
        onChange={(targetTone: IntervalName) => set({ targetTone })}
        options={SCALES[content.scale].formula.map((degree) => ({ value: degree, label: degree }))}
      />
      <CompactSelect
        label="Lage"
        value={content.position ?? 0}
        onChange={(position) => set({ position })}
        options={availablePositions(content.maxFret ?? 15).map((value) => ({
          value,
          label: value === 0 ? "Offen" : String(value),
        }))}
      />
      <label className="text-sm">
        Maximalbund
        <input
          className="mt-1 block h-8 w-full rounded-md border border-input bg-background px-2"
          type="number"
          min={12}
          max={24}
          value={content.maxFret ?? 15}
          onChange={(event) => set({ maxFret: Number(event.target.value) })}
        />
      </label>
      <CompactSelect
        label="Gitarrentyp"
        value={content.guitarType ?? "western"}
        onChange={(guitarType: GuitarType) => set({ guitarType })}
        options={GUITAR_TYPE_IDS.map((id) => ({ value: id, label: GUITAR_TYPES[id].label }))}
      />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={content.transposable !== false}
          onChange={(event) => set({ transposable: event.target.checked })}
        />
        Transponierbar
      </label>
    </div>
  );
}

export function ChordProperties({
  content,
  onChange,
}: {
  content: ChordContent;
  onChange: (content: ChordContent) => void;
}) {
  const set = (patch: Partial<ChordContent>) => onChange({ ...content, ...patch });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <CompactSelect
        label="Akkordtyp"
        value={content.quality}
        onChange={(quality: ChordQuality) => set({ quality })}
        options={visibleChordQualityIds(true).map((id) => ({
          value: id,
          label: CHORD_QUALITIES[id].label,
        }))}
      />
      <CompactSelect
        label="Grundton"
        value={content.root}
        onChange={(root: IntervalName) => set({ root })}
        options={(["1", "b2", "2", "b3", "3", "4", "b5", "5", "b6", "6", "b7", "7"] as IntervalName[]).map(
          (value) => ({ value, label: value }),
        )}
      />
      <CompactSelect
        label="Tonart"
        value={content.originalKey ?? (content.mode === "major" ? "C" : "Am")}
        onChange={(originalKey) => {
          const parsed = parseKeyId(originalKey);
          set({ originalKey, mode: (parsed?.mode ?? content.mode) as Mode });
        }}
        options={[...allKeys("major"), ...allKeys("minor")].map((key) => ({
          value: keyId(key),
          label: formatKey(key),
        }))}
      />
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={content.transposable !== false}
          onChange={(event) => set({ transposable: event.target.checked })}
        />
        Transponierbar
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={content.allowInversion === true}
          onChange={(event) => set({ allowInversion: event.target.checked })}
        />
        Umkehrung erlauben
      </label>
    </div>
  );
}
