import { useEffect, useState } from 'react';
import {
  CalendarDays,
  ChefHat,
  FileText,
  Wallet,
  LayoutGrid,
  Paintbrush,
  Shield,
  BellRing,
  LogOut,
  FlaskConical,
  Menu,
  X,
} from 'lucide-react';
import type { PermissionCode } from '@/types/domain';
import { injectOpsManifest } from '@/lib/pwaPush';
import { supabase } from '@/lib/supabase';
import { useCmsStore } from '@/lib/cmsStore';
import { useDynamicCatalogStore } from '@/lib/dynamicCatalogStore';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { OpsLoginPage } from './auth/OpsLoginPage';
import { OrdersAgendaView } from './orders-agenda/OrdersAgendaView';
import { KdsBoardView } from './kds/KdsBoardView';
import { FinanceView } from './finance/FinanceView';
import { QuotesView } from './quotes/QuotesView';
import { CatalogAdminView } from './catalog-admin/CatalogAdminView';
import { CmsEditorView } from './cms-editor/CmsEditorView';
import { PwaPushView } from './pwa-settings/PwaPushView';
import { OnboardingGuide } from './onboarding/OnboardingGuide';
import { HelpAssistantWidget } from './assistant/HelpAssistantWidget';
import { useOpsStore } from './store/opsStore';

type OpsTab =
  | 'orders'
  | 'kds'
  | 'finance'
  | 'quotes'
  | 'catalog'
  | 'cms'
  | 'pwa'
  | 'rbac';

interface NavItem {
  id: OpsTab;
  label: string;
  icon: typeof CalendarDays;
  permission: PermissionCode;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'orders', label: 'Pedidos y Agenda', icon: CalendarDays, permission: 'orders:view' },
  { id: 'kds', label: 'Cocina KDS (Bandejas)', icon: ChefHat, permission: 'kds:view_production' },
  { id: 'finance', label: 'Finanzas y Reportes', icon: Wallet, permission: 'finance:view_payments' },
  { id: 'quotes', label: 'Cotizaciones PDF', icon: FileText, permission: 'quotes:view_create' },
  { id: 'catalog', label: 'Catálogo y Landings', icon: LayoutGrid, permission: 'catalog:edit_items' },
  { id: 'cms', label: 'Editor Web (Shopify)', icon: Paintbrush, permission: 'cms:edit_draft' },
  { id: 'pwa', label: 'App PWA y Alertas Push', icon: BellRing, permission: 'orders:view' },
  { id: 'rbac', label: 'Roles y Permisos', icon: Shield, permission: 'users:manage_roles' },
];

