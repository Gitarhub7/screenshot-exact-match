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
  TextField,
} from "@/components/admin/fields";
import { TabScanner } from "@/components/admin/TabScanner";
import { useAdminAction } from "@/components/admin/use-admin-action";
import {
  ChordBuilder,
  ChordProperties,
  MelodyBuilder,
  MelodyProperties,
} from "@/components/music/PhraseBuilder";
import { Panel, StateMessage } from "@/components/music/controls";
import { TabView } from "@/components/music/TabView";
import { Button } from "@/components/ui/button";
import { useGuitar } from "@/hooks/use-guitar";
import { originalKeyOf } from "@/music/core/builder";
import { realizeChordContent, realizeLick } from "@/music/guitar/realize";
import {
  adminBuilderQuery,
  adminErrorMessage,
  deleteBuilder,
  saveBuilder,
  setBuilderStatus,
} from "@/lib/admin/api";
import {
  BUILDER_TYPE_LABELS,
  type BuilderForm,
  type BuilderItem,
  builderForm,
  duplicateBuilder,
  emptyBuilderForm,
  validateBuilder,
} from "@/lib/admin/builder";
import {
  type Errors,
  LEVEL_OPTIONS,
  SAVED_MESSAGES,
  allErrors,
  emptyFilter,
  filterList,
  hasErrors,
} from "@/lib/admin/model";
import { chordFromScan, lickFromScan, type ScanResult } from "@/lib/scan";
import type { ContentStatus } from "@/lib/template-status";
import { BUILDER_TEMPLATE_TYPES, type BuilderTemplateType } from "@/music/core/content";

