import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

/**
 * Creates a privileged Supabase client using SUPABASE_SERVICE_ROLE_KEY.
 * MUST ONLY be called inside trusted Edge Functions.
 */
export function createServiceClient() {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) {
    throw new Error('Supabase server environment variables are missing.');
  }
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
