import { useId, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CompactSelect } from "@/components/music/controls";
import {
  LEVEL_OPTIONS,
  MODE_OPTIONS,
  type Errors,
  type ListFilter,
  type SortKey,
  allErrors,
} from "@/lib/admin/model";
import { levelRingColor } from "@/lib/exercises";
import {
  CONTENT_STATUSES,
  type ContentStatus,
  STATUS_LABELS,
  isContentStatus,
} from "@/lib/template-status";
import { cn } from "@/lib/utils";

export interface Option {
  value: string;
  label: string;
}

export function FieldErrors({ errors }: { errors?: string[] | undefined }) {
  if (!errors?.length) return null;
  return (
    <ul className="space-y-0.5 text-sm text-destructive">
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

interface FieldProps {
  label: string;
  hint?: string | undefined;
  errors?: string[] | undefined;
  className?: string | undefined;
}

function Field({
  id,
  label,
  hint,
  errors,
  className,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <FieldErrors errors={errors} />
    </div>
  );
}

export function TextField({
  value,
  onChange,
  multiline = false,
  numeric = false,
  disabled = false,
  placeholder,
  ...field
}: FieldProps & {
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  numeric?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  const id = useId();
  const shared = {
    id,
    value,
    disabled,
    placeholder,
    "aria-invalid": Boolean(field.errors?.length),
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  };
  return (
    <Field id={id} {...field}>
      {multiline ? (
        <Textarea {...shared} rows={3} className="min-h-20" />
      ) : (
        <Input {...shared} className="h-11" inputMode={numeric ? "numeric" : undefined} />
      )}
    </Field>
  );
}

export function SelectField({
  value,
  onChange,
  options,
  ...field
}: FieldProps & { value: string; onChange: (value: string) => void; options: Option[] }) {
  const id = useId();
  const known = options.some((option) => option.value === value);
  return (
    <Field id={id} {...field}>
      <select
        id={id}
        value={value}
        aria-invalid={Boolean(field.errors?.length)}
        onChange={(event) => onChange(event.target.value)}
        className="block h-11 w-full rounded-md border border-input bg-background px-2 text-base text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
      >
        {!known && <option value={value}>{value ? `Ungültig: ${value}` : "Bitte wählen"}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function CheckField({
  label,
  checked,
  onChange,
  hint,
  errors,
}: FieldProps & { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="space-y-1">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-primary"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        {label}
      </label>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <FieldErrors errors={errors} />
    </div>
  );
}

/** Says which kind of content an admin tab holds. */
export function SectionIntro({ title, text }: { title: string; text: string }) {
  return (
    <div className="space-y-1">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      <p className="max-w-3xl text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

export function Notice({
  tone = "warning",
  title,
  messages = [],
}: {
  tone?: "warning" | "error";
  title: string;
  messages?: string[];
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex gap-3 rounded-lg border px-4 py-3 text-sm",
        tone === "error" ? "border-destructive/60" : "border-warning/50",
      )}
    >
      <AlertTriangle
        aria-hidden
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "error" ? "text-destructive" : "text-warning",
        )}
      />
      <div className="min-w-0 break-words">
        <p className="font-medium">{title}</p>
        {messages.length > 0 && (
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        status === "published" && "border-success/50 text-success",
        status === "draft" && "border-warning/50 text-warning",
        status === "archived" && "border-border text-muted-foreground",
        !isContentStatus(status) && "border-destructive/60 text-destructive",
      )}
    >
      {isContentStatus(status) ? STATUS_LABELS[status] : status}
    </span>
  );
}

export function LevelRing({ level }: { level: number }) {
  return (
    <span
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border-[3px] text-sm font-bold"
      style={{ borderColor: levelRingColor(Number.isFinite(level) ? level : 1) }}
      aria-label={`Level ${level}`}
    >
      {Number.isFinite(level) ? level : "?"}
    </span>
  );
}

export function FilterBar({
  filter,
  onChange,
  categories,
}: {
  filter: ListFilter;
  onChange: (filter: ListFilter) => void;
  categories?: Option[];
}) {
  const set = (patch: Partial<ListFilter>) => onChange({ ...filter, ...patch });
  const all = (options: Option[]) => [{ value: "", label: "Alle" }, ...options];
  const cell = "w-[calc(50%-0.25rem)] sm:w-36";
  return (
    <div className="flex min-w-0 flex-wrap items-end gap-2 rounded-lg border border-border bg-card/80 px-3 py-2.5">
      <label className="flex w-full flex-col gap-0.5 text-[11px] text-muted-foreground lg:w-64">
        Suche
        <Input
          type="search"
          className="h-10 bg-background text-foreground"
          placeholder="Titel, Text oder ID"
          value={filter.search}
          onChange={(event) => set({ search: event.target.value })}
        />
      </label>
      <CompactSelect
        className={cell}
        label="Status filtern"
        value={filter.status}
        onChange={(status) => set({ status })}
        options={all(CONTENT_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })))}
      />
      {categories && (
        <CompactSelect
          className="w-full sm:w-48"
          label="Kategorie filtern"
          value={filter.category}
          onChange={(category) => set({ category })}
          options={all(categories)}
        />
      )}
      <CompactSelect
        className={cell}
        label="Level filtern"
        value={filter.level}
        onChange={(level) => set({ level })}
        options={all(LEVEL_OPTIONS)}
      />
      <CompactSelect
        className={cell}
        label="Modus filtern"
        value={filter.mode}
        onChange={(mode) => set({ mode })}
        options={all(MODE_OPTIONS)}
      />
      <CompactSelect<SortKey>
        className={cell}
        label="Sortierung"
        value={filter.sort}
        onChange={(sort) => set({ sort })}
        options={[
          { value: "sortOrder", label: "Reihenfolge" },
          { value: "level", label: "Level" },
        ]}
      />
    </div>
  );
}

export function RowActions({
  title,
  status,
  busy,
  disabled = false,
  canPublish = true,
  onEdit,
  onDuplicate,
  onStatus,
  onDelete,
}: {
  title: string;
  status: string;
  busy: boolean;
  disabled?: boolean;
  canPublish?: boolean;
  onEdit: () => void;
  onDuplicate: () => void;
  onStatus: (status: ContentStatus) => void;
  onDelete: () => void;
}) {
  const action = (label: string, onClick: () => void, off = disabled, primary = false) => (
    <Button
      variant={primary ? "secondary" : "ghost"}
      className="h-10 px-3"
      aria-label={`${label}: ${title}`}
      disabled={busy || off}
      onClick={onClick}
    >
      {label}
    </Button>
  );
  return (
    <div className="flex flex-wrap gap-1">
      {action("Bearbeiten", onEdit, false, true)}
      {action("Duplizieren", onDuplicate)}
      {status !== "published" &&
        canPublish &&
        action("Veröffentlichen", () => onStatus("published"))}
      {status !== "draft" && action("Als Entwurf", () => onStatus("draft"))}
      {status !== "archived" && action("Archivieren", () => onStatus("archived"))}
      {action("Löschen", onDelete)}
    </div>
  );
}

export function DeleteDialog({
  title,
  note,
  archived,
  allowDelete = true,
  onClose,
  onArchive,
  onDelete,
}: {
  title: string | null;
  note: string;
  archived: boolean;
  allowDelete?: boolean;
  onClose: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  return (
    <AlertDialog open={title !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className="max-w-[calc(100%-2rem)] rounded-lg sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {allowDelete ? `„${title}“ löschen?` : `„${title}“ archivieren?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {note} Archivieren blendet den Eintrag aus und lässt sich rückgängig machen.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:space-x-0">
          <AlertDialogCancel className="mt-0 h-11">Abbrechen</AlertDialogCancel>
          {allowDelete && (
            <Button
              variant="destructive"
              className="h-11"
              onClick={() => {
                onDelete();
                onClose();
              }}
            >
              Endgültig löschen
            </Button>
          )}
          {!archived && (
            <AlertDialogAction className="h-11" onClick={onArchive}>
              Archivieren
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function StatusField({
  value,
  onChange,
  errors,
  canPublish = true,
}: {
  value: ContentStatus;
  onChange: (status: ContentStatus) => void;
  errors?: string[] | undefined;
  canPublish?: boolean;
}) {
  return (
    <SelectField
      label="Status"
      value={value}
      errors={errors}
      onChange={(next) => isContentStatus(next) && onChange(next)}
      options={CONTENT_STATUSES.filter((s) => canPublish || s !== "published").map((s) => ({
        value: s,
        label: STATUS_LABELS[s],
      }))}
    />
  );
}

export function EditorActions({
  status,
  errors,
  saveError,
  busy,
  disabled = false,
  canPublish = true,
  onSave,
  onCancel,
}: {
  status: ContentStatus;
  errors: Errors;
  saveError: string | null;
  busy: boolean;
  disabled?: boolean;
  canPublish?: boolean;
  onSave: (status: ContentStatus) => void;
  onCancel: () => void;
}) {
  const messages = allErrors(errors);
  const off = busy || disabled;
  return (
    <div className="space-y-3">
      {messages.length > 0 && (
        <Notice tone="error" title="Bitte prüfe diese Angaben:" messages={messages} />
      )}
      {saveError && <Notice tone="error" title={`Speichern fehlgeschlagen: ${saveError}`} />}
      <div className="flex flex-wrap gap-2">
        {status === "archived" ? (
          <Button className="h-11" disabled={off} onClick={() => onSave("archived")}>
            Archiviert speichern
          </Button>
        ) : (
          canPublish && (
            <Button className="h-11" disabled={off} onClick={() => onSave("published")}>
              Veröffentlichen
            </Button>
          )
        )}
        <Button
          variant={canPublish || status === "archived" ? "secondary" : "default"}
          className="h-11"
          disabled={off}
          onClick={() => onSave("draft")}
        >
          Entwurf speichern
        </Button>
        <Button variant="ghost" className="h-11" disabled={busy} onClick={onCancel}>
          Zurück zur Liste
        </Button>
      </div>
    </div>
  );
}

export function EditorLayout({ form, preview }: { form: ReactNode; preview: ReactNode }) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="min-w-0">{form}</div>
      <div className="min-w-0">{preview}</div>
    </div>
  );
}
