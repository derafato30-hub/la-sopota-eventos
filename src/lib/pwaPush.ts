import { getOpsBasePath } from './env';
import { isSupabaseConfigured, supabase } from './supabase';

export async function registerPwaServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch {
    return null;
  }
}

/**
 * Inyecta dinámicamente un manifest privado SOLO cuando el usuario entra al Pilar 3,
 * logrando que al instalar la PWA en el celular del dueño abra directo "La Sopota Ops"
 * sin exponer la ruta privada en /manifest.webmanifest público.
 */
export function injectOpsManifest(): () => void {
  if (typeof document === 'undefined') return () => {};
  const opsBase = getOpsBasePath() || '/';

  const opsManifest = {
    name: 'La Sopota Ops — Gestión Interna',
    short_name: 'La Sopota Ops',
    description: 'Panel privado de pedidos, cocina KDS, finanzas y cotizaciones de La Sopota Eventos.',
    start_url: `${window.location.origin}${opsBase}`,
    scope: `${window.location.origin}/`,
    display: 'standalone',
    background_color: '#141311',
    theme_color: '#D4AF37',
    icons: [
      {
        src: `${window.location.origin}/icons/icon.svg`,
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any maskable',
      },
    ],
  };

  const blob = new Blob([JSON.stringify(opsManifest)], { type: 'application/manifest+json' });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  const previousHref = link?.getAttribute('href') ?? '/manifest.webmanifest';

  if (link) {
    link.setAttribute('href', blobUrl);
  }

  return () => {
    URL.revokeObjectURL(blobUrl);
    if (link) link.setAttribute('href', previousHref);
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isRunningAsInstalledPwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export async function enableWebPushForUser(
  userId: string,
): Promise<{ ok: boolean; status: string }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, status: 'Este navegador no soporta notificaciones Push.' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { ok: false, status: 'Permiso de notificaciones denegado en el navegador.' };
  }

  const reg = await registerPwaServiceWorker();
  const vapidPublicKey = (import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '').toString().trim();

  if (reg && 'pushManager' in reg && vapidPublicKey && isSupabaseConfigured && supabase) {
    try {
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
      });
      const json = sub.toJSON();
      await supabase.from('push_subscriptions').upsert(
        {
          user_id: userId,
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh ?? '',
          auth_key: json.keys?.auth ?? '',
          device_label: navigator.userAgent.slice(0, 80),
          is_active: true,
        },
        { onConflict: 'endpoint' },
      );
      return { ok: true, status: '¡Suscripción Web Push VAPID activada y vinculada en Supabase!' };
    } catch {
      return {
        ok: true,
        status: 'Permiso concedido en el dispositivo (verifica VITE_VAPID_PUBLIC_KEY para push en segundo plano).',
      };
    }
  }

  return {
    ok: true,
    status: '¡Notificaciones locales activadas! Al configurar VITE_VAPID_PUBLIC_KEY recibirás alertas incluso con la app cerrada.',
  };
}

export async function sendLocalTestNotification(title: string, body: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg) {
    await reg.showNotification(title, {
      body,
      icon: '/icons/icon.svg',
      badge: '/icons/icon.svg',
      tag: 'lasopota-test',
    });
    return true;
  }

  new Notification(title, { body, icon: '/icons/icon.svg' });
  return true;
}
