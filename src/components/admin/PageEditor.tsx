import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CompactSelect } from "@/components/music/controls";
import { ContentWidget } from "@/components/content/ContentWidgets";
import { RichBlocks } from "@/components/content/RichText";
import { templatesQuery } from "@/lib/data";
import {
  EMOJI_CHOICES,
  MUSIC_SYMBOLS,
  PAGE_IDS,
  PAGE_LABELS,
  STRUCTURED_PAGES,
  cloneSection,
  newId,
  plain,
  spanText,
  type ContentBlock,
  type FontId,
  type PageDocument,
  type PageId,
  type PageSection,
  type RichSpan,
  type SizeId,
} from "@/lib/page-content";
import {
  emergencyPageDocument,
  pageContentQuery,
  savePageDocument,
} from "@/lib/page-content-store";
import {
  lickTemplates,
  progressionTemplates,
  soloTemplates,
  chordTemplates,
} from "@/lib/templates";

export function PageEditor() {
  const [page, setPage] = useState<PageId>("start");
  const query = useQuery(pageContentQuery(page));
  const [draft, setDraft] = useState<PageDocument | null>(null);
  const [clipboard, setClipboard] = useState<PageSection | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const client = useQueryClient();
  const doc = draft ?? query.data ?? emergencyPageDocument(page);
  const structured = STRUCTURED_PAGES.includes(page);

  const changePage = (next: PageId) => {
    setPage(next);
    setDraft(null);
    setStatus(null);
  };

  const update = (next: PageDocument) => setDraft(next);

  const save = async () => {
    setStatus(null);
    try {
      await savePageDocument(doc);
      await client.invalidateQueries({ queryKey: ["page-content"] });
      setDraft(null);
      setStatus("In der Datenbank gespeichert.");
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Speichern in der Datenbank fehlgeschlagen.",
      );
    }
  };

  return (
    <div className="space-y-4" data-testid="page-editor">
      <div className="flex flex-wrap items-end gap-3">
        <CompactSelect
          label="Seite"
          value={page}
          onChange={changePage}
          options={PAGE_IDS.map((id) => ({ value: id, label: PAGE_LABELS[id] }))}
        />
        <Button className="h-10" onClick={() => void save()}>
          Texte speichern
        </Button>
        {status && <p className="text-sm text-muted-foreground">{status}</p>}
      </div>

      {structured ? (
        <StructuredEditor
          doc={doc}
          clipboard={clipboard}
          onClipboard={setClipboard}
          onChange={update}
        />
      ) : (
        <FieldsEditor doc={doc} onChange={update} />
      )}
    </div>
  );
}

function FieldsEditor({
  doc,
  onChange,
}: {
  doc: PageDocument;
  onChange: (doc: PageDocument) => void;
}) {
  return (
    <div className="space-y-4">
      {Object.entries(doc.fields).map(([key, spans]) => (
        <RichField
          key={key}
          label={key}
          spans={spans}
          onChange={(next) => onChange({ ...doc, fields: { ...doc.fields, [key]: next } })}
        />
      ))}
    </div>
  );
}

