const RETURN_KEY = "gitarhub.returnTo";

export function isSafeInternalPath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/auth");
}

export function sanitizeNextPath(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return isSafeInternalPath(value) ? value : undefined;
}

export function rememberReturnTo(path: string): void {
  if (typeof sessionStorage === "undefined") return;
  if (!isSafeInternalPath(path)) return;
  sessionStorage.setItem(RETURN_KEY, path);
}

export function peekReturnTo(): string | null {
  if (typeof sessionStorage === "undefined") return null;
  const value = sessionStorage.getItem(RETURN_KEY);
  if (!value || !isSafeInternalPath(value)) return null;
  return value;
}

export function takeReturnTo(): string | null {
  const value = peekReturnTo();
  if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(RETURN_KEY);
  return value;
}

/** After login the dashboard is the home. Admin stays reachable from its own next path. */
export function afterAuthPath(next?: string | null): string {
  const path = sanitizeNextPath(next ?? undefined);
  if (path?.startsWith("/admin")) return path;
  return "/dashboard";
}

export function currentPathWithSearch(): string {
  if (typeof window === "undefined") return "/";
  return `${window.location.pathname}${window.location.search}`;
}

function isFretboardPractice(path: string | null | undefined): boolean {
  const [pathname = "", query = ""] = (path ?? "").split("?");
  if (pathname.startsWith("/griffbrett")) return true;
  const section = new URLSearchParams(query).get("bereich");
  return pathname === "/" && (section === "skala" || section === "akkorde");
}

export function loginLeadForPath(path: string | null | undefined): string {
  const pathname = (path ?? "").split("?")[0] ?? "";
  if (isFretboardPractice(path)) return "Melde dich an, um die Griffbrettübungen zu öffnen.";
  if (pathname.startsWith("/admin")) return "Melde dich an, um den Adminbereich zu öffnen.";
  if (pathname.startsWith("/profil") || pathname.startsWith("/dashboard")) {
    return "Melde dich an, um das Dashboard zu öffnen.";
  }
  if (pathname.startsWith("/onboarding")) return "Melde dich an, um das Dashboard zu öffnen.";
  return "Melde dich an, um weiter zu üben.";
}

export function signupLeadForPath(path: string | null | undefined): string {
  const pathname = (path ?? "").split("?")[0] ?? "";
  if (isFretboardPractice(path)) return "Erstelle ein Konto, um die Griffbrettübungen zu öffnen.";
  if (pathname.startsWith("/profil") || pathname.startsWith("/dashboard")) {
    return "Erstelle ein Konto, um das Dashboard zu öffnen.";
  }
  if (pathname === "/")
    return "Erstelle ein Konto, um deinen Fortschritt zu speichern und alle Übungen zu öffnen.";
  return "In einer Minute bei deiner ersten Akkordfolge.";
}
