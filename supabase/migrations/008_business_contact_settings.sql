-- SRN FOODSCAPE: Business Contact Details in existing business_settings table

ALTER TABLE public.business_settings
  ADD COLUMN IF NOT EXISTS contact_number TEXT NOT NULL DEFAULT '9000000000',
  ADD COLUMN IF NOT EXISTS secondary_contact_number TEXT,
  ADD COLUMN IF NOT EXISTS is_demo_contact BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE public.business_settings
SET
  contact_number = COALESCE(NULLIF(contact_number, ''), '9000000000'),
  is_demo_contact = COALESCE(is_demo_contact, TRUE)
WHERE id = 'default';
