import { useEffect, useState } from "react";
import { Notice, SelectField, TextField } from "@/components/admin/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Panel } from "@/components/music/controls";
import { supabase } from "@/integrations/supabase/client";
import { LICENSE_HINT, scanLocally, type ImagePixels, type ScanResult } from "@/lib/scan";
import { readUpload } from "@/lib/scan/load-image";
import type { BuilderTemplateType } from "@/music/core/content";

const KIND_OPTIONS = [
  { value: "auto", label: "Automatisch" },
  { value: "lick", label: "Lick" },
  { value: "solo", label: "Solo" },
  { value: "chord", label: "Akkorddiagramm" },
];

export function TabScanner({
  onCancel,
  onAccept,
}: {
  onCancel: () => void;
  onAccept: (result: ScanResult) => void;
}) {
  const [kind, setKind] = useState("auto");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [svg, setSvg] = useState<string | undefined>();
  const [pixels, setPixels] = useState<ImagePixels | undefined>(undefined);
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [aiReason, setAiReason] = useState("KI-Status wird geprüft …");

  useEffect(() => {
    let cancelled = false;
    void import("@/lib/scan/ai.functions")
      .then(({ getAiScanStatus }) => getAiScanStatus())
      .then((status) => {
        if (cancelled) return;
        setAiAvailable(status.available);
        setAiReason(status.reason);
      })
      .catch(() => {
        if (cancelled) return;
        setAiAvailable(false);
        setAiReason("Kein API-Schlüssel gesetzt. Es läuft nur die lokale Heuristik.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setResult(null);
    setFileName(file.name);
    try {
      const upload = await readUpload(file);
      setSvg(upload.svg);
      setPixels(upload.pixels);
      setImageDataUrl(upload.imageDataUrl);
      setPreview(upload.imageDataUrl ?? null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Die Datei konnte nicht gelesen werden.");
    }
  };

  const runLocal = () => {
    setBusy(true);
    setError(null);
    try {
      const next = scanLocally({
        text,
        preferredKind: kind as BuilderTemplateType | "auto",
        ...(svg ? { svg } : {}),
        ...(pixels ? { pixels } : {}),
        ...(imageDataUrl ? { imageDataUrl } : {}),
      });
      setResult(next);
    } finally {
      setBusy(false);
    }
  };

  const runAi = async () => {
    setBusy(true);
    setError(null);
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) throw new Error("Für die KI-Erkennung bitte erneut anmelden.");
      const { scanWithAi } = await import("@/lib/scan/ai.functions");
      const payload: { accessToken: string; imageDataUrl?: string; text?: string } = {
        accessToken: token,
      };
      if (imageDataUrl) payload.imageDataUrl = imageDataUrl;
      if (text.trim()) payload.text = text.trim();
      const next = await scanWithAi({ data: payload });
      setResult(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Die KI-Erkennung ist fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title="Screenshot scannen"
      hint="Lick, Solo oder Akkorddiagramm erkennen und im Builder prüfen."
    >
      <div className="space-y-4">
        <Notice title={LICENSE_HINT} />
        <p className="text-sm text-muted-foreground">
          Ohne API-Schlüssel arbeitet nur die lokale Heuristik und OCR. Es wird nichts als erkannt
          ausgegeben, was nicht gelesen wurde. Unsichere Felder bleiben markiert.
        </p>
        <SelectField label="Vorlage" value={kind} onChange={setKind} options={KIND_OPTIONS} />
        <label className="block text-sm">
          Screenshot
          <Input
            className="mt-1 h-11"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={(event) => void onFile(event.target.files?.[0])}
          />
        </label>
        {fileName && <p className="text-sm text-muted-foreground">Datei: {fileName}</p>}
        {preview && (
          <img
            src={preview}
            alt="Hochgeladener Screenshot"
            className="max-h-56 rounded-md border border-border"
          />
        )}
        <TextField
          label="Tab- oder Akkordtext"
          hint="Hilfreich, wenn die Ziffern im Bild unscharf sind. Beispiel: sechs Tab-Zeilen oder x32010."
          multiline
          value={text}
          onChange={setText}
        />
        <p className="text-sm text-muted-foreground">{aiReason}</p>
        {error && <Notice tone="error" title={error} />}
        <div className="flex flex-wrap gap-2">
          <Button className="h-11" disabled={busy} onClick={runLocal}>
            Lokal erkennen
          </Button>
          <Button
            className="h-11"
            variant="secondary"
            disabled={busy || !aiAvailable}
            onClick={() => void runAi()}
          >
            KI-Erkennung
          </Button>
          <Button className="h-11" variant="secondary" onClick={onCancel}>
            Abbrechen
          </Button>
        </div>
        {result && <ScanReport result={result} onAccept={onAccept} />}
      </div>
    </Panel>
  );
}

function ScanReport({
  result,
  onAccept,
}: {
  result: ScanResult;
  onAccept: (result: ScanResult) => void;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-card/70 p-3">
      <p className="font-medium">{result.message}</p>
      <p className="text-sm text-muted-foreground">
        Quelle: {sourceLabel(result.source)} · Sicherheit {Math.round(result.confidence * 100)} %
        {result.recognized ? "" : " · nichts übernommen"}
      </p>
      {result.notes.length > 0 && (
        <p className="font-mono text-sm">
          {result.notes
            .map((note) => `${note.fret}${note.articulation ? note.articulation[0] : ""}`)
            .join(" ")}
        </p>
      )}
      {result.chordFrets && (
        <p className="font-mono text-sm">
          {result.chordFrets.map((fret) => (fret === null ? "x" : String(fret))).join(" ")}
        </p>
      )}
      {result.uncertain.length > 0 && (
        <Notice
          title="Unsichere Angaben"
          messages={result.uncertain.map((entry) => `${entry.field}: ${entry.reason}`)}
        />
      )}
      {result.warnings.length > 0 && <Notice title="Hinweise" messages={result.warnings} />}
      {result.recognized ? (
        <Button className="h-11" onClick={() => onAccept(result)}>
          Im Builder prüfen
        </Button>
      ) : (
        <p className="text-sm">
          Es wurde nichts als erkannt übernommen. Bitte Text ergänzen oder den Builder leer öffnen.
        </p>
      )}
    </div>
  );
}

function sourceLabel(source: ScanResult["source"]): string {
  if (source === "local-text") return "lokaler Text";
  if (source === "local-image") return "lokale Bildheuristik";
  if (source === "local-svg") return "lokales SVG";
  if (source === "ai") return "KI";
  return "keine Erkennung";
}
