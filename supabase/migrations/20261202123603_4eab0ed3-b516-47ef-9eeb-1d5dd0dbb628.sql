CREATE TABLE public.class_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT class_subjects_class_subject_key UNIQUE (class_id, subject_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_subjects TO authenticated;
GRANT ALL ON public.class_subjects TO service_role;
ALTER TABLE public.class_subjects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage class curricula" ON public.class_subjects FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Teachers can view class curricula" ON public.class_subjects FOR SELECT TO authenticated USING (public.is_teacher());
CREATE INDEX class_subjects_subject_id_idx ON public.class_subjects(subject_id);
CREATE TRIGGER class_subjects_set_updated_at BEFORE UPDATE ON public.class_subjects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.set_class_curricula(p_class_ids uuid[], p_subject_ids uuid[])
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  rows_added integer := 0;
BEGIN
  IF NOT COALESCE(public.is_admin(), false) THEN
    RAISE EXCEPTION 'Only administrators can change class curricula' USING ERRCODE = '42501';
  END IF;

  IF p_class_ids IS NULL OR cardinality(p_class_ids) = 0 THEN
    RAISE EXCEPTION 'Select at least one class' USING ERRCODE = '22023';
  END IF;

  IF p_subject_ids IS NULL OR cardinality(p_subject_ids) = 0 THEN
    RAISE EXCEPTION 'Select at least one subject' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(p_class_ids) AS requested(class_id)
    LEFT JOIN public.classes c ON c.id = requested.class_id
    WHERE c.id IS NULL
  ) THEN
    RAISE EXCEPTION 'One or more selected classes do not exist' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(p_subject_ids) AS requested(subject_id)
    LEFT JOIN public.subjects s ON s.id = requested.subject_id
    WHERE s.id IS NULL
  ) THEN
    RAISE EXCEPTION 'One or more selected subjects do not exist' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.class_subjects WHERE class_id = ANY (p_class_ids);

  INSERT INTO public.class_subjects (class_id, subject_id, created_by)
  SELECT DISTINCT requested_classes.class_id, requested_subjects.subject_id, auth.uid()
  FROM unnest(p_class_ids) AS requested_classes(class_id)
  CROSS JOIN unnest(p_subject_ids) AS requested_subjects(subject_id)
  ON CONFLICT (class_id, subject_id) DO NOTHING;

  GET DIAGNOSTICS rows_added = ROW_COUNT;
  RETURN rows_added;
END;
$$;
REVOKE ALL ON FUNCTION public.set_class_curricula(uuid[], uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_class_curricula(uuid[], uuid[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_class_subject_curriculum()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.class_id IS NULL OR NEW.subject_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.class_subjects cs WHERE cs.class_id = NEW.class_id
  ) AND NOT EXISTS (
    SELECT 1 FROM public.class_subjects cs
    WHERE cs.class_id = NEW.class_id AND cs.subject_id = NEW.subject_id
  ) THEN
    RAISE EXCEPTION 'This subject is not assigned to the selected class curriculum' USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;
CREATE TRIGGER gradebook_entries_enforce_class_subject_curriculum
BEFORE INSERT OR UPDATE OF class_id, subject_id ON public.gradebook_entries
FOR EACH ROW EXECUTE FUNCTION public.enforce_class_subject_curriculum();