ALTER TABLE public.case_drugs ADD COLUMN IF NOT EXISTS brand_name text NOT NULL DEFAULT '';

CREATE TABLE public.case_seriousness (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL UNIQUE REFERENCES public.adr_cases(id) ON DELETE CASCADE,
  criteria text[] NOT NULL DEFAULT '{}',
  not_serious boolean NOT NULL DEFAULT false,
  evidence text NOT NULL DEFAULT '',
  reviewer text NOT NULL DEFAULT '',
  review_date date,
  reviewed_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT case_seriousness_criteria_valid CHECK (criteria <@ ARRAY['death','life_threatening','hospitalisation','disability','congenital_anomaly','medically_important']::text[]),
  CONSTRAINT case_seriousness_exclusive CHECK (NOT (not_serious AND cardinality(criteria) > 0))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_seriousness TO authenticated;
GRANT ALL ON public.case_seriousness TO service_role;
ALTER TABLE public.case_seriousness ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved users only" ON public.case_seriousness AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_approved(auth.uid())) WITH CHECK (public.is_approved(auth.uid()));
CREATE POLICY "Read seriousness of permitted cases" ON public.case_seriousness FOR SELECT TO authenticated USING (public.can_read_case(case_id));
CREATE POLICY "Insert seriousness on editable cases" ON public.case_seriousness FOR INSERT TO authenticated WITH CHECK (public.can_edit_case(case_id));
CREATE POLICY "Update seriousness on editable cases" ON public.case_seriousness FOR UPDATE TO authenticated USING (public.can_edit_case(case_id)) WITH CHECK (public.can_edit_case(case_id));
CREATE POLICY "Delete seriousness on editable cases" ON public.case_seriousness FOR DELETE TO authenticated USING (public.can_edit_case(case_id));
CREATE TRIGGER trg_case_seriousness_touch BEFORE UPDATE ON public.case_seriousness FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_audit_seriousness AFTER INSERT OR UPDATE OR DELETE ON public.case_seriousness FOR EACH ROW EXECUTE FUNCTION public.write_audit();

CREATE TABLE public.case_followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.adr_cases(id) ON DELETE CASCADE,
  followup_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('Improved','Recovered','Worsened','Ongoing','Unknown')),
  treatment_change text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  recorded_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX case_followups_case_idx ON public.case_followups(case_id, followup_date);
GRANT SELECT, INSERT, DELETE ON public.case_followups TO authenticated;
GRANT ALL ON public.case_followups TO service_role;
ALTER TABLE public.case_followups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved users only" ON public.case_followups AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_approved(auth.uid())) WITH CHECK (public.is_approved(auth.uid()));
CREATE POLICY "Read follow-ups of permitted cases" ON public.case_followups FOR SELECT TO authenticated USING (public.can_read_case(case_id));
CREATE POLICY "Add follow-ups on editable cases" ON public.case_followups FOR INSERT TO authenticated WITH CHECK (public.can_edit_case(case_id));
CREATE POLICY "Admins delete follow-ups" ON public.case_followups FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE TRIGGER trg_audit_followups AFTER INSERT OR UPDATE OR DELETE ON public.case_followups FOR EACH ROW EXECUTE FUNCTION public.write_audit();

CREATE OR REPLACE FUNCTION public.save_adr_case(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE cid uuid := (p->>'id')::uuid; d jsonb; k text; v jsonb; i int := 0; keep uuid[] := '{}';
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF EXISTS (SELECT 1 FROM public.adr_cases WHERE id = cid) THEN
    UPDATE public.adr_cases SET
      case_number = p->>'caseNumber', patient_code = p->>'patientCode', age_group = p->>'ageGroup', sex = p->>'sex',
      setting = p->>'setting', department = COALESCE(p->>'department',''), report_date = (p->>'reportDate')::date,
      onset_date = NULLIF(p->>'onsetDate','')::date, reaction = p->>'reaction', soc = p->>'soc',
      serious = COALESCE((p->>'serious')::boolean, false), outcome = p->>'outcome', notes = COALESCE(p->>'notes',''),
      management = COALESCE(p->>'management',''), lab_findings = COALESCE(p->>'labFindings',''), history = COALESCE(p->>'history','')
    WHERE id = cid;
    IF NOT FOUND THEN RAISE EXCEPTION 'You do not have permission to edit this case'; END IF;
  ELSE
    INSERT INTO public.adr_cases (id, case_number, patient_code, age_group, sex, setting, department, report_date, onset_date, reaction, soc, serious, outcome, notes, management, lab_findings, history)
    VALUES (cid, p->>'caseNumber', p->>'patientCode', p->>'ageGroup', p->>'sex', p->>'setting', COALESCE(p->>'department',''),
      (p->>'reportDate')::date, NULLIF(p->>'onsetDate','')::date, p->>'reaction', p->>'soc',
      COALESCE((p->>'serious')::boolean, false), p->>'outcome', COALESCE(p->>'notes',''),
      COALESCE(p->>'management',''), COALESCE(p->>'labFindings',''), COALESCE(p->>'history',''));
  END IF;

  IF p ? 'drugs' THEN
    SELECT COALESCE(array_agg((x->>'id')::uuid), '{}') INTO keep FROM jsonb_array_elements(p->'drugs') x;
    DELETE FROM public.case_drugs WHERE case_id = cid AND NOT (id = ANY(keep));
    FOR d IN SELECT * FROM jsonb_array_elements(p->'drugs') LOOP
      i := i + 1;
      INSERT INTO public.case_drugs (id, case_id, role, position, name, brand_name, dose, route, frequency, indication, start_date, stop_date, action)
      VALUES ((d->>'id')::uuid, cid, COALESCE(d->>'role','suspect'), i, d->>'name', COALESCE(d->>'brandName',''), COALESCE(d->>'dose',''), COALESCE(d->>'route','Oral'),
        COALESCE(d->>'frequency',''), COALESCE(d->>'indication',''), NULLIF(d->>'startDate','')::date, NULLIF(d->>'stopDate','')::date, COALESCE(d->>'action','Unknown'))
      ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, position = EXCLUDED.position, name = EXCLUDED.name, brand_name = EXCLUDED.brand_name, dose = EXCLUDED.dose,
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
END $function$;