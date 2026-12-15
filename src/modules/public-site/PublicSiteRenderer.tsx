import { Link } from 'react-router-dom';
import { ArrowRight, MessageCircle, Sparkles, Star, MapPin, Phone } from 'lucide-react';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import type { CmsSectionRecord, CmsSiteSettings } from '@/lib/cmsStore';

interface PublicSiteRendererProps {
  settings: CmsSiteSettings;
  sections: CmsSectionRecord[];
  previewMode?: 'published' | 'draft';
  isEmbeddedPreview?: boolean;
}

function getAspectClass(aspect?: string): string {
  switch (aspect) {
    case '1:1':
      return 'aspect-square';
    case '4:5':
      return 'aspect-[4/5]';
    case '16:9':
      return 'aspect-video';
    default:
      return 'aspect-[4/3]';
  }
}

export function PublicSiteRenderer({
  settings,
  sections,
  previewMode = 'published',
  isEmbeddedPreview = false,
}: PublicSiteRendererProps) {
  const ordered = [...sections]
    .filter((s) => s.isVisible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const accent = settings.accentColor || '#D4AF37';
  const waGeneral = buildWhatsAppUrl(
    `¡Hola ${settings.brandName}! Me gustaría cotizar un evento personalizado.`,
    settings.whatsappNumber,
  );

  return (
    <div className="min-h-screen bg-[#141311] text-[#F7F5F0]">
      {/* Navegación Pública Limpia — Cero enlaces al Pilar 3 */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#141311]/92 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            to="/"
            onClick={(e) => isEmbeddedPreview && e.preventDefault()}
            className="flex items-center gap-2.5"
          >
            <span
              className="w-9 h-9 rounded-full text-[#141311] font-serif font-bold flex items-center justify-center text-sm shadow-md"
              style={{ backgroundColor: accent }}
            >
              LS
            </span>
            <div>
              <span className="font-serif font-semibold tracking-wide text-sm sm:text-base block leading-none">
                {settings.brandName.toUpperCase()}
              </span>
              <span className="text-[10px] uppercase tracking-[0.2em]" style={{ color: accent }}>
                Banquetes y Catering
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-[#F7F5F0]/80">
            <a href="#services_year_round" className="hover:text-[#D4AF37] transition">
              Servicios
            </a>
            <a href="#success_cases_gallery" className="hover:text-[#D4AF37] transition">
              Casos de Éxito
            </a>
            <Link
              to="/menus"
              onClick={(e) => isEmbeddedPreview && e.preventDefault()}
              className="hover:text-[#D4AF37] transition"
            >
              Catálogo
            </Link>
            <Link
              to="/c/navidad-2026"
              onClick={(e) => isEmbeddedPreview && e.preventDefault()}
              className="inline-flex items-center gap-1.5 rounded-full text-[#141311] font-bold px-4 py-2 text-xs transition"
              style={{ backgroundColor: accent }}
            >
              Hacer Pedido <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      {/* Renderizado Dinámico de Secciones */}
      <main>
        {ordered.map((sec) => {
          const cfg = previewMode === 'draft' ? sec.draftConfig : sec.publishedConfig;

          if (sec.sectionType === 'hero') {
            const heightCls =
              cfg.heightMode === 'compact'
                ? 'py-12 md:py-16'
                : cfg.heightMode === 'full'
                  ? 'py-20 md:py-32'
                  : 'py-16 md:py-24';
            const headlineCls =
              cfg.textSize === 'md'
                ? 'text-3xl md:text-4xl'
                : cfg.textSize === 'lg'
                  ? 'text-4xl md:text-5xl'
                  : 'text-4xl md:text-6xl';
            const overlayOpacity = Number(cfg.overlayOpacity ?? 0.65);

            return (
              <section key={sec.id} id={sec.sectionKey} className={`relative overflow-hidden ${heightCls}`}>
                <img
                  src={String(cfg.bgImageUrl ?? '/media/campana-navidad-2026.jpg')}
                  alt={String(cfg.headline ?? '')}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(90deg, rgba(20,19,17,${Math.min(0.95, overlayOpacity + 0.25)}) 0%, rgba(20,19,17,${overlayOpacity}) 55%, rgba(20,19,17,${Math.max(0.25, overlayOpacity - 0.2)}) 100%)`,
                  }}
                />
                <div className="relative max-w-6xl mx-auto px-4 sm:px-6">
                  <div className="max-w-2xl">
                    {Boolean(cfg.badge) && (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold mb-5"
                        style={{
                          borderColor: `${accent}66`,
                          backgroundColor: `${accent}1A`,
                          color: accent,
                        }}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {String(cfg.badge)}
                      </span>
                    )}
                    <h1 className={`font-serif font-semibold leading-tight ${headlineCls}`}>
                      {String(cfg.headline ?? '')}{' '}
                      <span style={{ color: accent }}>{String(cfg.highlightedText ?? '')}</span>
                    </h1>
                    <p className="text-[#F7F5F0]/85 text-base md:text-lg mt-4 leading-relaxed">
                      {String(cfg.subtitle ?? '')}
                    </p>
                    <div className="flex flex-wrap gap-3 mt-8">
                      <Link
                        to={String(cfg.primaryCtaPath ?? '/c/navidad-2026')}
                        onClick={(e) => isEmbeddedPreview && e.preventDefault()}
                        className="inline-flex items-center gap-2 rounded-xl text-[#141311] font-extrabold px-6 py-3.5 text-sm shadow-lg transition"
                        style={{ backgroundColor: accent }}
                      >
                        {String(cfg.primaryCtaLabel ?? 'Armar Mi Pedido')}
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                      <a
                        href={buildWhatsAppUrl(
                          String(cfg.secondaryWaText ?? '¡Hola La Sopota!'),
                          settings.whatsappNumber,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-[#141311]/70 hover:bg-[#141311] backdrop-blur px-6 py-3.5 text-sm font-semibold transition"
                      >
                        <MessageCircle className="w-4 h-4 text-[#22C55E]" />
                        {String(cfg.secondaryCtaLabel ?? 'Cotizar por WhatsApp')}
                      </a>
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          if (sec.sectionType === 'services_grid') {
            const cards = (cfg.cards as Array<Record<string, string>>) ?? [];
            const cols = Number(cfg.columns ?? 4);
            const gridCls =
              cols === 2
                ? 'grid-cols-1 md:grid-cols-2'
                : cols === 3
                  ? 'grid-cols-1 md:grid-cols-3'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
            return (
              <section key={sec.id} id={sec.sectionKey} className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
                <div className="mb-8">
                  <h2 className="font-serif text-3xl font-semibold">{String(cfg.title ?? '')}</h2>
                  {Boolean(cfg.subtitle) && (
                    <p className="text-sm text-[#A69F92] mt-1.5">{String(cfg.subtitle)}</p>
                  )}
                </div>
                <div className={`grid ${gridCls} gap-5`}>
                  {cards.map((card) => (
                    <Link
                      key={card.id}
                      to={card.actionPath || '/menus'}
                      onClick={(e) => isEmbeddedPreview && e.preventDefault()}
                      className="group rounded-2xl overflow-hidden border border-white/10 hover:border-[#D4AF37]/60 bg-[#1E1C19] flex flex-col transition"
                    >
                      <div className={`relative overflow-hidden ${getAspectClass(String(cfg.imageAspect ?? '4:3'))}`}>
                        <img
                          src={card.imageUrl || '/media/campana-navidad-2026.jpg'}
                          alt={card.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                        {card.badgePrice && (
                          <span
                            className="absolute top-3 left-3 text-[11px] font-extrabold text-[#141311] px-2.5 py-1 rounded-full shadow"
                            style={{ backgroundColor: accent }}
                          >
                            {card.badgePrice}
                          </span>
                        )}
                      </div>
                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <h3 className="font-serif text-lg font-semibold">{card.title}</h3>
                          <p className="text-xs text-[#A69F92] mt-1.5 leading-relaxed">{card.description}</p>
                        </div>
                        <span
                          className="mt-4 text-xs font-bold inline-flex items-center gap-1"
                          style={{ color: accent }}
                        >
                          Ver opciones <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          }

          if (sec.sectionType === 'campaign_banner' || sec.sectionType === 'media_text') {
            const imgLeft = cfg.layout === 'image-left' || cfg.imagePosition === 'left';
            return (
              <section key={sec.id} id={sec.sectionKey} className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
                <div className="rounded-3xl overflow-hidden border border-[#D4AF37]/30 bg-gradient-to-br from-[#1E1C19] to-[#282520] grid md:grid-cols-12 items-center">
                  <div className={`md:col-span-6 p-7 sm:p-10 space-y-4 ${imgLeft ? 'md:order-2' : ''}`}>
                    {Boolean(cfg.badge) && (
                      <span
                        className="inline-block text-[11px] uppercase tracking-[0.2em] font-bold"
                        style={{ color: accent }}
                      >
                        {String(cfg.badge)}
                      </span>
                    )}
                    <h2 className="font-serif text-2xl sm:text-3xl font-semibold leading-tight">
                      {String(cfg.title ?? '')}
                    </h2>
                    <p className="text-sm text-[#A69F92] leading-relaxed">
                      {String(cfg.description ?? cfg.body ?? '')}
                    </p>
                    <Link
                      to={String(cfg.targetPath ?? '/menus')}
                      onClick={(e) => isEmbeddedPreview && e.preventDefault()}
                      className="inline-flex items-center gap-2 rounded-xl text-[#141311] font-extrabold px-5 py-3 text-sm transition"
                      style={{ backgroundColor: accent }}
                    >
                      {String(cfg.ctaLabel ?? 'Ver Catálogo')}
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                  <div className={`md:col-span-6 h-full ${imgLeft ? 'md:order-1' : ''}`}>
                    <img
                      src={String(cfg.imageUrl ?? '/media/boquitas-navidenas.jpg')}
                      alt={String(cfg.title ?? '')}
                      className="w-full h-72 md:h-full object-cover"
                    />
                  </div>
                </div>
              </section>
            );
          }

          if (sec.sectionType === 'success_cases') {
            const items = (cfg.items as Array<Record<string, unknown>>) ?? [];
            const cols = Number(cfg.columns ?? 3);
            const gridCls =
              cols === 2
                ? 'grid-cols-1 md:grid-cols-2'
                : cols === 4
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                  : 'grid-cols-1 md:grid-cols-3';

            return (
              <section key={sec.id} id={sec.sectionKey} className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
                <div className="mb-8">
                  <span className="text-xs uppercase tracking-[0.2em] font-bold" style={{ color: accent }}>
                    Galería Real
                  </span>
                  <h2 className="font-serif text-3xl font-semibold mt-1">{String(cfg.title ?? '')}</h2>
                  {Boolean(cfg.subtitle) && (
                    <p className="text-sm text-[#A69F92] mt-1.5">{String(cfg.subtitle)}</p>
                  )}
                </div>

                <div className={`grid ${gridCls} gap-5`}>
                  {items.map((item) => (
                    <div
                      key={String(item.id)}
                      className="rounded-2xl overflow-hidden border border-white/10 bg-[#1E1C19]"
                    >
                      <div className={`relative ${getAspectClass(String(cfg.imageAspect ?? '4:3'))}`}>
                        <img
                          src={String(item.imageUrl ?? '/media/campana-navidad-2026.jpg')}
                          alt={String(item.title ?? '')}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-3 left-3 text-[11px] font-semibold bg-[#141311]/85 backdrop-blur border border-white/15 px-2.5 py-1 rounded-full">
                          {String(item.eventType ?? 'Evento')} · {String(item.guestCount ?? 20)} personas
                        </span>
                      </div>
                      <div className="p-5">
                        <h3 className="font-serif text-lg font-semibold">{String(item.title ?? '')}</h3>
                        {Boolean(item.quoteText) && (
                          <p className="text-xs italic text-[#A69F92] mt-1.5">“{String(item.quoteText)}”</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (sec.sectionType === 'testimonials') {
            const items = (cfg.items as Array<Record<string, unknown>>) ?? [];
            return (
              <section key={sec.id} id={sec.sectionKey} className="bg-[#181613] border-y border-white/5 py-16">
                <div className="max-w-6xl mx-auto px-4 sm:px-6">
                  <h2 className="font-serif text-3xl font-semibold text-center mb-10">
                    {String(cfg.title ?? 'Testimonios')}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {items.map((tst) => (
                      <div
                        key={String(tst.id)}
                        className="rounded-2xl border border-white/10 bg-[#1E1C19] p-6 space-y-3"
                      >
                        <div className="flex gap-1">
                          {Array.from({ length: Number(tst.rating ?? 5) }).map((_, i) => (
                            <Star key={i} className="w-4 h-4 fill-[#D4AF37] text-[#D4AF37]" />
                          ))}
                        </div>
                        <p className="text-sm text-[#F7F5F0]/90 italic leading-relaxed">
                          “{String(tst.quote ?? '')}”
                        </p>
                        <div className="pt-2 border-t border-white/10">
                          <p className="text-sm font-semibold">{String(tst.authorName ?? '')}</p>
                          <p className="text-xs text-[#A69F92]">{String(tst.eventLabel ?? '')}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            );
          }

          if (sec.sectionType === 'how_it_works') {
            const steps = (cfg.steps as Array<Record<string, string>>) ?? [];
            return (
              <section key={sec.id} id={sec.sectionKey} className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
                <h2 className="font-serif text-3xl font-semibold text-center mb-10">
                  {String(cfg.title ?? 'Cómo Funciona')}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {steps.map((st) => (
                    <div
                      key={st.num}
                      className="rounded-2xl border border-white/10 bg-[#1E1C19] p-6 space-y-2.5"
                    >
                      <span className="font-serif text-3xl font-bold" style={{ color: accent }}>
                        {st.num}
                      </span>
                      <h3 className="font-semibold text-base">{st.title}</h3>
                      <p className="text-xs sm:text-sm text-[#A69F92] leading-relaxed">{st.text}</p>
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          return null;
        })}
      </main>

      {/* Footer Limpio — Cero enlaces administrativos */}
      <footer className="border-t border-[#D4AF37]/25 bg-[#11100E] py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A69F92]">
          <div className="space-y-1 text-center sm:text-left">
            <p className="font-serif text-base font-semibold text-[#F7F5F0]">{settings.brandName}</p>
            <p className="inline-flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" /> {settings.cityLocation}
              </span>
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-[#D4AF37]" /> {settings.whatsappDisplay}
              </span>
            </p>
          </div>
          <p className="font-bold tracking-widest uppercase" style={{ color: accent }}>
            {settings.footerSlogan}
          </p>
        </div>
      </footer>

      {/* Botón flotante discreto de WhatsApp (solo fuera de vista previa embebida) */}
      {!isEmbeddedPreview && (
        <a
          href={waGeneral}
          target="_blank"
          rel="noreferrer"
          aria-label="Escribir por WhatsApp"
          className="fixed bottom-5 right-5 z-40 rounded-full bg-[#22C55E] hover:bg-[#16A34A] text-[#141311] font-extrabold px-4 py-3 shadow-2xl inline-flex items-center gap-2 text-xs sm:text-sm transition"
        >
          <MessageCircle className="w-5 h-5" />
          <span className="hidden sm:inline">Cotizar Evento</span>
        </a>
      )}
    </div>
  );
}
