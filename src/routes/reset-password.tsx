import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { APP_NAME } from "@/config/app";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: `Neues Passwort – ${APP_NAME}` },
      { name: "description", content: "Lege ein neues Passwort für dein Konto fest." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: `Neues Passwort – ${APP_NAME}` },
      { property: "og:description", content: "Lege ein neues Passwort für dein Konto fest." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"checking" | "ok" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery") || window.location.search.includes("code=");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (session && fromLink)) setReady("ok");
    });
    void supabase.auth.getSession().then(({ data: current }) => {
      if (current.session && fromLink) setReady("ok");
      else if (!fromLink) setReady("invalid");
    });
    const timer = window.setTimeout(() => setReady((state) => (state === "checking" ? "invalid" : state)), 6000);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { error: failure } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (failure) {
      setError("Das Passwort konnte nicht gespeichert werden. Fordere bitte einen neuen Link an.");
      return;
    }
    await navigate({ to: "/dashboard", replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-10">
      <Link to="/" aria-label="Zur Startseite">
        <Logo className="text-2xl" />
      </Link>
      <p className="mt-3">
        <Link to="/" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          Zurück zum Üben
        </Link>
      </p>
      <main className="mt-8 w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-soft">
        <h1 className="text-2xl font-semibold">Neues Passwort festlegen</h1>
        {ready === "checking" && <p className="mt-4 text-sm text-muted-foreground">Link wird geprüft …</p>}
        {ready === "invalid" && (
          <div className="mt-4 space-y-4 text-sm">
            <p role="alert">Dieser Link ist ungültig oder abgelaufen.</p>
            <Button asChild className="h-11 w-full"><Link to="/auth" search={{ mode: "forgot" }}>Neuen Link anfordern</Link></Button>
          </div>
        )}
        {ready === "ok" && (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-password">Neues Passwort</Label>
              <Input id="new-password" className="h-11" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
              <p className="text-xs text-muted-foreground">Mindestens 8 Zeichen.</p>
            </div>
            {error && <p role="alert" className="rounded-lg border border-destructive/50 px-3 py-2 text-sm">{error}</p>}
            <Button type="submit" className="h-12 w-full text-base" disabled={busy}>{busy ? "Wird gespeichert …" : "Passwort speichern"}</Button>
          </form>
        )}
      </main>
    </div>
  );
}
