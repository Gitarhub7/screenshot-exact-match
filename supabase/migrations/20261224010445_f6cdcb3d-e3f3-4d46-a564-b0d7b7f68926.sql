CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  guitar_type text NOT NULL DEFAULT 'western' CHECK (guitar_type IN ('western','electric')),
  max_fret integer NOT NULL DEFAULT 15 CHECK (max_fret BETWEEN 12 AND 24),
  skill_level text,
  learning_goals text[] NOT NULL DEFAULT '{}',
  favorite_keys text[] NOT NULL DEFAULT '{}',
  note_naming text NOT NULL DEFAULT 'german' CHECK (note_naming IN ('german','international')),
  onboarded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users create own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, NULLIF(NEW.raw_user_meta_data ->> 'display_name', ''))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('progression','lick','phrasing','target_note','strumming')),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  difficulty integer NOT NULL DEFAULT 1,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX templates_type_idx ON public.templates (type);
GRANT SELECT ON public.templates TO authenticated;
GRANT ALL ON public.templates TO service_role;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read public templates" ON public.templates FOR SELECT TO authenticated USING (is_public);

CREATE TABLE public.repertoire_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('progression','chord','lick')),
  title text NOT NULL,
  key text NOT NULL,
  guitar_type text NOT NULL CHECK (guitar_type IN ('western','electric')),
  position integer NOT NULL DEFAULT 0,
  parameters jsonb NOT NULL DEFAULT '{}'::jsonb,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX repertoire_items_user_idx ON public.repertoire_items (user_id, updated_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.repertoire_items TO authenticated;
GRANT ALL ON public.repertoire_items TO service_role;
ALTER TABLE public.repertoire_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own repertoire" ON public.repertoire_items FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER repertoire_items_set_updated_at BEFORE UPDATE ON public.repertoire_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.practice_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  repertoire_item_id uuid REFERENCES public.repertoire_items(id) ON DELETE SET NULL,
  template_id uuid REFERENCES public.templates(id) ON DELETE SET NULL,
  title text,
  key text NOT NULL,
  guitar_type text NOT NULL CHECK (guitar_type IN ('western','electric')),
  tempo_bpm integer NOT NULL CHECK (tempo_bpm BETWEEN 40 AND 220),
  duration_seconds integer NOT NULL CHECK (duration_seconds >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX practice_sessions_user_idx ON public.practice_sessions (user_id, created_at DESC);
CREATE INDEX practice_sessions_repertoire_idx ON public.practice_sessions (repertoire_item_id);
CREATE INDEX practice_sessions_template_idx ON public.practice_sessions (template_id);
GRANT SELECT, INSERT, DELETE ON public.practice_sessions TO authenticated;
GRANT ALL ON public.practice_sessions TO service_role;
ALTER TABLE public.practice_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own sessions" ON public.practice_sessions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users log own sessions" ON public.practice_sessions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own sessions" ON public.practice_sessions FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.skill_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  dimension text NOT NULL CHECK (dimension IN ('key','position','technique','target_note')),
  dimension_value text NOT NULL,
  score integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, dimension, dimension_value)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.skill_stats TO authenticated;
GRANT ALL ON public.skill_stats TO service_role;
ALTER TABLE public.skill_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own skill stats" ON public.skill_stats FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER skill_stats_set_updated_at BEFORE UPDATE ON public.skill_stats FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.templates (id, type, title, description, difficulty, content, is_public) VALUES
  ('00000000-0000-4000-8000-000000000001', 'progression', 'I – V – vi – IV', 'Die Pop-Folge schlechthin: hell, offen und sofort vertraut.', 1, '{"mode":"major","chords":[{"root":"1","quality":"maj"},{"root":"5","quality":"maj"},{"root":"6","quality":"m"},{"root":"4","quality":"maj"}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000002', 'progression', 'vi – IV – I – V', 'Dieselben Akkorde, aber mit Moll-Einstieg – klingt sehnsüchtiger.', 1, '{"mode":"major","chords":[{"root":"6","quality":"m"},{"root":"4","quality":"maj"},{"root":"1","quality":"maj"},{"root":"5","quality":"maj"}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000003', 'progression', 'I – vi – IV – V', 'Der klassische Turnaround mit klarer Spannung zurück zur Tonika.', 1, '{"mode":"major","chords":[{"root":"1","quality":"maj"},{"root":"6","quality":"m"},{"root":"4","quality":"maj"},{"root":"5","quality":"maj"}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000004', 'progression', 'ii – V – I', 'Die stärkste Kadenz in Dur – ideal, um Zieltöne zu üben.', 2, '{"mode":"major","chords":[{"root":"2","quality":"m"},{"root":"5","quality":"maj"},{"root":"1","quality":"maj"},{"root":"1","quality":"maj"}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000005', 'progression', 'I – IV – vi – V', 'Treibende Rock-Folge, die auf der Dominante offen bleibt.', 1, '{"mode":"major","chords":[{"root":"1","quality":"maj"},{"root":"4","quality":"maj"},{"root":"6","quality":"m"},{"root":"5","quality":"maj"}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000006', 'progression', 'i – VI – III – VII', 'Die große Moll-Hymne: dunkel im Einstieg, weit im Refrain.', 1, '{"mode":"minor","chords":[{"root":"1","quality":"m"},{"root":"b6","quality":"maj"},{"root":"b3","quality":"maj"},{"root":"b7","quality":"maj"}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000007', 'progression', 'i – iv – V', 'Moll mit Dur-Dominante – der Leitton zieht zurück zur Tonika.', 2, '{"mode":"minor","chords":[{"root":"1","quality":"m"},{"root":"4","quality":"m"},{"root":"5","quality":"maj"},{"root":"5","quality":"maj"}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000008', 'progression', 'i – VII – VI – V', 'Absteigende Moll-Kadenz mit spanischem Einschlag.', 2, '{"mode":"minor","chords":[{"root":"1","quality":"m"},{"root":"b7","quality":"maj"},{"root":"b6","quality":"maj"},{"root":"5","quality":"maj"}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000101', 'lick', 'Frage in Moll', 'Aufsteigende Pentatonik mit Bending – endet ruhig auf dem Grundton.', 2, '{"mode":"minor","scale":"minorPentatonic","beats":4,"events":[{"start":0,"duration":0.5,"degree":"5","octave":-1},{"start":0.5,"duration":0.5,"degree":"b7","octave":-1},{"start":1,"duration":0.5,"degree":"1"},{"start":1.5,"duration":0.5,"degree":"b3","articulation":"hammer"},{"start":2,"duration":1,"degree":"4","articulation":"bend","bendSemitones":2},{"start":3,"duration":1,"degree":"1","articulation":"vibrato","target":true}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000102', 'lick', 'Blue Note streifen', 'Die b5 nur kurz berühren, dann auf dem Grundton ausruhen.', 2, '{"mode":"minor","scale":"blues","beats":4,"events":[{"start":0,"duration":0.5,"degree":"4"},{"start":0.5,"duration":0.5,"degree":"b5","articulation":"slide"},{"start":1,"duration":0.5,"degree":"4","articulation":"pull"},{"start":1.5,"duration":0.5,"degree":"b3"},{"start":2,"duration":1,"degree":"1","articulation":"vibrato","target":true},{"start":3,"duration":1}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000103', 'lick', 'Terz-Landung in Moll', 'Schrittweise hinauf zur Moll-Terz und dort stehen bleiben.', 1, '{"mode":"minor","scale":"naturalMinor","beats":4,"events":[{"start":0,"duration":0.5},{"start":0.5,"duration":0.5,"degree":"5","octave":-1},{"start":1,"duration":0.5,"degree":"b7","octave":-1},{"start":1.5,"duration":0.5,"degree":"1"},{"start":2,"duration":0.5,"degree":"2"},{"start":2.5,"duration":1.5,"degree":"b3","articulation":"vibrato","target":true}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000104', 'lick', 'Drei-Ton-Motiv', 'Nur drei Töne und eine Pause – wirkt durch den Rhythmus.', 1, '{"mode":"minor","scale":"minorPentatonic","beats":4,"events":[{"start":0,"duration":1,"degree":"b3"},{"start":1,"duration":1},{"start":2,"duration":0.5,"degree":"4"},{"start":2.5,"duration":0.5,"degree":"b3","articulation":"pull"},{"start":3,"duration":1,"degree":"1","articulation":"vibrato","target":true}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000105', 'lick', 'Aufstieg zur Dur-Terz', 'Dur-Pentatonik hinauf, die Terz ist das Ziel.', 1, '{"mode":"major","scale":"majorPentatonic","beats":4,"events":[{"start":0,"duration":0.5,"degree":"5","octave":-1},{"start":0.5,"duration":0.5,"degree":"6","octave":-1},{"start":1,"duration":0.5,"degree":"1"},{"start":1.5,"duration":0.5,"degree":"2","articulation":"hammer"},{"start":2,"duration":2,"degree":"3","articulation":"vibrato","target":true}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000106', 'lick', 'Ganzton-Bending in Dur', 'Die Sekunde zur Terz ziehen, dann entspannt absteigen.', 2, '{"mode":"major","scale":"majorPentatonic","beats":4,"events":[{"start":0,"duration":1,"degree":"2","articulation":"bend","bendSemitones":2},{"start":1,"duration":0.5,"degree":"1"},{"start":1.5,"duration":0.5,"degree":"6","octave":-1},{"start":2,"duration":1,"degree":"5","octave":-1,"articulation":"vibrato","target":true},{"start":3,"duration":1}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000107', 'lick', 'Sexte als Farbe', 'Über die Quinte zur Sexte, dann zurück zum Grundton.', 2, '{"mode":"major","scale":"majorPentatonic","beats":4,"events":[{"start":0,"duration":0.5,"degree":"3"},{"start":0.5,"duration":0.5,"degree":"5"},{"start":1,"duration":1,"degree":"6","articulation":"vibrato"},{"start":2,"duration":0.5,"degree":"5","articulation":"pull"},{"start":2.5,"duration":0.5,"degree":"3"},{"start":3,"duration":1,"degree":"1","target":true}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000108', 'lick', 'Pause als Stilmittel', 'Kurze Phrase, bewusste Stille, kurze Antwort.', 1, '{"mode":"major","scale":"major","beats":4,"events":[{"start":0,"duration":0.5,"degree":"1"},{"start":0.5,"duration":0.5,"degree":"2"},{"start":1,"duration":1,"degree":"3"},{"start":2,"duration":1},{"start":3,"duration":0.5,"degree":"2"},{"start":3.5,"duration":0.5,"degree":"1","target":true}]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000201', 'target_note', 'Lande auf der Terz', 'Triff bei jedem Akkordwechsel die Terz des neuen Akkords.', 1, '{"tone":"third","steps":["Starte den Loop und höre eine Runde nur zu.","Spiele pro Akkord nur einen Ton: die markierte Terz, genau auf die Eins.","Verbinde die Terzen mit ein bis zwei Tönen davor."]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000202', 'target_note', 'Grundton als Anker', 'Finde in der aktuellen Lage zu jedem Akkord den Grundton.', 1, '{"tone":"root","steps":["Spiele auf jede Eins den Grundton des neuen Akkords.","Wechsle die Oktave: einmal tief, einmal hoch.","Nähere dich dem Grundton von einem Halbton darunter."]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000203', 'target_note', 'Quinte als offene Frage', 'Die Quinte klingt stabil, aber offen – gut für Phrasenenden.', 2, '{"tone":"fifth","steps":["Beende jede Phrase auf der Quinte des neuen Akkords.","Halte den Ton einen ganzen Takt mit Vibrato.","Vergleiche: Wie klingt dieselbe Phrase mit Ende auf der Terz?"]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000204', 'target_note', 'Septime als Farbe', 'Lande auf der Septime, wo der Akkord eine hat – sonst auf der Terz.', 3, '{"tone":"seventh","steps":["Suche die markierte Septime in deiner Lage.","Spiele sie kurz vor dem Wechsel an und löse sie einen Schritt abwärts auf.","Baue daraus eine zweitaktige Phrase."]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000301', 'phrasing', 'Drei Töne, viel Luft', 'Nutze nur drei Töne und lasse bewusst Pausen.', 1, '{"maxNotes":3,"steps":["Wähle drei benachbarte Töne der Pentatonik.","Spiele einen Takt, pausiere einen Takt.","Verändere nur den Rhythmus, nicht die Töne."]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000302', 'phrasing', 'Frage und Antwort', 'Zwei Takte Frage, zwei Takte Antwort – wie im Gespräch.', 2, '{"steps":["Spiele eine kurze Phrase, die offen endet (nicht auf dem Grundton).","Antworte mit demselben Rhythmus und ende auf einem Akkordton.","Tausche die Rollen: Antwort zuerst, dann Frage."]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000303', 'phrasing', 'Ein Rhythmus, neue Töne', 'Behalte ein rhythmisches Motiv und passe die Töne an jeden Akkord an.', 2, '{"steps":["Klopfe ein Motiv aus drei bis vier Anschlägen.","Spiele es über den ersten Akkord mit Akkordtönen.","Wiederhole den Rhythmus über jeden weiteren Akkord mit dessen Tönen."]}'::jsonb, true),
  ('00000000-0000-4000-8000-000000000304', 'phrasing', 'Ein Ton pro Takt', 'Ein langer Ton mit Bending oder Vibrato sagt oft mehr als zehn schnelle.', 1, '{"maxNotes":1,"steps":["Spiele pro Takt genau einen Ton und halte ihn aus.","Forme ihn: erst gerade, dann mit Vibrato, dann mit Bending hinein.","Wähle den Ton so, dass er zum Akkord gehört."]}'::jsonb, true);