function StructuredEditor({
  doc,
  clipboard,
  onClipboard,
  onChange,
}: {
  doc: PageDocument;
  clipboard: PageSection | null;
  onClipboard: (section: PageSection | null) => void;
  onChange: (doc: PageDocument) => void;
}) {
  const [openId, setOpenId] = useState(doc.sections[0]?.id ?? "");
  const templates = useQuery(templatesQuery);
  const dbOptions = useMemo(() => {
    const rows = templates.data ?? [];
    return [
      ...progressionTemplates(rows).map((entry) => ({
        value: entry.template.id,
        label: `Folge · ${entry.template.title}`,
      })),
      ...lickTemplates(rows).map((entry) => ({
        value: entry.template.id,
        label: `Lick · ${entry.template.title}`,
      })),
      ...soloTemplates(rows).map((entry) => ({
        value: entry.template.id,
        label: `Solo · ${entry.template.title}`,
      })),
      ...chordTemplates(rows).map((entry) => ({
        value: entry.template.id,
        label: `Akkord · ${entry.template.title}`,
      })),
    ];
  }, [templates.data]);

  const setSections = (sections: PageSection[]) => onChange({ ...doc, sections });

  return (
    <div className="space-y-4">
      <FieldsEditor doc={doc} onChange={onChange} />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className="h-10"
          onClick={() =>
            setSections([
              ...doc.sections,
              {
                id: newId("s"),
                title: "Neuer Abschnitt",
                blocks: [{ id: newId("p"), type: "paragraph", spans: plain("Neuer Text") }],
              },
            ])
          }
        >
          Abschnitt hinzufügen
        </Button>
        <Button
          variant="outline"
          className="h-10"
          disabled={!clipboard}
          onClick={() => clipboard && setSections([...doc.sections, cloneSection(clipboard)])}
        >
          Abschnitt einfügen
        </Button>
      </div>
      <ol className="space-y-3">
        {doc.sections.map((section, index) => (
          <li key={section.id} className="rounded-xl border border-border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                aria-label={`Abschnitt ${index + 1}`}
                className="h-10 max-w-sm"
                value={section.title}
                onChange={(event) =>
                  setSections(
                    doc.sections.map((entry) =>
                      entry.id === section.id ? { ...entry, title: event.target.value } : entry,
                    ),
                  )
                }
              />
              <Button variant="ghost" className="h-9" onClick={() => setOpenId(section.id)}>
                Bearbeiten
              </Button>
              <Button variant="ghost" className="h-9" onClick={() => onClipboard(section)}>
                Kopieren
              </Button>
              <Button
                variant="ghost"
                className="h-9"
                onClick={() => setSections(doc.sections.filter((entry) => entry.id !== section.id))}
              >
                Entfernen
              </Button>
            </div>
            {openId === section.id && (
              <div className="mt-3 space-y-3">
                {section.blocks.map((block, blockIndex) => (
                  <BlockEditor
                    key={block.id}
                    block={block}
                    dbOptions={dbOptions}
                    onChange={(next) =>
                      setSections(
                        doc.sections.map((entry) =>
                          entry.id === section.id
                            ? {
                                ...entry,
                                blocks: entry.blocks.map((item, i) =>
                                  i === blockIndex ? next : item,
                                ),
                              }
                            : entry,
                        ),
                      )
                    }
                  />
                ))}
                <InsertBar
                  dbOptions={dbOptions}
                  onInsert={(block) =>
                    setSections(
                      doc.sections.map((entry) =>
                        entry.id === section.id
                          ? { ...entry, blocks: [...entry.blocks, block] }
                          : entry,
                      ),
                    )
                  }
                />
                <div className="rounded-lg border border-dashed border-border p-3">
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">Vorschau</p>
                  <RichBlocks
                    blocks={section.blocks}
                    renderWidget={(block) => <ContentWidget block={block} />}
                  />
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

function RichField({
  label,
  spans,
  onChange,
}: {
  label: string;
  spans: RichSpan[];
  onChange: (spans: RichSpan[]) => void;
}) {
  const [marks, setMarks] = useState<RichSpan>({ text: "" });
  const text = spanText(spans);
  return (
    <div className="space-y-2">
      <Label htmlFor={`field-${label}`}>{label}</Label>
      <FormatBar marks={marks} onMarks={setMarks} />
      <Textarea
        id={`field-${label}`}
        value={text}
        onChange={(event) => onChange([{ ...marks, text: event.target.value }])}
      />
    </div>
  );
}

function FormatBar({ marks, onMarks }: { marks: RichSpan; onMarks: (marks: RichSpan) => void }) {
  return (
    <div className="flex flex-wrap gap-1" role="toolbar" aria-label="Formatierung">
      <Button
        type="button"
        variant={marks.bold ? "default" : "outline"}
        className="h-8 px-2 text-xs"
        onClick={() => onMarks({ ...marks, bold: !marks.bold })}
      >
        Fett
      </Button>
      <Button
        type="button"
        variant={marks.underline ? "default" : "outline"}
        className="h-8 px-2 text-xs"
        onClick={() => onMarks({ ...marks, underline: !marks.underline })}
      >
        Unterstrichen
      </Button>
      <CompactSelect
        label="Schrift"
        value={marks.font ?? "sans"}
        onChange={(font) => onMarks({ ...marks, font: font as FontId })}
        options={[
          { value: "sans", label: "Sans" },
          { value: "display", label: "Display" },
          { value: "mono", label: "Mono" },
        ]}
      />
      <CompactSelect
        label="Größe"
        value={marks.size ?? "md"}
        onChange={(size) => onMarks({ ...marks, size: size as SizeId })}
        options={[
          { value: "sm", label: "Klein" },
          { value: "md", label: "Normal" },
          { value: "lg", label: "Groß" },
          { value: "xl", label: "Sehr groß" },
        ]}
      />
    </div>
  );
}

function BlockEditor({
  block,
  dbOptions,
  onChange,
}: {
  block: ContentBlock;
  dbOptions: { value: string; label: string }[];
  onChange: (block: ContentBlock) => void;
}) {
  if (block.type === "heading" || block.type === "paragraph" || block.type === "callout") {
    return (
      <div className="space-y-2 rounded-lg border border-border p-2">
        {block.type === "heading" && (
          <CompactSelect
            label="Überschrift"
            value={block.level}
            onChange={(level) => onChange({ ...block, level })}
            options={[
              { value: 1, label: "H1" },
              { value: 2, label: "H2" },
              { value: 3, label: "H3" },
            ]}
          />
        )}
        {block.type === "callout" && (
          <Input
            aria-label="Erklärbox Titel"
            value={block.title ?? ""}
            onChange={(event) => onChange({ ...block, title: event.target.value })}
          />
        )}
        <RichField
          label={block.type}
          spans={block.spans}
          onChange={(spans) => onChange({ ...block, spans })}
        />
      </div>
    );
  }
  if (block.type === "list") {
    return (
      <Textarea
        aria-label="Liste"
        value={block.items.map((item) => spanText(item)).join("\n")}
        onChange={(event) =>
          onChange({
            ...block,
            items: event.target.value.split("\n").map((line) => plain(line)),
          })
        }
      />
    );
  }
  if (block.type === "music" || block.type === "emoji") {
    return <p className="text-2xl">{block.type === "music" ? block.symbol : block.value}</p>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      <CompactSelect
        label="Quelle"
        value={block.source}
        onChange={(source) => onChange({ ...block, source })}
        options={[
          { value: "engine", label: "Engine" },
          { value: "db", label: "Datenbank" },
        ]}
      />
      {block.source === "db" && (
        <CompactSelect
          label="Vorlage"
          value={block.templateId ?? dbOptions[0]?.value ?? ""}
          onChange={(templateId) => onChange({ ...block, templateId })}
          options={dbOptions}
        />
      )}
    </div>
  );
}

function InsertBar({
  dbOptions,
  onInsert,
}: {
  dbOptions: { value: string; label: string }[];
  onInsert: (block: ContentBlock) => void;
}) {
  const [kind, setKind] = useState("paragraph");
  return (
    <div className="flex flex-wrap items-end gap-2">
      <CompactSelect
        label="Einfügen"
        value={kind}
        onChange={setKind}
        options={[
          { value: "paragraph", label: "Absatz" },
          { value: "heading", label: "Überschrift" },
          { value: "list", label: "Liste" },
          { value: "callout", label: "Erklärbox" },
          { value: "music", label: "Musikzeichen" },
          { value: "emoji", label: "Emoji" },
          { value: "chord", label: "Akkorddiagramm" },
          { value: "fretboard", label: "Griffbrett" },
          { value: "tab", label: "Tab" },
        ]}
      />
      <Button
        type="button"
        variant="secondary"
        className="h-10"
        onClick={() => {
          if (kind === "heading")
            onInsert({ id: newId("h"), type: "heading", level: 2, spans: plain("Überschrift") });
          else if (kind === "list")
            onInsert({ id: newId("l"), type: "list", ordered: false, items: [plain("Punkt")] });
          else if (kind === "callout")
            onInsert({
              id: newId("c"),
              type: "callout",
              title: "Hinweis",
              spans: plain("Erklärung"),
            });
          else if (kind === "music")
            onInsert({ id: newId("m"), type: "music", symbol: MUSIC_SYMBOLS[0] });
          else if (kind === "emoji")
            onInsert({ id: newId("e"), type: "emoji", value: EMOJI_CHOICES[0] });
          else if (kind === "chord")
            onInsert({ id: newId("ch"), type: "chord", source: "engine", chord: "Am" });
          else if (kind === "fretboard")
            onInsert({ id: newId("f"), type: "fretboard", source: "engine" });
          else if (kind === "tab") {
            const templateId = dbOptions[0]?.value;
            onInsert({
              id: newId("t"),
              type: "tab",
              source: templateId ? "db" : "engine",
              kind: "progression",
              ...(templateId ? { templateId } : {}),
            });
          } else onInsert({ id: newId("p"), type: "paragraph", spans: plain("Neuer Absatz") });
        }}
      >
        Block einfügen
      </Button>
    </div>
  );
}
