-- Roles
CREATE TYPE public.app_role AS ENUM ('admin', 'reviewer', 'user');

CREATE TABLE public.institutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.institutions TO authenticated;
GRANT ALL ON public.institutions TO service_role;
ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text CHECK (display_name IS NULL OR char_length(display_name) <= 80),
  institution_id uuid REFERENCES public.institutions(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (display_name) ON public.profiles TO authenticated; -- institution is admin-assigned only
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.my_institution()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT institution_id FROM public.profiles WHERE id = auth.uid()
$$;

CREATE POLICY "Own roles readable" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own profile readable" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own profile updatable" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "Members read own institution" ON public.institutions FOR SELECT TO authenticated
  USING (id = public.my_institution() OR public.has_role(auth.uid(), 'admin'));

-- Shared timestamp trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER trg_institutions_touch BEFORE UPDATE ON public.institutions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_profiles_touch BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- New user -> profile + 'user' role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, left(NULLIF(NEW.raw_user_meta_data->>'display_name', ''), 80))
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ADR cases
CREATE TABLE public.adr_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  institution_id uuid REFERENCES public.institutions(id) ON DELETE SET NULL,
  case_number text NOT NULL CHECK (char_length(case_number) BETWEEN 1 AND 40),
  patient_code text NOT NULL CHECK (char_length(patient_code) BETWEEN 1 AND 40),
  age_group text NOT NULL DEFAULT 'Not recorded',
  sex text NOT NULL DEFAULT 'Not recorded' CHECK (sex IN ('Male','Female','Other','Not recorded')),
  setting text NOT NULL DEFAULT 'Inpatient',
  department text NOT NULL DEFAULT '' CHECK (char_length(department) <= 60),
  report_date date NOT NULL DEFAULT current_date,
  onset_date date,
  reaction text NOT NULL CHECK (char_length(reaction) BETWEEN 1 AND 500),
  soc text NOT NULL DEFAULT 'General / other',
  serious boolean NOT NULL DEFAULT false,
  outcome text NOT NULL DEFAULT 'Unknown',
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, case_number)
);
CREATE INDEX adr_cases_owner_idx ON public.adr_cases(owner_id);
CREATE INDEX adr_cases_inst_idx ON public.adr_cases(institution_id);
CREATE INDEX adr_cases_report_date_idx ON public.adr_cases(report_date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.adr_cases TO authenticated;
GRANT ALL ON public.adr_cases TO service_role;
ALTER TABLE public.adr_cases ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.can_read_case(_case_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.adr_cases c WHERE c.id = _case_id AND (
      c.owner_id = auth.uid()
      OR public.has_role(auth.uid(), 'admin')
      OR (public.has_role(auth.uid(), 'reviewer') AND c.institution_id IS NOT NULL AND c.institution_id = public.my_institution())
    ))
$$;
CREATE OR REPLACE FUNCTION public.can_edit_case(_case_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.adr_cases c WHERE c.id = _case_id AND (
      c.owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin')
    ))
$$;

-- Owner/institution are always set server-side, never trusted from the client
CREATE OR REPLACE FUNCTION public.adr_cases_set_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.owner_id := auth.uid();
    NEW.institution_id := (SELECT institution_id FROM public.profiles WHERE id = auth.uid());
  ELSE
    NEW.owner_id := OLD.owner_id;
    NEW.institution_id := OLD.institution_id;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_adr_cases_owner BEFORE INSERT OR UPDATE ON public.adr_cases FOR EACH ROW EXECUTE FUNCTION public.adr_cases_set_owner();
CREATE TRIGGER trg_adr_cases_touch BEFORE UPDATE ON public.adr_cases FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE POLICY "Read permitted cases" ON public.adr_cases FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin')
    OR (public.has_role(auth.uid(), 'reviewer') AND institution_id IS NOT NULL AND institution_id = public.my_institution()));
