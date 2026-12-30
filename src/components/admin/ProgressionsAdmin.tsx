import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import {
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
import { ProgressionPreview } from "@/components/admin/previews";
import { useAdminAction } from "@/components/admin/use-admin-action";
import { Panel, Segmented, StateMessage } from "@/components/music/controls";
import { Button } from "@/components/ui/button";
import {
  adminErrorMessage,
  adminProgressionsQuery,
  deleteProgression,
  saveProgression,
  setProgressionStatus,
} from "@/lib/admin/api";
import {
  type Errors,
  LEVEL_OPTIONS,
  type ProgressionForm,
  type ProgressionItem,
  SAVED_MESSAGES,
  allErrors,
  duplicateProgression,
  emptyFilter,
  emptyProgressionForm,
  filterList,
  hasErrors,
  progressionContent,
  progressionForm,
  validateProgression,
} from "@/lib/admin/model";
import { basicDegrees, parseFormula, splitFormula } from "@/lib/admin/progression-formula";
import { DEFAULT_PROGRESSION_ID } from "@/lib/bundled-templates";
import { modeLabel } from "@/lib/progressions";
import type { ContentStatus } from "@/lib/template-status";
import type { Mode } from "@/music/core/theory";

export function ProgressionsAdmin() {
  const query = useQuery(adminProgressionsQuery);
  const action = useAdminAction();
  const [filter, setFilter] = useState(() => emptyFilter("sortOrder"));
  const [editing, setEditing] = useState<ProgressionForm | null>(null);
  const [deleting, setDeleting] = useState<ProgressionItem | null>(null);
  const [blocked, setBlocked] = useState<{ title: string; messages: string[] } | null>(null);

  if (query.isPending) return <StateMessage title="Akkordfolgen werden geladen …" />;
  if (query.isError) {
    return (
      <StateMessage
        title="Akkordfolgen konnten nicht geladen werden"
        text={adminErrorMessage(query.error)}
      >
        <Button onClick={() => void query.refetch()}>Erneut versuchen</Button>
      </StateMessage>
    );
  }
  const { items, writable } = query.data;

  const open = (form: ProgressionForm | null) => {
    action.clearError();
    setBlocked(null);
    setEditing(form);
    window.scrollTo(0, 0);
  };
  const changeStatus = (item: ProgressionItem, status: ContentStatus) => {
    setBlocked(null);
    if (status === "published") {
      const messages = [
        ...new Set([
          ...item.issues,
          ...allErrors(validateProgression({ ...progressionForm(item), status }, items)),
        ]),
      ];
      if (messages.length > 0) {
        setBlocked({ title: `„${item.title}“ kann nicht veröffentlicht werden:`, messages });
        return;
      }
    }
    void action.run(() => setProgressionStatus(item.id, status), SAVED_MESSAGES[status]);
  };

  const schemaNotice = !writable && (
    <Notice title="Speichern ist noch gesperrt: In der Tabelle templates fehlen die Spalten status und sort_order. Bitte das vorbereitete SQL ausführen." />
  );

  if (editing) {
    return (
      <div className="space-y-4">
        {schemaNotice}
        <ProgressionEditor
          initial={editing}
          items={items}
          action={action}
          disabled={!writable}
          onClose={() => open(null)}
        />
      </div>
    );
  }

  const visible = filterList(items, filter, (item) => ({
    key: item.id,
    mode: item.mode,
    extra: item.formula,
  }));
  const invalid = items.filter((item) => item.issues.length > 0).length;

  return (
    <div className="space-y-4">
      <SectionIntro
        title="Akkordfolgen"
        text="Harmonische Abfolgen in Stufen, über die geübt wird. Licks, Solos und einzelne Akkordgriffe findest du im Builder."
      />
      {schemaNotice}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {visible.length} von {items.length} Akkordfolgen
        </p>
        <Button className="h-11" onClick={() => open(emptyProgressionForm(items))}>
          <Plus /> Neue Akkordfolge
        </Button>
      </div>
      <FilterBar filter={filter} onChange={setFilter} />
      {invalid > 0 && (
        <Notice
          tone="error"
          title={`${invalid} ${invalid === 1 ? "Akkordfolge hat" : "Akkordfolgen haben"} ungültige Inhalte. Details stehen beim jeweiligen Eintrag.`}
        />
      )}
      {blocked && <Notice tone="error" title={blocked.title} messages={blocked.messages} />}
      {action.error && <Notice tone="error" title={action.error} />}
      {visible.length === 0 ? (
        <StateMessage
          title={items.length === 0 ? "Noch keine Akkordfolgen" : "Keine Treffer"}
          text={
            items.length === 0 ? "Lege die erste Akkordfolge an." : "Passe Suche oder Filter an."
          }
        />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card/70">
          {visible.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-3 px-3 py-3 sm:px-4 xl:flex-row xl:items-center xl:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <LevelRing level={item.level} />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-lg font-semibold break-words">{item.title}</p>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="text-sm">
                    {item.formula || "Keine Akkorde"} · {item.mode ? modeLabel(item.mode) : "?"}
                    <span className="text-muted-foreground"> · Reihenfolge {item.sortOrder}</span>
                  </p>
                  {item.description && (
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                  )}
                  <FieldErrors errors={item.issues} />
                </div>
              </div>
              <RowActions
                title={item.title}
                status={item.status}
                busy={action.busy}
                disabled={!writable}
                onEdit={() => open(progressionForm(item))}
                onDuplicate={() => open(duplicateProgression(item, items))}
                onStatus={(status) => changeStatus(item, status)}
                onDelete={() => setDeleting(item)}
              />
            </li>
          ))}
        </ul>
      )}
      <DeleteDialog
        title={deleting?.title ?? null}
        note={
          deleting?.id === DEFAULT_PROGRESSION_ID
            ? "Das ist die Standardfolge der Startseite. Ohne sie öffnet die erste veröffentlichte Folge."
            : "Gelöschte Akkordfolgen lassen sich nicht wiederherstellen."
        }
        archived={deleting?.status === "archived"}
        onClose={() => setDeleting(null)}
        onArchive={() => deleting && changeStatus(deleting, "archived")}
        onDelete={() => {
          if (deleting) void action.run(() => deleteProgression(deleting.id), "Gelöscht.");
        }}
      />
    </div>
  );
}