export function BuilderAdmin() {
  const query = useQuery(adminBuilderQuery);
  const action = useAdminAction();
  const [filter, setFilter] = useState(() => emptyFilter("sortOrder"));
  const [editing, setEditing] = useState<BuilderForm | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanNotice, setScanNotice] = useState<ScanResult | null>(null);
  const [deleting, setDeleting] = useState<BuilderItem | null>(null);
  const [blocked, setBlocked] = useState<{ title: string; messages: string[] } | null>(null);

  if (query.isPending) return <StateMessage title="Vorlagen werden geladen …" />;
  if (query.isError) {
    return (
      <StateMessage
        title="Vorlagen konnten nicht geladen werden"
        text={adminErrorMessage(query.error)}
      >
        <Button onClick={() => void query.refetch()}>Erneut versuchen</Button>
      </StateMessage>
    );
  }
  const { items, writable } = query.data;
  const open = (form: BuilderForm | null) => {
    action.clearError();
    setBlocked(null);
    setScanning(false);
    setScanNotice(null);
    setEditing(form);
    window.scrollTo(0, 0);
  };
  const acceptScan = (result: ScanResult) => {
    const type: BuilderTemplateType =
      result.kind === "chord" || result.kind === "solo" || result.kind === "lick"
        ? result.kind
        : "lick";
    const form = emptyBuilderForm(items, type);
    if (type === "chord") {
      const mapped = chordFromScan(result);
      form.chord = mapped.content;
      form.title = mapped.content.originalKey
        ? `Akkord ${mapped.content.originalKey}`
        : "Gescannter Akkord";
      setScanNotice(mapped.scan);
    } else {
      const mapped = lickFromScan(result, type);
      form.lick = mapped.content;
      form.title = type === "solo" ? "Gescanntes Solo" : "Gescanntes Lick";
      setScanNotice(mapped.scan);
    }
    form.description = "Aus einem eigenen oder lizenzierten Screenshot übernommen. Bitte prüfen.";
    action.clearError();
    setBlocked(null);
    setScanning(false);
    setEditing(form);
    window.scrollTo(0, 0);
  };
  const changeStatus = (item: BuilderItem, status: ContentStatus) => {
    setBlocked(null);
    if (status === "published") {
      const messages = [
        ...new Set([
          ...item.issues,
          ...allErrors(validateBuilder({ ...builderForm(item), status }, items)),
        ]),
      ];
      if (messages.length > 0) {
        setBlocked({ title: `„${item.title}“ kann nicht veröffentlicht werden:`, messages });
        return;
      }
    }
    void action.run(() => setBuilderStatus(item.id, status), SAVED_MESSAGES[status]);
  };

  const schemaNotice = !writable && (
    <Notice title="Speichern ist noch gesperrt: In der Tabelle templates fehlen Spalten oder Typen. Bitte das vorbereitete SQL aus seed.sql ausführen." />
  );

  if (scanning) {
    return (
      <div className="space-y-4">
        {schemaNotice}
        <TabScanner onCancel={() => setScanning(false)} onAccept={acceptScan} />
      </div>
    );
  }

  if (editing) {
    return (
      <div className="space-y-4">
        {schemaNotice}
        <BuilderEditor
          initial={editing}
          items={items}
          action={action}
          disabled={!writable}
          scanNotice={scanNotice}
          onClose={() => open(null)}
        />
      </div>
    );
  }

  const visible = filterList(items, filter, (item) => ({
    key: item.id,
    category: item.type,
    mode: item.mode,
    extra: BUILDER_TYPE_LABELS[item.type],
  }));

  return (
    <div className="space-y-4">
      <SectionIntro
        title="Gespeicherte Builder-Tabs"
        text="Festgelegte Licks, Solos und Akkordgriffe mit konkreten Tönen. Anleitungen, Schritte und Regeln für Übungsaufgaben pflegst du unter Übungen."
      />
      {schemaNotice}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {visible.length} von {items.length} Builder-Tabs
        </p>
        <div className="flex flex-wrap gap-2">
          <Button className="h-11" variant="secondary" onClick={() => setScanning(true)}>
            Screenshot scannen
          </Button>
          {BUILDER_TEMPLATE_TYPES.map((type) => (
            <Button key={type} className="h-11" onClick={() => open(emptyBuilderForm(items, type))}>
              <Plus /> {BUILDER_TYPE_LABELS[type]} anlegen
            </Button>
          ))}
        </div>
      </div>
      <FilterBar
        filter={filter}
        onChange={setFilter}
        categories={BUILDER_TEMPLATE_TYPES.map((value) => ({
          value,
          label: BUILDER_TYPE_LABELS[value],
        }))}
      />
      {blocked && <Notice tone="error" title={blocked.title} messages={blocked.messages} />}
      {action.error && <Notice tone="error" title={action.error} />}
      {visible.length === 0 ? (
        <StateMessage
          title={items.length === 0 ? "Noch keine Builder-Vorlagen" : "Keine Treffer"}
          text={
            items.length === 0
              ? "Lege das erste Lick, Solo oder den ersten Akkord an."
              : "Passe Suche oder Filter an."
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
                  <p className="text-sm text-muted-foreground">
                    {BUILDER_TYPE_LABELS[item.type]} · Reihenfolge {item.sortOrder}
                  </p>
                  {item.description && (
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                  )}
                  <BuilderTabPreview item={item} />
                  <FieldErrors errors={item.issues} />
                </div>
              </div>
              <RowActions
                title={item.title}
                status={item.status}
                busy={action.busy}
                disabled={!writable}
                onEdit={() => open(builderForm(item))}
                onDuplicate={() => open(duplicateBuilder(item, items))}
                onStatus={(status) => changeStatus(item, status)}
                onDelete={() => setDeleting(item)}
              />
            </li>
          ))}
        </ul>
      )}
      <DeleteDialog
        title={deleting?.title ?? null}
        note="Gelöschte Vorlagen lassen sich nicht wiederherstellen."
        archived={deleting?.status === "archived"}
        onClose={() => setDeleting(null)}
        onArchive={() => deleting && changeStatus(deleting, "archived")}
        onDelete={() => {
          if (deleting) void action.run(() => deleteBuilder(deleting.id), "Gelöscht.");
        }}
      />
    </div>
  );
}

