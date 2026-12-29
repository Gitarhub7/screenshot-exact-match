const RETURN_KEY = "gitarhub.returnTo";

export function rememberReturnTo(path: string): void {
  if (typeof sessionStorage === "undefined") return;
  if (!path.startsWith("/") || path.startsWith("//")) return;
  sessionStorage.setItem(RETURN_KEY, path);
}

export function takeReturnTo(): string | null {
  if (typeof sessionStorage === "undefined") return null;
  const value = sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

export function currentPathWithSearch(): string {
  if (typeof window === "undefined") return "/";
  return `${window.location.pathname}${window.location.search}`;
}
