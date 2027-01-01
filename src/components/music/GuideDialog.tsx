import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const POINTS = [
  {
    title: "Drei Bereiche, Level 1 bis 10",
    text: "Akkordfolge, Skala und Akkorde. Der Katalog darf wachsen, immer vom Griffbrett aus.",
  },
  {
    title: "Basics reichen",
    text: "Saiten, Bünde und einfache Griffe setzt die App voraus. Notenlesen brauchst du nicht.",
  },
  {
    title: "Theorie zeigt das Warum",
    text: "Kurze Stichpunkte, Formeln und dasselbe Muster direkt auf dem Griffbrett.",
  },
  {
    title: "Komposition macht Tabs",
    text: "Eigene Licks, Solos und Griffe bauen, anhören und als Tab exportieren.",
  },
] as const;

export function GuideDialog({
  open,
  busy,
  onContinue,
}: {
  open: boolean;
  busy?: boolean;
  onContinue: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onContinue()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">So übst du auf Gitarhub</DialogTitle>
          <DialogDescription>
            Einmal lesen, dann liegt dein Dashboard bereit. Du spielst, die App zeigt die Töne.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-3">
          {POINTS.map((point) => (
            <li key={point.title} className="rounded-lg border border-border bg-background/60 px-3 py-2">
              <p className="text-sm font-semibold">{point.title}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{point.text}</p>
            </li>
          ))}
        </ul>
        <DialogFooter className="gap-2 sm:justify-start">
          <Button className="h-11" disabled={busy} onClick={onContinue}>
            {busy ? "Wird gespeichert …" : "Zum Dashboard"}
          </Button>
          <Button asChild variant="secondary" className="h-11">
            <Link to="/" onClick={onContinue}>
              Übungen
            </Link>
          </Button>
          <Button asChild variant="secondary" className="h-11">
            <Link to="/theorie" onClick={onContinue}>
              Theorie
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
