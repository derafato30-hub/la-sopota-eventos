import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Sparkles, UtensilsCrossed } from 'lucide-react';
import { OFFICIAL_MENUS } from '@/data/fullCatalogData';
import { useDynamicCatalogStore } from '@/lib/dynamicCatalogStore';
import { ChristmasMenuView } from './components/ChristmasMenuView';
import { CorporateBuilderView } from './components/CorporateBuilderView';
import { CasualEventsView } from './components/CasualEventsView';
import { BoquitasSelector } from './components/BoquitasSelector';
import { CheckoutDrawer } from './components/CheckoutDrawer';

interface OrderingPageProps {
  mode: 'landing' | 'catalog';
}

export function OrderingPage({ mode }: OrderingPageProps) {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { landings, rulesByMenu } = useDynamicCatalogStore();

  const landing =
    mode === 'landing' && slug
      ? landings.find((l) => l.slug === slug && l.isActive)
      : undefined;
  const activeMenuSlug =
    mode === 'landing'
      ? (landing?.menuSlug ?? 'navidad-2026')
      : (searchParams.get('tab') ?? 'navidad-2026');

  const activeMenu =
    OFFICIAL_MENUS.find((m) => m.slug === activeMenuSlug) ?? OFFICIAL_MENUS[0];
  const dynamicRule = rulesByMenu[activeMenu.slug] ?? activeMenu.rules;

  const utm = useMemo(() => {
    const map: Record<string, string> = {};
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
      const val = searchParams.get(key);
      if (val) map[key] = val;
    }
    return map;
  }, [searchParams]);

  return (
    <div className="min-h-screen bg-[#141311] text-[#F7F5F0] pb-28">
      {/* Encabezado: Modo Landing (sin distracciones) vs Modo Catálogo (con retorno a inicio) */}
      <header className="sticky top-0 z-30 border-b border-[#D4AF37]/20 bg-[#141311]/85 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {mode === 'catalog' && (
              <Link
                to="/"
                className="oneui-press p-2 rounded-2xl bg-white/5 hover:bg-white/10 text-[#A69F92] hover:text-[#D4AF37] transition"
                aria-label="Volver al inicio"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
            )}
            <Link to="/" className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-[#D4AF37] text-[#141311] font-serif font-bold flex items-center justify-center text-xs">
                LS
              </span>
              <div>
                <span className="font-serif font-semibold text-sm sm:text-base block leading-none">
                  LA SOPOTA
                </span>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#D4AF37]">
                  {mode === 'landing' ? landing?.title ?? 'Pedidos' : 'Catálogo de Eventos'}
                </span>
              </div>
            </Link>
          </div>

          {mode === 'landing' && (
            <Link
              to="/menus"
              className="text-xs text-[#A69F92] hover:text-[#D4AF37] transition inline-flex items-center gap-1"
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              Ver otros menús
            </Link>
          )}
        </div>
      </header>

      {/* Hero compacto de campaña en modo Landing */}
      {mode === 'landing' && landing && (
        <section className="relative border-b border-[#D4AF37]/20 overflow-hidden">
          <div className="max-w-5xl mx-auto px-4 py-8 sm:py-10 grid md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/35 px-3 py-1 text-[11px] font-semibold text-[#D4AF37] mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                {landing.title}
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold leading-tight">
                {landing.headline}
              </h1>
              <p className="text-sm sm:text-base text-[#A69F92] mt-2.5 leading-relaxed">
                {landing.subtitle}
              </p>
            </div>
            <div className="md:col-span-5">
              <img
                src={landing.heroImageUrl}
                alt={landing.title}
                className="w-full h-48 sm:h-56 object-cover rounded-2xl border border-[#D4AF37]/30 shadow-xl"
              />
            </div>
          </div>
        </section>
      )}

      {/* Selector de los 4 Menús en Modo Catálogo */}
      {mode === 'catalog' && (
        <div className="border-b border-white/10 bg-[#1E1C19]/60">
          <div className="max-w-5xl mx-auto px-4 py-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {OFFICIAL_MENUS.map((menu) => {
                const active = menu.slug === activeMenu.slug;
                return (
                  <button
                    key={menu.slug}
                    type="button"
                    onClick={() => setSearchParams({ tab: menu.slug })}
                    className={`shrink-0 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold border transition cursor-pointer flex items-center gap-2 ${
                      active
                        ? 'bg-[#D4AF37] text-[#141311] border-[#D4AF37]'
                        : 'bg-[#141311] text-[#F7F5F0]/80 border-white/10 hover:border-[#D4AF37]/40'
                    }`}
                  >
                    <span>{menu.shortName}</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full ${
                        active ? 'bg-[#141311]/20 text-[#141311]' : 'bg-[#D4AF37]/15 text-[#D4AF37]'
                      }`}
                    >
                      {menu.badgeText}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Cuerpo del Configurador Activo */}
      <main className="max-w-5xl mx-auto px-4 py-6 sm:py-8">
        {activeMenu.slug === 'navidad-2026' && <ChristmasMenuView />}
        {activeMenu.slug === 'corporativos' && (
          <CorporateBuilderView minGuests={dynamicRule.minQuantity} />
        )}
        {activeMenu.slug === 'eventos-casuales' && (
          <CasualEventsView onsiteThreshold={dynamicRule.onsiteThresholdQty ?? 25} />
        )}
        {activeMenu.slug === 'boquitas-navidenas' && (
          <BoquitasSelector minUnits={dynamicRule.minQuantity} />
        )}
      </main>

      {/* Carrito Sticky Móvil + Checkout Drawer + Confirmación WhatsApp */}
      <CheckoutDrawer sourceLandingSlug={landing?.slug} utm={utm} />
    </div>
  );
}
