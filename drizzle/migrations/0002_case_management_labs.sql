ALTER TABLE public.adr_cases ADD COLUMN IF NOT EXISTS management text NOT NULL DEFAULT '';
ALTER TABLE public.adr_cases ADD COLUMN IF NOT EXISTS lab_findings text NOT NULL DEFAULT '';
ALTER TABLE public.adr_cases ADD COLUMN IF NOT EXISTS history text NOT NULL DEFAULT '';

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
END $function$;