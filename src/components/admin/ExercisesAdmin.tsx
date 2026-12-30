import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import {
  CheckField,
  DeleteDialog,
  EditorActions,
  EditorLayout,
  FieldErrors,
  FilterBar,
  LevelRing,
  Notice,
  RowActions,
  SectionIntro,
  SelectField,
  StatusBadge,
  StatusField,
  TextField,
} from "@/components/admin/fields";
import { ExercisePreview } from "@/components/admin/previews";
import { useAdminAction } from "@/components/admin/use-admin-action";
import { Panel, StateMessage } from "@/components/music/controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGuitar } from "@/hooks/use-guitar";
import {
  adminBuilderQuery,
  adminErrorMessage,
  adminExercisesQuery,
  deleteExercise,
  saveExercise,
  setExerciseStatus,
} from "@/lib/admin/api";
import { BUILDER_TYPE_LABELS, type BuilderItem } from "@/lib/admin/builder";
import {
  CATEGORY_LABELS,
  EXERCISE_POSITIONS,
  type Errors,
  MODE_OPTIONS,
  LEVEL_OPTIONS,
  type ExerciseForm,
  type ExerciseItem,
  FREE_RULE_TEXT,
  KINDS_BY_CATEGORY,
  KIND_LABELS,
  type RulesForm,
  SAVED_MESSAGES,
  TONES,
  TONE_LABELS,
  allErrors,
  categoryLabel,
  draftOnlyReason,
  duplicateExercise,
  emptyExerciseForm,
  emptyFilter,
  exerciseForm,
  exerciseIssues,
  exerciseMode,
  filterList,
  hasErrors,
  isBundledSlug,
  kindLabel,
  linkedBuilderId,
  scaleOptions,
  uniqueSlug,
  validateExercise,
  withCategory,
  withKind,
} from "@/lib/admin/model";
import { canLinkBuilderTab, linkableBuilderTypes } from "@/lib/builder-practice";
import { EXERCISE_CATEGORIES, isExerciseCategory } from "@/lib/exercise-catalog";
import { type ContentStatus, STATUS_LABELS, isContentStatus } from "@/lib/template-status";
import {
  CHORD_QUALITIES,
  CHORD_QUALITY_IDS,
  INTERVAL_LABELS,
  INTERVAL_NAMES,
  type Mode,
  formatNote,
  interval,
  keyFromPc,
} from "@/music/core/theory";
import { positionLabel } from "@/music/guitar/fretboard";

const CATEGORY_OPTIONS = EXERCISE_CATEGORIES.map((value) => ({
  value,
  label: CATEGORY_LABELS[value],
}));

const INTERVAL_OPTIONS = INTERVAL_NAMES.filter((name) => name !== "1")
  .sort((a, b) => interval(a).semitones - interval(b).semitones)
  .map((name) => ({
    value: name,
    label: `${name} · ${INTERVAL_LABELS[name]} (${interval(name).semitones})`,
  }));