function OpsWorkspace() {
  const { user, loading, hasPermission, signOut } = useAuth();
  const syncFromStorage = useOpsStore((s) => s.syncFromStorage);

  const [activeTab, setActiveTab] = useState<OpsTab>('orders');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [spotlightBanner, setSpotlightBanner] = useState<string | null>(null);

  const navigateWithGuidance = (tab: OpsTab, message?: string) => {
    setActiveTab(tab);
    if (message) {
      setSpotlightBanner(message);
    }
  };

  // Garantiza noindex/nofollow, inyecta manifest PWA privado de Ops y sincroniza pedidos nuevos
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    const cleanupManifest = injectOpsManifest();
    syncFromStorage();
    const syncOps = () => {
      void useOpsStore.getState().syncFromSupabase();
    };
    if (user) {
      syncOps();
      void useCmsStore.getState().syncFromSupabase(true);
      void useDynamicCatalogStore.getState().syncFromSupabase();
    }

    window.addEventListener('focus', syncOps);
    const channel =
      user && supabase
        ? supabase
            .channel('ops-orders-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, syncOps)
            .subscribe()
        : null;

    return () => {
      document.head.removeChild(meta);
      cleanupManifest();
      window.removeEventListener('focus', syncOps);
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [syncFromStorage, user]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#141311] flex items-center justify-center text-[#D4AF37] text-sm">
        Cargando sistema privado...
      </div>
    );
  }

  if (!user) {
    return <OpsLoginPage />;
  }

  const allowedNav = NAV_ITEMS.filter((item) => hasPermission(item.permission));

  return (
    <div className="min-h-screen bg-[#141311] text-[#F7F5F0] flex flex-col">
      {user.isSandboxAccount && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-1.5 text-xs text-amber-200 flex items-center justify-center gap-2">
          <FlaskConical className="w-3.5 h-3.5 text-amber-400" />
          <span>
            <strong>Entorno de Pruebas (Cuenta Desarrollador)</strong> — Los pedidos de prueba están aislados de la operación real.
          </span>
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        {/* Sidebar Desktop */}
        <aside className="hidden lg:flex w-64 shrink-0 border-r border-white/10 bg-[#181613] flex-col justify-between p-4">
          <div className="space-y-6">
            <div className="px-2 pt-1">
              <span className="inline-block rounded-lg bg-[#D4AF37] text-[#141311] font-extrabold text-xs tracking-wider px-2.5 py-1">
                LA SOPOTA OPS
              </span>
              <p className="text-[11px] text-[#A69F92] mt-1.5">Sistema Reservado · Pilar 3</p>
            </div>

            <nav className="space-y-1">
              {allowedNav.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full rounded-xl px-3 py-2.5 text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                      active
                        ? 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/35'
                        : 'text-[#F7F5F0]/75 hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {item.badge && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[#A69F92]">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="border-t border-white/10 pt-4 space-y-3">
            <OnboardingGuide
              userId={user.id}
              initiallyCompleted={user.onboardingCompleted}
              onNavigateTab={(tab, msg) => navigateWithGuidance(tab, msg)}
            />
            <div className="px-2">
              <p className="text-xs font-semibold truncate">{user.fullName}</p>
              <p className="text-[11px] text-[#A69F92] truncate">
                {user.roleName} · {user.permissions.length} permisos
              </p>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="w-full rounded-xl border border-white/10 bg-[#1E1C19] hover:border-red-400/50 py-2 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Cerrar Sesión
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Mobile Top Bar */}
          <header className="lg:hidden border-b border-white/10 bg-[#181613] px-4 h-14 flex items-center justify-between">
            <span className="rounded-lg bg-[#D4AF37] text-[#141311] font-extrabold text-xs px-2.5 py-1">
              LA SOPOTA OPS
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="p-2 rounded-lg bg-white/5 text-[#F7F5F0]"
              aria-label="Menú"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </header>

          {mobileMenuOpen && (
            <div className="lg:hidden border-b border-white/10 bg-[#1E1C19] p-3 space-y-1">
              {allowedNav.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full rounded-xl px-3 py-2.5 text-xs font-semibold flex items-center justify-between ${
                      activeTab === item.id ? 'bg-[#D4AF37]/20 text-[#D4AF37]' : 'text-[#F7F5F0]/80'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="w-4 h-4" /> {item.label}
                    </span>
                    {item.badge && <span className="text-[10px] text-[#A69F92]">{item.badge}</span>}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={signOut}
                className="w-full rounded-xl border border-white/10 py-2 text-xs font-semibold text-red-300 mt-2"
              >
                Cerrar Sesión
              </button>
            </div>
          )}

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
            {spotlightBanner && (
              <div className="mb-5 rounded-2xl border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-4 py-3 text-xs sm:text-sm text-[#F7F5F0] flex items-center justify-between gap-3">
                <span>
                  <strong className="text-[#D4AF37]">Guía Activa:</strong> {spotlightBanner}
                </span>
                <button
                  type="button"
                  onClick={() => setSpotlightBanner(null)}
                  className="text-xs text-[#D4AF37] hover:underline shrink-0 cursor-pointer"
                >
                  Entendido ×
                </button>
              </div>
            )}
            {activeTab === 'orders' && <OrdersAgendaView />}
            {activeTab === 'kds' && <KdsBoardView />}
            {activeTab === 'finance' && <FinanceView />}
            {activeTab === 'quotes' && <QuotesView />}
            {activeTab === 'catalog' && <CatalogAdminView />}
            {activeTab === 'cms' && <CmsEditorView />}
            {activeTab === 'pwa' && <PwaPushView />}
            {activeTab === 'rbac' && (
              <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#1E1C19] p-6 space-y-4">
                <h1 className="font-serif text-2xl font-semibold">Roles y Permisos Granulares (RBAC)</h1>
                <p className="text-xs text-[#A69F92]">
                  Tu cuenta actual ({user.email}) tiene el rol <strong>{user.roleName}</strong> con{' '}
                  <strong>{user.permissions.length} permisos</strong> activos en PostgreSQL RLS.
                </p>
                <div className="flex flex-wrap gap-2">
                  {user.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="text-[11px] font-mono bg-[#141311] border border-[#D4AF37]/30 text-[#D4AF37] px-2.5 py-1 rounded-lg"
                    >
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </main>

          <HelpAssistantWidget
            currentTab={activeTab}
            onNavigateWithSpotlight={(tab, msg) => navigateWithGuidance(tab, msg)}
          />
        </div>
      </div>
    </div>
  );
}

export default function BackofficeApp() {
  return (
    <AuthProvider>
      <OpsWorkspace />
    </AuthProvider>
  );
}
