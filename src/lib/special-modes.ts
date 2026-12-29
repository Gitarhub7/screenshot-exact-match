const STORAGE_KEY = "gitarhub.showSpecialModes";

export function readShowSpecialModes(
  profile?: { show_special_modes?: boolean | null } | null,
): boolean {
  if (typeof profile?.show_special_modes === "boolean") return profile.show_special_modes;
  if (typeof localStorage === "undefined") return false;
  return localStorage.getItem(STORAGE_KEY) === "1";
}

export function writeShowSpecialModes(value: boolean): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
}
