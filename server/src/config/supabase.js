import { createClient } from '@supabase/supabase-js';
import { getEnv } from './env.js';

let cachedAdminClient = null;

export function getSupabaseAdmin() {
  if (cachedAdminClient) return cachedAdminClient;

  const { supabaseUrl, supabaseServiceRoleKey } = getEnv();
  if (!supabaseUrl || !supabaseServiceRoleKey) {
    throw new Error(
      'Supabase server credentials (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) are not configured.'
    );
  }

  cachedAdminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return cachedAdminClient;
}
