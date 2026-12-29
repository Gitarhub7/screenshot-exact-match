/**
 * Central app naming and shared labels. Change APP_NAME here to rename the app everywhere.
 */
import { brand } from "@/design/tokens";

export const APP_NAME = brand.name;
export const APP_WORDMARK = brand.wordmark;
export const APP_SLOGAN = brand.slogan;
export const APP_LEAD = brand.lead;
export const APP_TAGLINE = brand.slogan;
export const APP_DESCRIPTION = brand.lead;

export const NAV_ITEMS = [
  { to: "/dashboard", label: "Heute" },
  { to: "/akkordfolgen", label: "Akkordfolgen" },
  { to: "/griffbrett", label: "Griffbrett" },
  { to: "/profil", label: "Profil" },
] as const;

/** Shown only to signed-in admins. */
export const ADMIN_NAV_ITEM = { to: "/admin", label: "Admin" } as const;

export const STATE_LABELS = {
  success: "Erfolg",
  warning: "Hinweis",
  error: "Fehler",
  empty: "Noch nichts vorhanden",
} as const;