function ProgressionEditor({
  initial,
  items,
  action,
  disabled,
  onClose,
}: {
  initial: ProgressionForm;
  items: ProgressionItem[];
  action: ReturnType<typeof useAdminAction>;
  disabled: boolean;
  onClose: () => void;
}) {
  const [form, setForm] = useState(initial);
  const [checkedAs, setCheckedAs] = useState<ContentStatus | null>(null);
  const set = (patch: Partial<ProgressionForm>) => setForm((state) => ({ ...state, ...patch }));
  const stored = items.find((item) => item.id === form.originalId);
  const parsed = parseFormula(form.formula, form.mode);
  const errors: Errors = checkedAs
    ? validateProgression({ ...form, status: checkedAs }, items)
    : form.formula.trim()
      ? { formula: parsed.errors }
      : {};
  const tokens = splitFormula(form.formula);

  const save = async (status: ContentStatus) => {
    setCheckedAs(status);
    if (hasErrors(validateProgression({ ...form, status }, items))) return;
    if (await action.run(() => saveProgression(form, status), SAVED_MESSAGES[status])) onClose();
  };

  return (
    <EditorLayout
      form={
        <Panel title={form.originalId ? "Akkordfolge bearbeiten" : "Neue Akkordfolge"}>
          <div className="space-y-4">
            {stored && stored.issues.length > 0 && (
              <Notice
                tone="error"
                title="Der gespeicherte Inhalt ist ungültig. Beim Speichern wird er durch diese Angaben ersetzt."
                messages={[...stored.issues, `Gespeichert: ${JSON.stringify(stored.raw)}`]}
              />
            )}
            <TextField
              label="Titel"
              value={form.title}
              onChange={(title) => set({ title })}
              errors={errors["title"]}
            />
            <TextField
              label="Beschreibung"
              multiline
              value={form.description}
              onChange={(description) => set({ description })}
            />
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Modus</p>
              <Segmented<Mode>
                label="Modus"
                value={form.mode}
                onChange={(mode) => set({ mode })}
                options={[
                  { value: "major", label: "Dur" },
                  { value: "minor", label: "Moll" },
                ]}
              />
            </div>
            <TextField
              label="Formel"
              value={form.formula}
              onChange={(formula) => set({ formula })}
              placeholder={form.mode === "major" ? "I, V, vi, IV" : "i, VI, III, VII"}
              hint="Stufen mit Komma trennen. Groß = Dur, klein = Moll. Zusätze wie V7, Imaj7, ii7 oder IVsus4 sind möglich."
              errors={errors["formula"]}
            />
            <div role="group" aria-label="Stufe anhängen" className="flex flex-wrap gap-1.5">
              {basicDegrees(form.mode).map((degree) => (
                <Button
                  key={degree}
                  variant="secondary"
                  className="h-10 min-w-11 px-2.5"
                  onClick={() => set({ formula: [...tokens, degree].join(", ") })}
                >
                  {degree}
                </Button>
              ))}
              <Button
                variant="ghost"
                className="h-10"
                disabled={tokens.length === 0}
                onClick={() => set({ formula: tokens.slice(0, -1).join(", ") })}
              >
                Letzte entfernen
              </Button>
            </div>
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
                errors={errors["status"]}
              />
            </div>
            <TextField
              label="ID"
              value={form.id}
              disabled={form.originalId !== null}
              onChange={(id) => set({ id })}
              hint={
                form.originalId
                  ? "Die ID bleibt fest, damit Links und Verlauf erhalten bleiben."
                  : "Wird automatisch erzeugt."
              }
              errors={errors["id"]}
            />
            <EditorActions
              status={form.status}
              errors={checkedAs ? errors : {}}
              saveError={action.error}
              busy={action.busy}
              disabled={disabled}
              onSave={(status) => void save(status)}
              onCancel={onClose}
            />
          </div>
        </Panel>
      }
      preview={<ProgressionPreview content={progressionContent(form)} mode={form.mode} />}
    />
  );
}
