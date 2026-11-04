ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending','approved','rejected'));
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

CREATE OR REPLACE FUNCTION public.is_approved(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND approval_status = 'approved')
$$;

-- First account ever becomes the approved admin; everyone after waits for approval.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE first_user boolean;
BEGIN
  SELECT NOT EXISTS (SELECT 1 FROM public.profiles) INTO first_user;
  INSERT INTO public.profiles (id, display_name, email, approval_status, reviewed_at)
  VALUES (NEW.id, left(NULLIF(NEW.raw_user_meta_data->>'display_name', ''), 80), NEW.email,
          CASE WHEN first_user THEN 'approved' ELSE 'pending' END,
          CASE WHEN first_user THEN now() ELSE NULL END)
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;
  IF first_user THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.set_user_approval(_user_id uuid, _status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only admins can change access'; END IF;
  IF _status NOT IN ('pending','approved','rejected') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  IF _user_id = auth.uid() AND _status <> 'approved' THEN RAISE EXCEPTION 'You cannot revoke your own access'; END IF;
  UPDATE public.profiles SET approval_status = _status, reviewed_at = now() WHERE id = _user_id;
END $$;
REVOKE ALL ON FUNCTION public.set_user_approval(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_user_approval(uuid, text) TO authenticated;

CREATE POLICY "Approved users only" ON public.adr_cases AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.is_approved(auth.uid())) WITH CHECK (public.is_approved(auth.uid()));
CREATE POLICY "Approved users only" ON public.case_drugs AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.is_approved(auth.uid())) WITH CHECK (public.is_approved(auth.uid()));
CREATE POLICY "Approved users only" ON public.case_assessments AS RESTRICTIVE FOR ALL TO authenticated
  USING (public.is_approved(auth.uid())) WITH CHECK (public.is_approved(auth.uid()));
CREATE POLICY "Approved users only" ON public.audit_log AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_approved(auth.uid()));