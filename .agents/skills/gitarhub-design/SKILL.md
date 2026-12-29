---
name: gitarhub-design
description: Verbindliche Gitarhub-Designvorgabe für die Web-App. Hat Vorrang vor allgemeinen Design-Skills wie frontend-design. Use when designing or changing Gitarhub UI, the public start page, fretboard, logo, tokens, motion, practice layout, or when the user asks for Gitarhub design, Design-Sprint, Startseite, Griffbrett, or /gitarhub-design.
---

# Gitarhub Design

Diese Skill ist die verbindliche Designvorgabe für Gitarhub. Bei Widerspruch zu `frontend-design` oder anderen allgemeinen Design-Skills gilt diese Skill.

In der aktuellen Einrichtungsrunde nur Skills pflegen. App-Design, Musik-Engine, Datenbank und Mobile-/Expo-Code erst im freigegebenen Design-Sprint ändern.

## Produktkern

Der Nutzer lernt über eine konkrete Akkordfolge Schritt für Schritt, welche Töne wann passen. Jede Übung verbessert freies Spiel und Improvisation, bis das Griffbrett beherrscht wird. Skalen und Akkordfolgen auswendig zu lernen ist Mittel, nicht Ziel.

Die Startseite fühlt sich wie ein spielbares Instrument an. Sie ist keine Broschüre und kein generisches SaaS-Dashboard.

## Startseite

Die öffentliche Startseite braucht kein Pflicht-Login. Standard ist die A-Moll-Skala und die A-Moll-Akkordfolge.

Aufbau von oben nach unten:

1. Logo, Login und Akkordfolgen-Dropdown mit Modus
2. Konkrete Akkorde und Speichern
3. Kompakte graue Steuerleiste: Tonart, Lage, höchster Bund, Variante
4. Prominentes Griffbrett
5. Akkorddiagramme
6. Kompakter Begleitloop
7. Übungsauswahl
8. Unten der Button `Alle Akkordfolgen`

Headline: „Du kennst die Akkorde. Jetzt mach Musik daraus.“

## Griffbrett

Es gibt ein Haupt-Griffbrett. Ebenen lassen sich getrennt ein- und ausblenden:

- Skalentöne dezent
- Akkordtöne klar
- Grundton bernsteinfarben
- Zielton pulsierend
- Gegriffene Töne standardmäßig aus; eingeblendet rot umrandet

Die aktive Übungsanweisung sowie aktueller und nächster Akkord stehen direkt am Griffbrett.

Das Griffbrett ist leicht 3D-gekippt und eher gerade. Zuerst mit SVG und CSS-3D umsetzen. Three.js, React Three Fiber, WebGL oder ein anderes 3D-Paket nur nach gesonderter Freigabe.

Westerngitarre oder E-Gitarre nur im Profil einstellen. Der höchste Bund gilt überall.

## Level

Übungen zeigen Level-Ringe 1–10. Jeder Ring trägt die Zahl und einen Farbverlauf von Hellgrün nach Dunkelbraun/Rot. Level und Markierungen bleiben ohne Farbe erkennbar, etwa durch Zahl, Form, Muster oder Beschriftung.

## Tokens, Name und Logo

Farben, Typografie, Abstände, Radien, Schatten und Bewegungsregeln liegen zentral in Design-Tokens. Keine verstreuten Einzelwerte, wenn ein Token sinnvoll ist. Bestehende Quellen: `src/design/tokens.ts`, `src/design/tokens.css`, `src/config/app.ts`.

Name, Farben und Logo bleiben zentral änderbar. Wortmarke: `gitarhub`. Logo: offener Ring mit Bernstein-Punkt, kein spezifisches Instrument im Icon. Icon und Schrift stehen horizontal zentriert.

## Bewegung

Das Design ist dynamisch und musikalisch erlebbar. Bewegung folgt Akkordwechsel, Zielton, Beat und Übungsstart. Dekorations-Animation ohne Zweck entfällt. `prefers-reduced-motion` wird respektiert: Pulsieren, Kippen und Beat-Bewegung dann reduzieren oder durch statische Zustände ersetzen.

Das npm-Paket `motion` erst im Design-Sprint hinzufügen, wenn Animationen umgesetzt werden.

## Verbote

- Keine generischen SaaS-Karten
- Keine austauschbaren Stockfotos
- Keine lila/blauen Standard-Gradienten
- Keine Fake-Behauptungen, erfundenen Nutzerzahlen oder Testimonials

## Schreibweise und Sprache der Töne

Internationale Notenschreibweise `B`/`Bb` ist Standard. Deutsche Schreibweise bleibt auswählbar.

## Barrierefreiheit und Mobile

Ausreichende Kontraste. Tastaturbedienung für Steuerung, Ebenen, Übungen und Speichern. Level und Markierungen nicht nur über Farbe erkennbar.

Die mobile Web-Ansicht von Anfang an mitdenken. Native Mobile-/Expo-Code nur nach gesonderter Freigabe.

## Arbeitsreihenfolge im Design-Sprint

1. Diese Skill lesen und gegen `frontend-design` abwägen; Gitarhub-Vorgaben gewinnen.
2. Tokens, Name und Logo zentral halten.
3. Startseite als spielbares Instrument bauen, Reihenfolge oben einhalten.
4. Griffbrett, Ebenen, Übungstext und Akkorde als eine Einheit behandeln.
5. Bewegung nur an musikalische Ereignisse binden.
6. Desktop und mobile Web-Ansicht prüfen, inklusive Tastatur und reduzierter Bewegung.
