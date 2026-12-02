REVOKE ALL ON TABLE public.class_subjects FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.class_subjects TO authenticated;

DROP POLICY IF EXISTS "Admins manage class curricula" ON public.class_subjects;
DROP POLICY IF EXISTS "Teachers can view class curricula" ON public.class_subjects;
CREATE POLICY "Staff can view class curricula" ON public.class_subjects FOR SELECT TO authenticated USING (public.is_admin() OR public.is_teacher());
CREATE POLICY "Admins can add class curricula" ON public.class_subjects FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins can update class curricula" ON public.class_subjects FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins can remove class curricula" ON public.class_subjects FOR DELETE TO authenticated USING (public.is_admin());

ALTER FUNCTION public.set_class_curricula(uuid[], uuid[]) SECURITY INVOKER;
REVOKE ALL ON FUNCTION public.set_class_curricula(uuid[], uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_class_curricula(uuid[], uuid[]) TO authenticated, service_role;

CREATE INDEX IF NOT EXISTS class_subjects_created_by_idx ON public.class_subjects(created_by);