CREATE POLICY "Insert own cases" ON public.adr_cases FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Update own cases" ON public.adr_cases FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Delete own cases" ON public.adr_cases FOR DELETE TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- Suspected + concomitant drugs
CREATE TABLE public.case_drugs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.adr_cases(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'suspect' CHECK (role IN ('suspect','concomitant')),
  position int NOT NULL DEFAULT 0,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  dose text NOT NULL DEFAULT '' CHECK (char_length(dose) <= 40),
  route text NOT NULL DEFAULT 'Oral',
  frequency text NOT NULL DEFAULT '' CHECK (char_length(frequency) <= 40),
  indication text NOT NULL DEFAULT '' CHECK (char_length(indication) <= 80),
  start_date date,
  stop_date date,
  action text NOT NULL DEFAULT 'Unknown',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX case_drugs_case_idx ON public.case_drugs(case_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_drugs TO authenticated;
GRANT ALL ON public.case_drugs TO service_role;
ALTER TABLE public.case_drugs ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_case_drugs_touch BEFORE UPDATE ON public.case_drugs FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE POLICY "Read drugs of permitted cases" ON public.case_drugs FOR SELECT TO authenticated USING (public.can_read_case(case_id));
CREATE POLICY "Insert drugs on editable cases" ON public.case_drugs FOR INSERT TO authenticated WITH CHECK (public.can_edit_case(case_id));
CREATE POLICY "Update drugs on editable cases" ON public.case_drugs FOR UPDATE TO authenticated USING (public.can_edit_case(case_id)) WITH CHECK (public.can_edit_case(case_id));
CREATE POLICY "Delete drugs on editable cases" ON public.case_drugs FOR DELETE TO authenticated USING (public.can_edit_case(case_id));

-- Assessment answers + computed result (one row per scale per case)
CREATE TABLE public.case_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.adr_cases(id) ON DELETE CASCADE,
  scale text NOT NULL CHECK (scale IN ('who','naranjo','hartwig','schumock')),
  answers jsonb NOT NULL,
  result text NOT NULL,
  score int,
  assessed_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (case_id, scale)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_assessments TO authenticated;
GRANT ALL ON public.case_assessments TO service_role;
ALTER TABLE public.case_assessments ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_case_assessments_touch BEFORE UPDATE ON public.case_assessments FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE POLICY "Read assessments of permitted cases" ON public.case_assessments FOR SELECT TO authenticated USING (public.can_read_case(case_id));
CREATE POLICY "Insert assessments on editable cases" ON public.case_assessments FOR INSERT TO authenticated WITH CHECK (public.can_edit_case(case_id));
CREATE POLICY "Update assessments on editable cases" ON public.case_assessments FOR UPDATE TO authenticated USING (public.can_edit_case(case_id)) WITH CHECK (public.can_edit_case(case_id));
CREATE POLICY "Delete assessments on editable cases" ON public.case_assessments FOR DELETE TO authenticated USING (public.can_edit_case(case_id));

-- Audit history (append-only, written by trigger only)
CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name text NOT NULL,
  record_id uuid NOT NULL,
  case_id uuid,
  case_owner uuid,
  action text NOT NULL,
  changed_by uuid,
  changed_at timestamptz NOT NULL DEFAULT now(),
  old_data jsonb,
  new_data jsonb
);
CREATE INDEX audit_log_case_idx ON public.audit_log(case_id, changed_at DESC);
GRANT SELECT ON public.audit_log TO authenticated;
GRANT ALL ON public.audit_log TO service_role;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read audit of own cases" ON public.audit_log FOR SELECT TO authenticated
  USING (case_owner = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.write_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb; cid uuid; own uuid;
BEGIN
  r := to_jsonb(COALESCE(NEW, OLD));
  IF TG_TABLE_NAME = 'adr_cases' THEN cid := (r->>'id')::uuid; own := (r->>'owner_id')::uuid;
  ELSE cid := (r->>'case_id')::uuid; SELECT owner_id INTO own FROM public.adr_cases WHERE id = cid;
    IF own IS NULL THEN SELECT case_owner INTO own FROM public.audit_log WHERE case_id = cid AND case_owner IS NOT NULL LIMIT 1; END IF;
  END IF;
  INSERT INTO public.audit_log (table_name, record_id, case_id, case_owner, action, changed_by, old_data, new_data)
  VALUES (TG_TABLE_NAME, (r->>'id')::uuid, cid, own, TG_OP, auth.uid(),
    CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END);
  RETURN COALESCE(NEW, OLD);
END $$;
CREATE TRIGGER trg_audit_cases AFTER INSERT OR UPDATE OR DELETE ON public.adr_cases FOR EACH ROW EXECUTE FUNCTION public.write_audit();
CREATE TRIGGER trg_audit_drugs AFTER INSERT OR UPDATE OR DELETE ON public.case_drugs FOR EACH ROW EXECUTE FUNCTION public.write_audit();
CREATE TRIGGER trg_audit_assess AFTER INSERT OR UPDATE OR DELETE ON public.case_assessments FOR EACH ROW EXECUTE FUNCTION public.write_audit();

-- Atomic save of a case with its drugs and assessments (runs with caller's RLS)
CREATE OR REPLACE FUNCTION public.save_adr_case(p jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE cid uuid := (p->>'id')::uuid; d jsonb; k text; v jsonb; i int := 0; keep uuid[] := '{}';
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF EXISTS (SELECT 1 FROM public.adr_cases WHERE id = cid) THEN
    UPDATE public.adr_cases SET
      case_number = p->>'caseNumber', patient_code = p->>'patientCode', age_group = p->>'ageGroup', sex = p->>'sex',
      setting = p->>'setting', department = COALESCE(p->>'department',''), report_date = (p->>'reportDate')::date,
      onset_date = NULLIF(p->>'onsetDate','')::date, reaction = p->>'reaction', soc = p->>'soc',
      serious = COALESCE((p->>'serious')::boolean, false), outcome = p->>'outcome', notes = COALESCE(p->>'notes','')
    WHERE id = cid;
    IF NOT FOUND THEN RAISE EXCEPTION 'You do not have permission to edit this case'; END IF;
  ELSE
    INSERT INTO public.adr_cases (id, case_number, patient_code, age_group, sex, setting, department, report_date, onset_date, reaction, soc, serious, outcome, notes)
    VALUES (cid, p->>'caseNumber', p->>'patientCode', p->>'ageGroup', p->>'sex', p->>'setting', COALESCE(p->>'department',''),
      (p->>'reportDate')::date, NULLIF(p->>'onsetDate','')::date, p->>'reaction', p->>'soc',
      COALESCE((p->>'serious')::boolean, false), p->>'outcome', COALESCE(p->>'notes',''));
  END IF;

  IF p ? 'drugs' THEN
    SELECT COALESCE(array_agg((x->>'id')::uuid), '{}') INTO keep FROM jsonb_array_elements(p->'drugs') x;
    DELETE FROM public.case_drugs WHERE case_id = cid AND NOT (id = ANY(keep));
    FOR d IN SELECT * FROM jsonb_array_elements(p->'drugs') LOOP
      i := i + 1;
      INSERT INTO public.case_drugs (id, case_id, role, position, name, dose, route, frequency, indication, start_date, stop_date, action)
      VALUES ((d->>'id')::uuid, cid, COALESCE(d->>'role','suspect'), i, d->>'name', COALESCE(d->>'dose',''), COALESCE(d->>'route','Oral'),
        COALESCE(d->>'frequency',''), COALESCE(d->>'indication',''), NULLIF(d->>'startDate','')::date, NULLIF(d->>'stopDate','')::date, COALESCE(d->>'action','Unknown'))
      ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, position = EXCLUDED.position, name = EXCLUDED.name, dose = EXCLUDED.dose,
        route = EXCLUDED.route, frequency = EXCLUDED.frequency, indication = EXCLUDED.indication, start_date = EXCLUDED.start_date,
        stop_date = EXCLUDED.stop_date, action = EXCLUDED.action
      WHERE public.case_drugs.case_id = cid;
    END LOOP;
  END IF;

  IF p ? 'assessments' THEN
    DELETE FROM public.case_assessments WHERE case_id = cid AND NOT (p->'assessments' ? scale);
    FOR k, v IN SELECT * FROM jsonb_each(p->'assessments') LOOP
      INSERT INTO public.case_assessments (case_id, scale, answers, result, score)
      VALUES (cid, k, v->'answers', v->>'result', NULLIF(v->>'score','')::int)
      ON CONFLICT (case_id, scale) DO UPDATE SET answers = EXCLUDED.answers, result = EXCLUDED.result, score = EXCLUDED.score, assessed_by = auth.uid()
      WHERE public.case_assessments.answers IS DISTINCT FROM EXCLUDED.answers;
    END LOOP;
  END IF;
  RETURN cid;
END $$;
REVOKE ALL ON FUNCTION public.save_adr_case(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_adr_case(jsonb) TO authenticated;