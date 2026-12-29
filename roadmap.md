# Roadmap Gitarhub Web-MVP

Stand: 28. Dezember 2026. Nur nachweislich erledigte oder weiterhin offene Punkte.

## Ausgangslage

- Repository `Gitarhub7/screenshot-exact-match` ist vorhanden.
- Web-Stack: TanStack Start, React, TypeScript, Tailwind, Supabase-Projekt Gitarhub7.
- Musik-Engine unter `src/music` war bereits angelegt und durch Tests abgesichert.
- Navigation verwies auf `/dashboard`, `/bibliothek`, `/griffbrett`, `/repertoire` und `/profil`, die Routen fehlten.
- `roadmap.md` fehlte zu Beginn.

## Erledigt

- Bestandsaufnahme und Ausgangstest: 23 Tests grün, Build grün, Typecheck und Lint mit bestehenden Fehlern.
- Arbeitsbranch `web-mvp` (lokal zusätzlich `grok/web-mvp`).
- Zentrale Design-Tokens in `src/design/tokens.ts`, Web-Mapping über CSS-Variablen.
- Zentraler App-Name `Gitarhub` und Navigationslabels.
- Dashboard / Heute.
- Bibliothek mit Akkord- und Skalenbibliothek.
- Griffbrett-Seite mit Lage, Skala und Intervallsuche.
- Repertoire: öffnen, umbenennen, transponieren, Lage wechseln, löschen mit Bestätigung.
- Profil: Gitarrentyp, Maximalbund, Schreibweise, Ziele, Lieblingstonarten.
- Übungsseite kann gespeicherte Repertoire-Einträge wieder öffnen.
- Zusätzliche Tests für Maximalbund, H/B-Schreibweise, Transposition, Varianten, Tab/Griffbrett/Audio, Repertoire-Suche und Sus4-Zielton.
- Testkonto `gitarhub7@gmail.com` ist bestätigt; Login funktioniert.
- Kernfluss im Browser mit echtem Konto: Login → Onboarding → Vorlage und eigene Folge → Basis/Aufgepeppt/Profi → Griffbilder, Tab, Griffbrett → Tonart, Lage, Gitarrentyp → Zielton- und Phrasenübung sichtbar → Loop starten/stoppen → Übung eintragen → Speichern → Logout → erneut öffnen.
- Nach dem Browserlauf behoben: Sus4-Zielton heißt Quarte statt Terz; kurze Übungen erscheinen in Sekunden; Repertoire-Lage folgt dem Gitarrentyp des Eintrags.

## Weiterhin offen

- Hörbare Wiedergabe von Backing Track und Metronom: der Loop startet im Browser ohne Fehlermeldung, der Ton selbst wurde nicht gehört.
- Typecheck bleibt wegen der generierten Datei `src/integrations/supabase/client.ts` rot (`noPropertyAccessFromIndexSignature`).
- Gesamtes Lint bleibt wegen bestehender Prettier-Abweichungen im Altbestand rot.
- Lovable veröffentlicht `main`. Der Web-MVP liegt auf `web-mvp` und ist noch nicht nach `main` übernommen.
- Design-Relaunch und neue Headline sind bewusst nicht Teil dieser Phase.
- Native Expo-App liegt außerhalb dieses Arbeitspakets.
- Schemaänderungen wurden nicht vorgenommen.

## Hinweise für die Mobile App

- Musik-Engine nicht duplizieren: `src/music`.
- Design-Tokens aus `src/design/tokens.ts` importieren.
- App-Name und Labels aus `src/config/app.ts`.
- Deutsche Schreibweise ist Standard (`note_naming = german`).
- Westerngitarre Standard-Maximalbund 15, E-Gitarre 22, individuell 12–24.
- Repertoire-Parameter: `variant`, `meter`, `barsPerChord`, `bpm`, `overrides`, `templateId`.


## Mobile

- Expo/Mobile App ist noch nicht hinzugefügt. Lovable soll Mobile auf Basis des aktuellen main-Stands bauen.
