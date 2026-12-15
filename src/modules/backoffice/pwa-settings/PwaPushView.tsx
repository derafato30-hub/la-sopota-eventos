import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Download,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  CalendarClock,
  Share,
} from 'lucide-react';
import {
  enableWebPushForUser,
  isIosDevice,
  isRunningAsInstalledPwa,
  sendLocalTestNotification,
} from '@/lib/pwaPush';
import { formatLempiras } from '@/lib/pricing';
import { useAuth } from '../auth/AuthContext';
import { useOpsStore } from '../store/opsStore';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const PREFS_KEY = 'lasopota_push_prefs_v1';

interface AlertPrefs {
  newOrder: boolean;
  clientInterest: boolean;
  reminder72h: boolean;
  reminder24h: boolean;
  morningSummary7am: boolean;
}

const DEFAULT_PREFS: AlertPrefs = {
  newOrder: true,
  clientInterest: true,
  reminder72h: true,
  reminder24h: true,
  morningSummary7am: true,
};

export function PwaPushView() {
  const { user } = useAuth();
  const orders = useOpsStore((s) => s.orders);

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(() => isRunningAsInstalledPwa());
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default',
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [prefs, setPrefs] = useState<AlertPrefs>(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      return raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<AlertPrefs>) } : DEFAULT_PREFS;
    } catch {
      return DEFAULT_PREFS;
    }
  });

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', () => setInstalled(true));
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const updatePref = (key: keyof AlertPrefs) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstalled(true);
      setInstallPrompt(null);
    }
  };

  const handleEnablePush = async () => {
    const res = await enableWebPushForUser(user?.id ?? 'admin');
    setStatusMessage(res.status);
    if (typeof Notification !== 'undefined') {
      setPermission(Notification.permission);
    }
  };

  const handleTestNotification = async () => {
    if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      await handleEnablePush();
    }
    const ok = await sendLocalTestNotification(
      '🔔 Nuevo Pedido #LSP-2026-0042 — La Sopota Ops',
      'Combo Tradición Hondureña (24 Dic · 15:00) — Toca para revisar disponibilidad.',
    );
    setStatusMessage(
      ok
        ? '¡Notificación de prueba enviada! Deberías verla en la esquina de tu pantalla o barra de tu celular.'
        : 'Primero permite las notificaciones en tu navegador para probar alertas.',
    );
  };

  const upcomingEvents = useMemo(() => {
    return orders
      .filter((o) => o.status !== 'denied' && o.status !== 'cancelled' && o.status !== 'delivered')
      .sort((a, b) => `${a.eventDate} ${a.eventTime}`.localeCompare(`${b.eventDate} ${b.eventTime}`))
      .slice(0, 6);
  }, [orders]);

  const ios = isIosDevice();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold">
          App Móvil Instalable (PWA) y Notificaciones Push
        </h1>
        <p className="text-xs text-[#A69F92] mt-0.5">
          Instala <strong>La Sopota Ops</strong> en tu celular o computadora para recibir alertas al instante de nuevos pedidos, intereses y eventos cercanos.
        </p>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-4 py-3 text-xs sm:text-sm text-[#F7F5F0]">
          {statusMessage}
        </div>
      )}

      {/* Tarjetas de Instalación PWA y Activación Push */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-white/10 bg-[#1E1C19] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center">
                <Smartphone className="w-5 h-5 text-[#D4AF37]" />
              </div>
              <div>
                <h2 className="font-serif text-lg font-semibold">Instalar como App (PWA)</h2>
                <p className="text-xs text-[#A69F92]">
                  {installed
                    ? 'Ya estás usando la app instalada.'
                    : 'Abre tu panel privado en pantalla completa directo desde tu inicio.'}
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                installed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-[#A69F92]'
              }`}
            >
              {installed ? 'Instalada' : 'En Navegador'}
            </span>
          </div>

          {installPrompt && !installed && (
            <button
              type="button"
              onClick={handleInstallPwa}
              className="w-full rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-extrabold py-3 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Instalar "La Sopota Ops" en este Dispositivo
            </button>
          )}

          {/* Guía visual Android / iPhone (iOS 16.4+) */}
          <div className="rounded-xl bg-[#141311] border border-white/10 p-3.5 text-xs text-[#A69F92] space-y-2">
            <p className="font-semibold text-[#F7F5F0] flex items-center gap-1.5">
              <Share className="w-3.5 h-3.5 text-[#D4AF37]" />
              {ios ? 'Cómo instalar en tu iPhone / iPad (Requerido para Push):' : 'Cómo instalar manualmente:'}
            </p>
            <ol className="list-decimal pl-4 space-y-1">
              <li>
                <strong>iPhone (Safari):</strong> Toca el ícono <em>Compartir</em> →{' '}
                <em>"Añadir a pantalla de inicio"</em> y ábrela desde el ícono nuevo.
              </li>
              <li>
                <strong>Android (Chrome) / PC:</strong> Toca el menú <code>⋮</code> →{' '}
                <em>"Instalar aplicación"</em> (o el botón dorado arriba cuando aparezca).
              </li>
            </ol>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#1E1C19] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center">
                <BellRing className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h2 className="font-serif text-lg font-semibold">Notificaciones Push</h2>
                <p className="text-xs text-[#A69F92]">
                  Alertas en tiempo real de pedidos, consultas y recordatorios automáticos.
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                permission === 'granted'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : permission === 'denied'
                    ? 'bg-red-500/20 text-red-300'
                    : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {permission === 'granted'
                ? 'Activas'
                : permission === 'denied'
                  ? 'Bloqueadas'
                  : 'Pendiente'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleEnablePush}
              className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#141311] font-extrabold py-3 px-4 text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {permission === 'granted' ? 'Renovar Suscripción Push' : 'Activar Notificaciones'}
            </button>

            <button
              type="button"
              onClick={handleTestNotification}
              className="rounded-xl border border-[#D4AF37]/45 bg-[#141311] hover:bg-[#D4AF37]/15 text-[#D4AF37] font-bold py-3 px-4 text-xs sm:text-sm cursor-pointer"
            >
              Probar Alerta
            </button>
          </div>

          {permission === 'denied' && (
            <p className="text-xs text-red-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Las notificaciones fueron bloqueadas en tu navegador; actívalas desde el candado de la barra de dirección.
            </p>
          )}
        </div>
      </div>

      {/* Triggers Configurables + Eventos Próximos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-white/10 bg-[#1E1C19] p-5 space-y-3">
          <h2 className="font-serif text-lg font-semibold">Tipos de Alertas Activas</h2>
          {[
            { key: 'newOrder' as const, title: 'Nuevo Pedido Recibido', desc: 'Aviso inmediato cuando un cliente envía un pedido en Landings o Catálogo.' },
            { key: 'clientInterest' as const, title: 'Interés de Clientes / WhatsApp', desc: 'Notifica cuando un visitante solicita información o consulta fechas.' },
            { key: 'reminder72h' as const, title: 'Recordatorio 72 horas antes', desc: 'Alerta automática para compras, marinado y preparación previa.' },
            { key: 'reminder24h' as const, title: 'Recordatorio 24 horas antes + Saldos', desc: 'Avisa qué eventos son mañana y si alguno aún tiene saldo pendiente.' },
            { key: 'morningSummary7am' as const, title: 'Resumen Matutino (7:00 AM)', desc: 'Resumen diario de todos los eventos programados para hoy (pg_cron).' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#141311] p-3.5 cursor-pointer"
            >
              <div>
                <p className="text-xs sm:text-sm font-semibold">{item.title}</p>
                <p className="text-[11px] text-[#A69F92] mt-0.5">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={prefs[item.key]}
                onChange={() => updatePref(item.key)}
                className="accent-[#D4AF37] w-4 h-4 mt-1 shrink-0"
              />
            </label>
          ))}
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#1E1C19] p-5 space-y-3">
          <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#D4AF37]" />
            Radar de Eventos Cercanos
          </h2>
          {upcomingEvents.length === 0 ? (
            <p className="text-xs text-[#A69F92]">No hay eventos próximos registrados.</p>
          ) : (
            <div className="space-y-2.5">
              {upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-white/10 bg-[#141311] p-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#F7F5F0]">
                      {ev.eventDate} · {ev.eventTime} — {ev.customerName}
                    </p>
                    <p className="text-[11px] text-[#A69F92] mt-0.5">
                      #{ev.orderCode} · {ev.items.length} ítem(s)
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {ev.balanceDue > 0 ? (
                      <span className="inline-block text-[11px] font-bold text-amber-300 bg-amber-500/15 px-2.5 py-1 rounded-full tabular-nums">
                        Debe {formatLempiras(ev.balanceDue)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 bg-emerald-500/15 px-2.5 py-1 rounded-full">
                        <CheckCircle2 className="w-3 h-3" /> Pagado
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
