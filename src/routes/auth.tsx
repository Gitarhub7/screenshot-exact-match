import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { APP_NAME } from "@/config/app";
import { supabase } from "@/integrations/supabase/client";
import {
  afterAuthPath,
  loginLeadForPath,
  peekReturnTo,
  sanitizeNextPath,
  signupLeadForPath,
  takeReturnTo,
} from "@/lib/session";
import { usePageContent } from "@/hooks/use-page-content";
import { fieldText } from "@/lib/page-content";
import { pageContentQuery } from "@/lib/page-content-store";

type AuthMode = "login" | "signup" | "forgot";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { mode?: AuthMode; next?: string } => {
    const mode = search["mode"];
    const next = sanitizeNextPath(search["next"]);
    return {
      ...(mode === "signup" || mode === "forgot" ? { mode } : {}),
      ...(next ? { next } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: `Anmelden – ${APP_NAME}` },
      {
        name: "description",
        content: "Melde dich an oder erstelle dein Konto, um in jeder Tonart frei zu spielen.",
      },
      { property: "og:title", content: `Anmelden – ${APP_NAME}` },
      {
        property: "og:description",
        content: "Melde dich an oder erstelle dein Konto, um in jeder Tonart frei zu spielen.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pageContentQuery("auth")),
  component: AuthPage,
});

const COPY: Record<AuthMode, { title: string; lead: string; action: string }> = {
  login: {
    title: "Willkommen zurück",
    lead: "Weiter geht es mit deinen Akkordfolgen.",
    action: "Anmelden",
  },
  signup: {
    title: "Konto erstellen",
    lead: "Speichere deinen Fortschritt und öffne alle Übungen.",
    action: "Konto erstellen",
  },
  forgot: {
    title: "Passwort zurücksetzen",
    lead: "Wir schicken dir einen Link per E-Mail.",
    action: "Link senden",
  },
};

function translate(message: string): string {
  if (/invalid login credentials/i.test(message)) return "E-Mail oder Passwort stimmt nicht.";
  if (/email not confirmed/i.test(message))
    return "Bitte bestätige zuerst deine E-Mail-Adresse über den Link in deinem Postfach.";
  if (/already registered|already been registered/i.test(message))
    return "Zu dieser E-Mail gibt es schon ein Konto. Melde dich an.";
  if (/password/i.test(message) && /6|short|weak/i.test(message))
    return "Das Passwort ist zu kurz oder zu schwach.";
  if (/rate limit|too many/i.test(message))
    return "Zu viele Versuche. Bitte warte kurz und probiere es erneut.";
  if (/fetch|network/i.test(message))
    return "Keine Verbindung zum Server. Prüfe deine Internetverbindung.";
  return message;
}

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const page = usePageContent("auth");
  const mode: AuthMode = search.mode ?? "login";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const destination = search.next ?? peekReturnTo();

  const goAfterAuth = () => {
    const back = afterAuthPath(takeReturnTo() ?? sanitizeNextPath(search.next) ?? destination);
    window.location.assign(back);
  };

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) goAfterAuth();
    });
  }, [navigate]);

  useEffect(() => {
    setError(null);
    setNotice(null);
  }, [mode]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "login") {
        const { error: failure } = await supabase.auth.signInWithPassword({ email, password });
        if (failure) throw failure;
        goAfterAuth();
      } else if (mode === "signup") {
        const { data, error: failure } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: name.trim() } },
        });
        if (failure) throw failure;
        if (data.session) goAfterAuth();
        else
          setNotice(
            "Fast geschafft: Wir haben dir eine E-Mail geschickt. Bestätige den Link darin, dann kannst du dich anmelden.",
          );
      } else {
        const { error: failure } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (failure) throw failure;
        setNotice("Wenn es ein Konto zu dieser E-Mail gibt, ist der Link unterwegs.");
      }
    } catch (cause) {
      setError(translate(cause instanceof Error ? cause.message : "Das hat nicht geklappt."));
    } finally {
      setBusy(false);
    }
  }

  const copy = COPY[mode];
  const editedTitle =
    mode === "signup"
      ? fieldText(page, "signupTitle", copy.title)
      : mode === "login"
        ? fieldText(page, "title", copy.title)
        : copy.title;
  const lead =
    mode === "login"
      ? destination
        ? loginLeadForPath(destination)
        : fieldText(page, "lead", copy.lead)
      : mode === "signup"
        ? destination
          ? signupLeadForPath(destination)
          : fieldText(page, "signupLead", copy.lead)
        : copy.lead;
  const modeSearch = (nextMode?: AuthMode) => ({
    ...(nextMode ? { mode: nextMode } : {}),
    ...(search.next ? { next: search.next } : {}),
  });

  return (
    <div className="flex min-h-screen flex-col items-center justify-center overflow-x-hidden px-5 py-10">
      <Link to="/" aria-label="Zur Startseite">
        <Logo className="text-2xl" />
      </Link>
      <p className="mt-3">
        <Link to="/" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          Zur Startseite
        </Link>
      </p>
      <main className="mt-8 w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-soft">
        <h1 className="text-2xl font-semibold">{editedTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{lead}</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <Label htmlFor="name">Wie sollen wir dich nennen? (optional)</Label>
              <Input
                id="name"
                className="h-11"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="given-name"
                maxLength={60}
              />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="email">E-Mail</Label>
            <Input
              id="email"
              className="h-11"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <Label htmlFor="password">Passwort</Label>
              <Input
                id="password"
                className="h-11"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
              {mode === "signup" && (
                <p className="text-xs text-muted-foreground">Mindestens 8 Zeichen.</p>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="rounded-lg border border-destructive/50 px-3 py-2 text-sm">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="rounded-lg border border-primary/50 px-3 py-2 text-sm">
              {notice}
            </p>
          )}
          <Button type="submit" className="h-12 w-full text-base" disabled={busy}>
            {busy ? "Einen Moment …" : copy.action}
          </Button>
        </form>
        <div className="mt-5 space-y-2 text-sm text-muted-foreground">
          {mode === "login" && (
            <>
              <p>
                Neu hier?{" "}
                <Link
                  to="/auth"
                  search={modeSearch("signup")}
                  className="font-semibold text-primary"
                >
                  Konto erstellen
                </Link>
              </p>
              <p>
                <Link
                  to="/auth"
                  search={modeSearch("forgot")}
                  className="underline underline-offset-4"
                >
                  Passwort vergessen?
                </Link>
              </p>
            </>
          )}
          {mode !== "login" && (
            <p>
              Schon ein Konto?{" "}
              <Link to="/auth" search={modeSearch()} className="font-semibold text-primary">
                Anmelden
              </Link>
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
