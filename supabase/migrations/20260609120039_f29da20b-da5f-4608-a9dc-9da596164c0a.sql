-- Super admin check function
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = auth.uid()
      AND lower(email) = 'asad1230.co@gmail.com'
  );
$$;

-- Let super admin read all profiles
CREATE POLICY "Super admin can read all profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (public.is_super_admin());

-- Let super admin read all chatbots (for per-user agent counts)
CREATE POLICY "Super admin can read all chatbots"
  ON public.chatbots FOR SELECT
  TO authenticated
  USING (public.is_super_admin());

-- Let super admin update profiles (e.g., change plan)
CREATE POLICY "Super admin can update all profiles"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());