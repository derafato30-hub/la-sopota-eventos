import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ENV } from './env';

export const isSupabaseConfigured =
  ENV.supabaseUrl.length > 0 &&
  ENV.supabaseAnonKey.length > 0 &&
  !ENV.supabaseUrl.includes('tu-proyecto.supabase.co');

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(ENV.supabaseUrl, ENV.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
