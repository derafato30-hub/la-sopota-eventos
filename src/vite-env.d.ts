/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_OPS_MODE?: 'path' | 'subdomain';
  readonly VITE_ADMIN_PATH?: string;
  readonly VITE_OPS_HOST?: string;
  readonly VITE_WHATSAPP_NUMBER?: string;
  readonly VITE_VAPID_PUBLIC_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