function BuilderTabPreview({ item }: { item: BuilderItem }) {
  const { maxFret, naming } = useGuitar();
  let piece = null;
  try {
    if (item.lick) {
      piece = realizeLick(item.lick, originalKeyOf(item.lick), {
        maxFret,
        position: item.lick.position ?? 5,
      });
    } else if (item.chord) {
      piece = realizeChordContent(item.chord, originalKeyOf(item.chord), {
        maxFret,
        position: item.chord.position ?? 0,
      });
    }
  } catch {
    piece = null;
  }
  if (!piece) return null;
  return (
    <div className="max-w-full overflow-hidden pt-1" data-testid="builder-tab-preview">
      <TabView piece={piece} naming={naming} compact />
    </div>
  );
}

function BuilderEditor({
  initial,
  items,
  action,
  disabled,
  scanNotice,
  onClose,
}: {
  initial: BuilderForm;
  items: BuilderItem[];
  action: ReturnType<typeof useAdminAction>;
  disabled: boolean;
  scanNotice?: ScanResult | null;
  onClose: () => void;
}) {
  const [form, setForm] = useState(initial);
  const [checkedAs, setCheckedAs] = useState<ContentStatus | null>(null);
  const { maxFret, naming, guitarType } = useGuitar();
  const set = (patch: Partial<BuilderForm>) => setForm((state) => ({ ...state, ...patch }));
  const errors: Errors = checkedAs ? validateBuilder({ ...form, status: checkedAs }, items) : {};

  const save = async (status: ContentStatus) => {
    setCheckedAs(status);
    if (hasErrors(validateBuilder({ ...form, status }, items))) return;
    if (await action.run(() => saveBuilder(form, status), SAVED_MESSAGES[status])) onClose();
  };

  return (
    <EditorLayout
      form={
        <Panel title={form.originalId ? "Vorlage bearbeiten" : "Neue Vorlage"}>
          <div className="space-y-4">
            {scanNotice && (
              <Notice
                title={`Scan prüfen: ${scanNotice.message}`}
                messages={[
                  `Sicherheit ${Math.round(scanNotice.confidence * 100)} %. Unsichere Stellen vor dem Speichern korrigieren.`,
                  ...scanNotice.uncertain.map((entry) => `${entry.field}: ${entry.reason}`),
                  ...scanNotice.warnings,
                ]}
              />
            )}
            <SelectField
              label="Typ"
              value={form.type}
              onChange={(type) => set({ type: type as BuilderTemplateType })}
              options={BUILDER_TEMPLATE_TYPES.map((value) => ({
                value,
                label: BUILDER_TYPE_LABELS[value],
              }))}
              errors={errors["type"]}
            />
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
            <div className="grid grid-cols-2 gap-3">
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
            </div>
            {form.type === "chord" ? (
              <ChordProperties content={form.chord} onChange={(chord) => set({ chord })} />
            ) : (
              <MelodyProperties content={form.lick} onChange={(lick) => set({ lick })} />
            )}
            <EditorActions
              status={form.status}
              errors={errors}
              saveError={action.error}
              busy={action.busy}
              disabled={disabled}
              onSave={(status) => void save(status)}
              onCancel={onClose}
            />
          </div>
        </Panel>
      }
      preview={
        <Panel
          title="Vorschau"
          hint="Dieselbe Komposition wie auf der Kompositionsseite: Ausgangston, Technik, Zielton. Vibrato gilt für den letzten Ton."
        >
          {form.type === "chord" ? (
            <ChordBuilder
              content={form.chord}
              naming={naming}
              maxFret={maxFret}
              onChange={(chord) => set({ chord })}
            />
          ) : (
            <MelodyBuilder
              title={form.title || "Vorschau"}
              content={form.lick}
              naming={naming}
              maxFret={maxFret}
              guitarType={guitarType}
              allowExport
              stickyPlayer={false}
              onChange={(lick) => set({ lick })}
            />
          )}
        </Panel>
      }
    />
  );
}
