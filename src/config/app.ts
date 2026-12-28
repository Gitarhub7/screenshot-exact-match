/**
 * Central app naming and shared labels. Change APP_NAME here to rename the app everywhere.
 */
import { brand } from "@/design/tokens";

export const APP_NAME = brand.name;
export const APP_TAGLINE =
  "Spiele frei in jeder Tonart – und mache aus Standard-Akkordfolgen deine eigenen Songs.";
export const APP_DESCRIPTION =
  "Akkordfolgen in jeder Tonart, drei Varianten, Griffbrett mit Intervallen und ein Begleit-Loop zum Üben – für fortgeschrittene Gitarristinnen und Gitarristen.";

export const NAV_ITEMS = [
  { to: "/dashboard", label: "Heute" },
  { to: "/akkordfolgen", label: "Akkordfolgen" },
  { to: "/bibliothek", label: "Bibliothek" },
  { to: "/griffbrett", label: "Griffbrett" },
  { to: "/repertoire", label: "Repertoire" },
  { to: "/profil", label: "Profil" },
] as const;

export const STATE_LABELS = {
  success: "Erfolg",
  warning: "Hinweis",
  error: "Fehler",
  empty: "Noch nichts vorhanden",
} as const;
