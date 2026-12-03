-- SRN FOODSCAPE: Owner & Admin Access Control (Only 'owner' and 'admin' account types)

-- 1. Preserve the existing Owner account; if none is marked 'owner', promote the earliest created account
UPDATE public.admin_users
SET role = 'owner'
WHERE id = (
  SELECT id FROM public.admin_users ORDER BY created_at ASC LIMIT 1
)
AND NOT EXISTS (
  SELECT 1 FROM public.admin_users WHERE role = 'owner'
);

-- 2. Convert obsolete 'manager' and 'staff' roles into 'admin'
UPDATE public.admin_users
SET role = 'admin'
WHERE role IS DISTINCT FROM 'owner'
  AND role IS DISTINCT FROM 'admin';

-- 3. Replace legacy role constraint with strict ('owner', 'admin') constraint
ALTER TABLE public.admin_users DROP CONSTRAINT IF EXISTS admin_users_role_check;

ALTER TABLE public.admin_users
  ALTER COLUMN role SET DEFAULT 'admin',
  ADD CONSTRAINT admin_users_role_check CHECK (role IN ('owner', 'admin'));

-- 4. Enforce at most one Owner account at the database level
CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_users_single_owner
  ON public.admin_users (role)
  WHERE role = 'owner';

-- 5. Add optional mobile column for admin team profiles
ALTER TABLE public.admin_users
  ADD COLUMN IF NOT EXISTS mobile TEXT;