export function ExercisesAdmin() {
  const query = useQuery(adminExercisesQuery);
  const action = useAdminAction();
  const [filter, setFilter] = useState(() => emptyFilter("level"));
  const [editing, setEditing] = useState<ExerciseForm | null>(null);
  const [deleting, setDeleting] = useState<ExerciseItem | null>(null);
  const [blocked, setBlocked] = useState<{ title: string; messages: string[] } | null>(null);

  if (query.isPending) return <StateMessage title="Übungen werden geladen …" />;
  if (query.isError) {
    return (
      <StateMessage
        title="Übungen konnten nicht geladen werden"
        text={adminErrorMessage(query.error)}
      >
        <Button onClick={() => void query.refetch()}>Erneut versuchen</Button>
      </StateMessage>
    );
  }
  const items = query.data;

  const open = (form: ExerciseForm | null) => {
    action.clearError();
    setBlocked(null);
    setEditing(form);
    window.scrollTo(0, 0);
  };
  const changeStatus = (item: ExerciseItem, status: ContentStatus) => {
    setBlocked(null);
    if (status === "published") {
      const messages = [
        ...new Set([
          ...exerciseIssues({ ...item, status }, items),
          ...allErrors(validateExercise(exerciseForm(item), items, status)),
        ]),
      ];
      if (messages.length > 0) {
        setBlocked({ title: `„${item.title}“ kann nicht veröffentlicht werden:`, messages });
        return;
      }
    }
    void action.run(() => setExerciseStatus(item.slug, status, items), SAVED_MESSAGES[status]);
  };

  if (editing) {
    return (
      <ExerciseEditor initial={editing} items={items} action={action} onClose={() => open(null)} />
    );
  }

  const visible = filterList(items, filter, (item) => ({
    key: item.slug,
    category: item.category,
    mode: exerciseMode(item),
    extra: `${item.instruction} ${kindLabel(item.kind)}`,
  }));
  const bundled = items.filter((item) => item.bundledOnly).length;
  const hasFree = items.some(
    (item) => item.category === "progression" && item.isFree && item.status === "published",
  );
  const protectedItem = deleting !== null && isBundledSlug(deleting.slug);

  return (
    <div className="space-y-4">
      <SectionIntro
        title="Übungsaufgaben"
        text="Aufgaben mit Anleitung, Schritten und Regeln, zum Beispiel für Zieltöne und Phrasierung. Festgelegte Licks, Solos und Akkordgriffe pflegst du im Builder und verknüpfst sie hier bei Bedarf."
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {visible.length} von {items.length} Übungen
        </p>
        <Button className="h-11" onClick={() => open(emptyExerciseForm(items))}>
          <Plus /> Neue Übung
        </Button>
      </div>
      <FilterBar filter={filter} onChange={setFilter} categories={CATEGORY_OPTIONS} />
      {bundled > 0 && (
        <Notice
          title={`${bundled} mitgelieferte Übungen fehlen in der Datenbank. Beim ersten Speichern werden sie mit ihrem bisherigen Slug übernommen.`}
        />
      )}
      {!hasFree && (
        <Notice title="Keine freie Akkordfolgen-Übung ist veröffentlicht. Gäste sehen dann keine Übungen." />
      )}
      {blocked && <Notice tone="error" title={blocked.title} messages={blocked.messages} />}
      {action.error && <Notice tone="error" title={action.error} />}
      {visible.length === 0 ? (
        <StateMessage title="Keine Treffer" text="Passe Suche oder Filter an." />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card/70">
          {visible.map((item) => {
            const draftOnly = draftOnlyReason(item.category, item.kind);
            return (
              <li
                key={item.slug}
                className="flex flex-col gap-3 px-3 py-3 sm:px-4 xl:flex-row xl:items-center xl:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <LevelRing level={item.level} />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold break-words">{item.title}</p>
                      <StatusBadge status={item.status} />
                      {item.isFree && (
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">
                          Free
                        </span>
                      )}
                      {linkedBuilderId(item) && (
                        <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold">
                          Builder-Tab verknüpft
                        </span>
                      )}
                      {draftOnly && (
                        <span className="text-xs font-semibold text-warning">
                          Vorbereitet, nur Entwurf
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {categoryLabel(item.category)} · {kindLabel(item.kind)} · Reihenfolge{" "}
                      {item.sortOrder}
                    </p>
                    <p className="text-xs break-all text-muted-foreground">{item.slug}</p>
                    <FieldErrors errors={exerciseIssues(item, items)} />
                  </div>
                </div>
                <RowActions
                  title={item.title}
                  status={item.status}
                  busy={action.busy}
                  canPublish={!draftOnly}
                  onEdit={() => open(exerciseForm(item))}
                  onDuplicate={() => open(duplicateExercise(item, items))}
                  onStatus={(status) => changeStatus(item, status)}
                  onDelete={() => setDeleting(item)}
                />
              </li>
            );
          })}
        </ul>
      )}
      <DeleteDialog
        title={deleting?.title ?? null}
        allowDelete={!protectedItem}
        note={
          protectedItem
            ? "Diese Übung gehört zum mitgelieferten Katalog und kann nicht gelöscht werden."
            : "Beim Löschen geht die Zuordnung zum Fortschritt der Nutzer verloren."
        }
        archived={deleting?.status === "archived"}
        onClose={() => setDeleting(null)}
        onArchive={() => deleting && changeStatus(deleting, "archived")}
        onDelete={() => {
          if (deleting) void action.run(() => deleteExercise(deleting.slug), "Gelöscht.");
        }}
      />
    </div>
  );
}

function ExerciseEditor({
  initial,
  items,
  action,
  onClose,
}: {
  initial: ExerciseForm;
  items: ExerciseItem[];
  action: ReturnType<typeof useAdminAction>;
  onClose: () => void;
}) {
  const [form, setForm] = useState(initial);
  const builderQuery = useQuery(adminBuilderQuery);
  const templates = builderQuery.data?.items ?? [];
  const [checkedAs, setCheckedAs] = useState<ContentStatus | null>(null);
  const set = (patch: Partial<ExerciseForm>) => setForm((state) => ({ ...state, ...patch }));
  const setRules = (patch: Partial<RulesForm>) =>
    setForm((state) => ({ ...state, rules: { ...state.rules, ...patch } }));
  const errors: Errors = checkedAs ? validateExercise(form, items, checkedAs) : {};
  const stored = items.find((item) => item.slug === form.originalSlug);
  const storedIssues = stored ? exerciseIssues(stored, items) : [];
  const draftOnly = draftOnlyReason(form.category, form.kind);
  const kinds = isExerciseCategory(form.category) ? KINDS_BY_CATEGORY[form.category] : [];

  const save = async (status: ContentStatus) => {
    const next =
      form.originalSlug === null ? { ...form, slug: uniqueSlug(form.title, items) } : form;
    setCheckedAs(status);
    if (hasErrors(validateExercise(next, items, status))) return;
    if (await action.run(() => saveExercise(next, status, items), SAVED_MESSAGES[status])) {
      onClose();
    }
  };

  return (
    <EditorLayout
      form={
        <Panel title={form.originalSlug ? "Übung bearbeiten" : "Neue Übung"}>
          <div className="space-y-4">
            {storedIssues.length > 0 && (
              <Notice
                tone="error"
                title="Die gespeicherte Übung ist ungültig."
                messages={storedIssues}
              />
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Kategorie"
                value={form.category}
                onChange={(value) =>
                  isExerciseCategory(value) && setForm(withCategory(form, value))
                }
                options={CATEGORY_OPTIONS}
                errors={errors["category"]}
              />
              <SelectField
                label="Mechanik"
                value={form.kind}
                onChange={(kind) => setForm(withKind(form, kind))}
                options={kinds.map((kind) => ({
                  value: kind,
                  label: `${KIND_LABELS[kind]} (${kind})${
                    draftOnlyReason(form.category, kind) ? " – nur Entwurf" : ""
                  }`,
                }))}
                errors={errors["kind"]}
              />
            </div>
            {draftOnly && <Notice title={draftOnly} />}
            <TextField
              label="Titel"
              value={form.title}
              onChange={(title) =>
                set(
                  form.originalSlug === null
                    ? { title, slug: uniqueSlug(title, items) }
                    : { title },
                )
              }
              errors={errors["title"]}
            />
            <TextField
              label="Slug"
              value={form.originalSlug === null ? uniqueSlug(form.title, items) : form.slug}
              disabled
              onChange={() => undefined}
              hint="Der Slug entsteht automatisch aus dem Titel, verknüpft den Fortschritt der Nutzer und bleibt nach dem Anlegen fest."
              errors={errors["slug"]}
            />
            <TextField
              label="Beschreibung"
              multiline
              value={form.description}
              onChange={(description) => set({ description })}
            />
            <TextField
              label="Anleitung"
              multiline
              value={form.instruction}
              onChange={(instruction) => set({ instruction })}
              errors={errors["instruction"]}
            />
            <StepsField
              steps={form.steps}
              onChange={(steps) => set({ steps })}
              errors={errors["steps"]}
            />
            <fieldset className="min-w-0 space-y-3 rounded-lg border border-border p-3">
              <legend className="px-1 text-sm font-semibold">Regeln: {kindLabel(form.kind)}</legend>
              <RuleFields
                kind={form.kind}
                rules={form.rules}
                set={setRules}
                errors={errors}
              />
            </fieldset>
            {canLinkBuilderTab(form.kind) && (
              <fieldset className="min-w-0 space-y-3 rounded-lg border border-border p-3">
                <legend className="px-1 text-sm font-semibold">Verknüpfter Builder-Tab</legend>
                <TemplateField
                  kind={form.kind}
                  rules={form.rules}
                  set={setRules}
                  templates={templates}
                />
              </fieldset>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <SelectField
                label="Level"
                value={form.level}
                onChange={(level) => set({ level })}
                options={LEVEL_OPTIONS}
                errors={errors["level"]}
              />
              <TextField
                label="Reihenfolge"
                numeric
                value={form.sortOrder}
                onChange={(sortOrder) => set({ sortOrder })}
                errors={errors["sortOrder"]}
              />
              <StatusField
                value={form.status}
                onChange={(status) => set({ status })}
                canPublish={!draftOnly}
                errors={errors["status"]}
              />
            </div>
            <CheckField
              label="Free (ohne Anmeldung)"
              checked={form.isFree}
              onChange={(isFree) => set({ isFree })}
              hint={FREE_RULE_TEXT}
              errors={errors["isFree"]}
            />
            <EditorActions
              status={form.status}
              errors={errors}
              saveError={action.error}
              busy={action.busy}
              canPublish={!draftOnly}
              onSave={(status) => void save(status)}
              onCancel={onClose}
            />
          </div>
        </Panel>
      }
      preview={
        <ExercisePreview
          key={`${form.kind}:${form.rules.mode}:${form.rules.position}:${form.rules.rootPc}`}
          form={form}
        />
      }
    />
  );
}

function StepsField({
  steps,
  onChange,
  errors,
}: {
  steps: string[];
  onChange: (steps: string[]) => void;
  errors: string[] | undefined;
}) {
  const move = (from: number, to: number) => {
    const next = [...steps];
    const [step] = next.splice(from, 1);
    next.splice(to, 0, step ?? "");
    onChange(next);
  };
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="mb-1.5 text-sm font-medium">Schritte</legend>
      <ol className="space-y-2">
        {steps.map((step, index) => (
          <li key={index} className="flex flex-wrap items-center justify-end gap-1 sm:flex-nowrap">
            <span className="w-5 shrink-0 text-sm text-muted-foreground">{index + 1}.</span>
            <Input
              aria-label={`Schritt ${index + 1}`}
              className="h-11 min-w-0 flex-1 basis-[calc(100%-2rem)] sm:basis-0"
              value={step}
              onChange={(event) =>
                onChange(steps.map((entry, i) => (i === index ? event.target.value : entry)))
              }
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Schritt ${index + 1} nach oben`}
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
            >
              <ArrowUp />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Schritt ${index + 1} nach unten`}
              disabled={index === steps.length - 1}
              onClick={() => move(index, index + 1)}
            >
              <ArrowDown />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Schritt ${index + 1} entfernen`}
              onClick={() => onChange(steps.filter((_, i) => i !== index))}
            >
              <X />
            </Button>
          </li>
        ))}
      </ol>
      <FieldErrors errors={errors} />
      <Button variant="secondary" className="h-10" onClick={() => onChange([...steps, ""])}>
        <Plus /> Schritt hinzufügen
      </Button>
    </fieldset>
  );
}

type TemplateChoice = Pick<BuilderItem, "id" | "type" | "title" | "status">;

function templateChoices(kind: string, templates: TemplateChoice[], linked: string) {
  const types = linkableBuilderTypes(kind);
  return templates
    .filter((item) => types.includes(item.type))
    .filter((item) => item.status !== "archived" || item.id === linked)
    .map((item) => {
      const status =
        item.status === "published"
          ? ""
          : `, ${isContentStatus(item.status) ? STATUS_LABELS[item.status] : item.status}`;
      return {
        value: item.id,
        label: `${item.title} (${BUILDER_TYPE_LABELS[item.type]}${status})`,
      };
    });
}

function TemplateField({
  kind,
  rules,
  set,
  templates,
}: {
  kind: string;
  rules: RulesForm;
  set: (patch: Partial<RulesForm>) => void;
  templates: TemplateChoice[];
}) {
  return (
    <SelectField
      label="Gespeicherter Builder-Tab"
      value={rules.templateId}
      onChange={(templateId) => set({ templateId })}
      hint="Optional. Die Übung verweist nur auf diesen Tab. Töne und Griff bearbeitest du im Builder, und Nutzer sehen ihn erst nach der Veröffentlichung."
      options={[
        { value: "", label: "Kein Builder-Tab" },
        ...templateChoices(kind, templates, rules.templateId),
      ]}
    />
  );
}

function RuleFields({
  kind,
  rules,
  set,
  errors,
}: {
  kind: string;
  rules: RulesForm;
  set: (patch: Partial<RulesForm>) => void;
  errors: Errors;
}) {
  const { naming } = useGuitar();
  const hideLabels = (
    <CheckField
      label="Labels verstecken"
      checked={rules.hideLabels}
      onChange={(hideLabels) => set({ hideLabels })}
    />
  );
  const rootField = (mode: Mode) => (
    <SelectField
      label="Grundton"
      value={rules.rootPc}
      onChange={(rootPc) => set({ rootPc })}
      errors={errors["rootPc"]}
      options={[
        { value: "", label: "Aktueller Grundton" },
        ...Array.from({ length: 12 }, (_, pc) => ({
          value: String(pc),
          label: formatNote(keyFromPc(pc, mode).tonic, naming),
        })),
      ]}
    />
  );

  switch (kind) {
    case "target_note":
      return (
        <SelectField
          label="Zielton"
          value={rules.tone}
          onChange={(tone) => set({ tone })}
          options={TONES.map((tone) => ({ value: tone, label: TONE_LABELS[tone] }))}
          errors={errors["tone"]}
        />
      );
    case "phrasing":
      return (
        <TextField
          label="Höchstzahl an Tönen"
          numeric
          value={rules.maxNotes}
          onChange={(maxNotes) => set({ maxNotes })}
          hint="Leer lassen, wenn es keine Begrenzung gibt."
          errors={errors["maxNotes"]}
        />
      );
    case "strings":
      return (
        <>
          <SelectField
            label="Richtung"
            value={rules.direction}
            onChange={(direction) => set({ direction })}
            options={[
              { value: "up", label: "Aufwärts (zum Korpus)" },
              { value: "down", label: "Abwärts (zur Kopfplatte)" },
            ]}
            errors={errors["direction"]}
          />
          {hideLabels}
        </>
      );
    case "random":
      return hideLabels;
    case "scale":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label="Modus"
            value={rules.mode}
            options={MODE_OPTIONS}
            onChange={(value) => {
              const mode = value as Mode;
              set({ mode, scale: scaleOptions(mode)[0]?.id ?? "" });
            }}
          />
          <SelectField
            label="Tonleiter"
            value={rules.scale}
            onChange={(scale) => set({ scale })}
            options={scaleOptions(rules.mode).map((o) => ({ value: o.id, label: o.label }))}
            errors={errors["scale"]}
          />
          <SelectField
            label="Lage"
            value={rules.position}
            onChange={(position) => set({ position })}
            options={[
              ...EXERCISE_POSITIONS.map((p) => ({ value: String(p), label: positionLabel(p) })),
              { value: "", label: "Ganzes Griffbrett" },
            ]}
            errors={errors["position"]}
          />
          {rootField(rules.mode)}
        </div>
      );
    case "intervals":
      return (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              label="Intervall"
              value={rules.interval}
              onChange={(value) => set({ interval: value, semitones: "" })}
              options={[{ value: "", label: "Keins (über Halbtöne)" }, ...INTERVAL_OPTIONS]}
              errors={errors["interval"]}
            />
            <TextField
              label="Halbtöne"
              numeric
              value={rules.semitones}
              onChange={(semitones) => set({ semitones })}
              hint="Optional bei gewähltem Intervall. 12 = Oktave."
              errors={errors["semitones"]}
            />
            <TextField
              label="Label"
              value={rules.intervalLabel}
              onChange={(intervalLabel) => set({ intervalLabel })}
              placeholder={rules.interval || "z. B. 8"}
              errors={errors["intervalLabel"]}
            />
            <SelectField
              label="Modus der Grundtöne"
              value={rules.mode}
              options={MODE_OPTIONS}
              onChange={(value) => set({ mode: value as Mode })}
            />
          </div>
          <TextField
            label="Hinweis"
            multiline
            value={rules.hint}
            onChange={(hint) => set({ hint })}
          />
          {hideLabels}
        </>
      );
    case "chord_builder":
    case "rhythm":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label="Akkordtyp"
            value={rules.chordQuality}
            onChange={(chordQuality) => set({ chordQuality })}
            options={CHORD_QUALITY_IDS.map((q) => ({ value: q, label: CHORD_QUALITIES[q].label }))}
            errors={errors["chordQuality"]}
          />
          {rootField("major")}
          {kind === "rhythm" && (
            <TextField
              label="Rhythmusmuster"
              value={rules.pattern}
              onChange={(pattern) => set({ pattern })}
              hint="Zum Beispiel 1 2 3 4 oder 1 + 2 +."
              errors={errors["pattern"]}
            />
          )}
        </div>
      );
    case "lick":
    case "call_response":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Takte"
            numeric
            value={rules.bars}
            onChange={(bars) => set({ bars })}
            hint={kind === "lick" ? "1 oder 2 Takte." : "1 bis 4 Takte."}
            errors={errors["bars"]}
          />
          <ScaleRuleFields rules={rules} set={set} errors={errors} rootField={rootField} />
        </div>
      );
    case "arpeggio":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label="Richtung"
            value={rules.direction}
            onChange={(direction) => set({ direction })}
            options={[
              { value: "up", label: "Aufwärts" },
              { value: "down", label: "Abwärts" },
            ]}
            errors={errors["direction"]}
          />
          <SelectField
            label="Akkordtyp"
            value={rules.chordQuality}
            onChange={(chordQuality) => set({ chordQuality })}
            options={CHORD_QUALITY_IDS.map((q) => ({ value: q, label: CHORD_QUALITIES[q].label }))}
            errors={errors["chordQuality"]}
          />
          {rootField("major")}
          <ScaleRuleFields rules={rules} set={set} errors={errors} rootField={rootField} />
        </div>
      );
    case "solo":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Mindesttakte"
            numeric
            value={rules.minBars}
            onChange={(minBars) => set({ minBars })}
            hint="Leer lassen für eine freie Länge. Die Tab-Ansicht der Folge bleibt sichtbar."
            errors={errors["minBars"]}
          />
        </div>
      );
    case "free_improvisation":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Mindesttakte"
            numeric
            value={rules.minBars}
            onChange={(minBars) => set({ minBars })}
            hint="Mindestens 1 Takt. Level muss 10 sein."
            errors={errors["minBars"]}
          />
          <CheckField
            label="Metronom anbieten"
            checked={rules.metronome}
            onChange={(metronome) => set({ metronome })}
          />
          <ScaleRuleFields rules={rules} set={set} errors={errors} rootField={rootField} />
        </div>
      );
    case "chord_tones":
      return (
        <SelectField
          label="Schwerpunkt"
          value={rules.tone}
          onChange={(tone) => set({ tone })}
          options={[
            { value: "", label: "Alle Akkordtöne" },
            ...TONES.map((tone) => ({ value: tone, label: TONE_LABELS[tone] })),
          ]}
          errors={errors["tone"]}
        />
      );
    case "transpose":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Halbtöne"
            numeric
            value={rules.semitones}
            onChange={(semitones) => set({ semitones })}
            hint="1 bis 11 Halbtöne nach oben."
            errors={errors["semitones"]}
          />
          <ScaleRuleFields rules={rules} set={set} errors={errors} rootField={rootField} />
        </div>
      );
    default:
      return <p className="text-sm text-muted-foreground">Bitte eine gültige Mechanik wählen.</p>;
  }
}

function ScaleRuleFields({
  rules,
  set,
  errors,
  rootField,
}: {
  rules: RulesForm;
  set: (patch: Partial<RulesForm>) => void;
  errors: Errors;
  rootField: (mode: Mode) => ReactNode;
}) {
  return (
    <>
      <SelectField
        label="Modus"
        value={rules.mode}
        options={MODE_OPTIONS}
        onChange={(value) => {
          const mode = value as Mode;
          set({ mode, scale: scaleOptions(mode)[0]?.id ?? "" });
        }}
      />
      <SelectField
        label="Tonleiter"
        value={rules.scale}
        onChange={(scale) => set({ scale })}
        options={scaleOptions(rules.mode).map((o) => ({ value: o.id, label: o.label }))}
        errors={errors["scale"]}
      />
      {rootField(rules.mode)}
    </>
  );
}
