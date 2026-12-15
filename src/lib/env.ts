export type OpsMode = 'path' | 'subdomain';

const rawOpsMode = (import.meta.env.VITE_OPS_MODE ?? 'path').toString().toLowerCase();

export const ENV = {
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL ?? '').toString().trim(),
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').toString().trim(),
  opsMode: (rawOpsMode === 'subdomain' ? 'subdomain' : 'path') as OpsMode,
  adminPath: (import.meta.env.VITE_ADMIN_PATH ?? 'ops-sopota-interno')
    .toString()
    .replace(/^\/+|\/+$/g, ''),
  opsHost: (import.meta.env.VITE_OPS_HOST ?? 'ops.lasopotaeventos.com').toString().toLowerCase(),
  whatsappNumber: (import.meta.env.VITE_WHATSAPP_NUMBER ?? '50498087101').toString().replace(/\D/g, ''),
} as const;

export function isOpsSubdomain(hostname?: string): boolean {
  if (ENV.opsMode !== 'subdomain') return false;
  const currentHost = (hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')).toLowerCase();
  return currentHost === ENV.opsHost;
}

export function getOpsBasePath(hostname?: string): string {
  if (isOpsSubdomain(hostname)) return '';
  return `/${ENV.adminPath}`;
}
