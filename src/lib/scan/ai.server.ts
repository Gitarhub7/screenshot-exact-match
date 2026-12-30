/** Server-only AI scan through the Lovable gateway. The API key never reaches the browser. */
import { createClient } from "@supabase/supabase-js";
import { extractJsonObject, parseAiScanPayload } from "./ai-parse";
import type { ScanResult } from "./types";
import { emptyScan } from "./types";

const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MAX_IMAGE_CHARS = 2_500_000;

export interface AiScanStatus {
  available: boolean;
  reason: string;
}

export function aiScanStatus(): AiScanStatus {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) {
    return {
      available: false,
      reason: "Kein API-Schlüssel gesetzt. Es läuft nur die lokale Heuristik.",
    };
  }
  return { available: true, reason: "KI-Erkennung ist eingerichtet." };
}

async function requireAdmin(accessToken: string): Promise<void> {
  const url = process.env["SUPABASE_URL"];
  const publishable = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !publishable)
    throw new Error("Die Anmeldung kann serverseitig nicht geprüft werden.");
  const supabase = createClient(url, publishable, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const user = await supabase.auth.getUser(accessToken);
  if (user.error || !user.data.user) throw new Error("Nicht angemeldet.");
  const profile = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.data.user.id)
    .maybeSingle();
  if (profile.error || profile.data?.is_admin !== true) {
    throw new Error("Nur Admins dürfen die KI-Erkennung starten.");
  }
}

const SYSTEM_PROMPT = `You read guitar tablature or chord diagrams from screenshots.
Return ONLY JSON with this shape:
{
  "kind": "lick" | "solo" | "chord",
  "confidence": 0-1,
  "uncertain": [{"field":"meter","reason":"..."}],
  "meter": "4/4" | "3/4" | "6/8",
  "bars": 1,
  "key": "Am",
  "notes": [{"string":5,"fret":5,"duration":0.5,"articulation":"bend","bendSemitones":2}],
  "chordFrets": [null,3,2,0,1,0],
  "chordName": "C"
}
string 0 is low E, string 5 is high e.
If you cannot read a value, omit it and add an uncertain entry.
Never invent notes, frets or techniques that are not visible.`;

export async function runAiScan(input: {
  accessToken: string;
  imageDataUrl?: string;
  text?: string;
}): Promise<ScanResult> {
  await requireAdmin(input.accessToken);
  const status = aiScanStatus();
  if (!status.available) {
    return emptyScan(status.reason, { source: "none" });
  }
  const image = input.imageDataUrl?.trim() ?? "";
  if (image && image.length > MAX_IMAGE_CHARS) {
    return emptyScan("Das Bild ist zu groß für die KI-Erkennung.", { source: "ai" });
  }
  if (!image && !input.text?.trim()) {
    return emptyScan("Für die KI-Erkennung fehlt ein Bild oder Text.", { source: "ai" });
  }

  const content: Array<Record<string, unknown>> = [
    {
      type: "text",
      text: input.text?.trim()
        ? `Read this guitar tab or chord text and the optional image.\n${input.text.trim()}`
        : "Read this guitar tablature or chord diagram screenshot.",
    },
  ];
  if (image.startsWith("data:image/")) {
    content.push({ type: "image_url", image_url: { url: image } });
  }

  const response = await fetch(GATEWAY, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content },
      ],
    }),
  });
  if (!response.ok) {
    return emptyScan(`Die KI-Erkennung ist fehlgeschlagen (${response.status}).`, { source: "ai" });
  }
  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = payload.choices?.[0]?.message?.content ?? "";
  return parseAiScanPayload(extractJsonObject(text));
}
