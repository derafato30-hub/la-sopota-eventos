import { useState, type FormEvent } from 'react';
import {
  Tag,
  Sliders,
  Megaphone,
  Copy,
  Check,
  Plus,
  RotateCcw,
  ExternalLink,
} from 'lucide-react';
import { OFFICIAL_MENUS } from '@/data/fullCatalogData';
import { useDynamicCatalogStore } from '@/lib/dynamicCatalogStore';
import { Can } from '../auth/Can';

type AdminCatalogTab = 'products' | 'rules' | 'landings';

export function CatalogAdminView() {
  const {
    products,
    rulesByMenu,
    landings,
    updateProduct,
    updateSalesRule,
    upsertLanding,
    toggleLandingActive,
    resetToOfficialDefaults,
  } = useDynamicCatalogStore();

  const [tab, setTab] = useState<AdminCatalogTab>('products');
  const [menuFilter, setMenuFilter] = useState<string>('navidad-2026');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Formulario nueva landing
  const [newSlug, setNewSlug] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newHeadline, setNewHeadline] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newMenuSlug, setNewMenuSlug] = useState('navidad-2026');

  const filteredProducts = products.filter((p) => p.menuSlug === menuFilter);

  const copyLink = async (key: string, url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
  };

  const handleCreateLanding = (e: FormEvent) => {
    e.preventDefault();
    if (!newSlug.trim() || !newTitle.trim() || !newHeadline.trim()) return;
    upsertLanding({
      slug: newSlug.trim(),
      title: newTitle.trim(),
      headline: newHeadline.trim(),
      subtitle: newSubtitle.trim() || 'Haz tu pedido en línea con confirmación rápida por WhatsApp.',
      heroImageUrl:
        newMenuSlug === 'boquitas-navidenas' || newMenuSlug === 'eventos-casuales'
          ? '/media/boquitas-navidenas.jpg'
          : '/media/campana-navidad-2026.jpg',
      ctaLabel: 'Armar Mi Pedido',
      menuSlug: newMenuSlug,
      isActive: true,
    });
    setNewSlug('');
    setNewTitle('');
    setNewHeadline('');
    setNewSubtitle('');
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lasopotaeventos.com';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold">
            Catálogos, Reglas de Venta y Landings (Estilo Shopify)
          </h1>
          <p className="text-xs text-[#A69F92] mt-0.5">
            Todo cambio de precio, mínimo o campaña se refleja inmediatamente en la web pública sin tocar código.
          </p>
        </div>

        <button
          type="button"
          onClick={resetToOfficialDefaults}
          className="rounded-xl border border-white/15 bg-[#1E1C19] hover:border-[#D4AF37]/50 px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#D4AF37]" />
          Restaurar Valores Oficiales
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'products' as const, label: 'Precios y Platillos', icon: Tag },
          { id: 'rules' as const, label: 'Reglas de Venta (Mínimos y Umbrales)', icon: Sliders },
          { id: 'landings' as const, label: 'Landings de Campaña (/c/...)', icon: Megaphone },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold border inline-flex items-center gap-2 transition cursor-pointer ${
              tab === id
                ? 'bg-[#D4AF37] text-[#141311] border-[#D4AF37]'
                : 'bg-[#1E1C19] text-[#F7F5F0]/80 border-white/10 hover:border-[#D4AF37]/40'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: PRECIOS Y PLATILLOS */}
      {tab === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {OFFICIAL_MENUS.map((m) => (
              <button
                key={m.slug}
                type="button"
                onClick={() => setMenuFilter(m.slug)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                  menuFilter === m.slug
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                    : 'border-white/10 bg-[#1E1C19] text-[#A69F92]'
                }`}
              >
                {m.shortName}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#1E1C19] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#141311] text-[#A69F92] border-b border-white/10">
                  <tr>
                    <th className="py-3 px-4">Platillo / Sección</th>
                    <th className="py-3 px-3 w-36">Precio Tachado</th>
                    <th className="py-3 px-3 w-36">Precio Oficial (L.)</th>
                    <th className="py-3 px-4 text-right w-32">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredProducts.map((prod) => (
                    <tr key={prod.sku} className={!prod.isAvailable ? 'opacity-50' : ''}>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={prod.name}
                          onChange={(e) => updateProduct(prod.sku, { name: e.target.value })}
                          className="w-full bg-transparent font-semibold text-[#F7F5F0] focus:bg-[#141311] rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-[#D4AF37]"
                        />
                        <p className="text-[11px] text-[#A69F92] px-1.5">{prod.groupLabel}</p>
                      </td>
                      <td className="py-3 px-3">
                        <Can permission="catalog:edit_prices" fallback={<span className="text-[#A69F92]">—</span>}>
                          <input
                            type="number"
                            min={0}
                            value={prod.compareAtPrice ?? ''}
                            onChange={(e) =>
                              updateProduct(prod.sku, {
                                compareAtPrice: e.target.value ? Number(e.target.value) : undefined,
                              })
                            }
                            placeholder="—"
                            className="w-28 rounded-lg bg-[#141311] border border-white/10 px-2.5 py-1.5 text-xs tabular-nums text-[#A69F92]"
                          />
                        </Can>
                      </td>
                      <td className="py-3 px-3">
                        <Can permission="catalog:edit_prices" fallback={<span className="font-bold text-[#D4AF37]">L. {prod.price}</span>}>
                          <input
                            type="number"
                            min={0}
                            value={prod.price}
                            onChange={(e) =>
                              updateProduct(prod.sku, { price: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-28 rounded-lg bg-[#141311] border border-[#D4AF37]/40 px-2.5 py-1.5 text-xs font-bold text-[#D4AF37] tabular-nums"
                          />
                        </Can>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => updateProduct(prod.sku, { isAvailable: !prod.isAvailable })}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                            prod.isAvailable
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-red-500/20 text-red-300'
                          }`}
                        >
                          {prod.isAvailable ? 'Disponible' : 'Pausado'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REGLAS DE VENTA CONFIGURABLES */}
      {tab === 'rules' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {OFFICIAL_MENUS.map((menu) => {
            const rule = rulesByMenu[menu.slug];
            if (!rule) return null;
            return (
              <div
                key={menu.slug}
                className="rounded-2xl border border-white/10 bg-[#1E1C19] p-5 space-y-4"
              >
                <div>
                  <span className="text-[11px] uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
                    Reglas Activas
                  </span>
                  <h3 className="font-serif text-lg font-semibold">{menu.name}</h3>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#A69F92] mb-1">
                      Cantidad Mínima ({rule.minQuantityUnit})
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={rule.minQuantity}
                      onChange={(e) =>
                        updateSalesRule(menu.slug, {
                          minQuantity: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-sm font-bold text-[#D4AF37] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#A69F92] mb-1">
                      Aviso Anticipación (días)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rule.shortNoticeDays}
                      onChange={(e) =>
                        updateSalesRule(menu.slug, {
                          shortNoticeDays: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-sm font-bold tabular-nums"
                    />
                  </div>
                </div>

                {rule.allowOnsiteService && (
                  <div className="space-y-2.5 pt-2 border-t border-white/10">
                    <div>
                      <label className="block text-[11px] text-[#A69F92] mb-1">
                        Umbral para Preparación / Servicio en Sitio ({rule.minQuantityUnit})
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={rule.onsiteThresholdQty ?? 25}
                        onChange={(e) =>
                          updateSalesRule(menu.slug, {
                            onsiteThresholdQty: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-sm font-bold text-[#D4AF37] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#A69F92] mb-1">
                        Aviso de Costo Extra por Movilización
                      </label>
                      <input
                        type="text"
                        value={rule.onsiteMobilizationNotice ?? ''}
                        onChange={(e) =>
                          updateSalesRule(menu.slug, { onsiteMobilizationNotice: e.target.value })
                        }
                        className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                )}

                {menu.slug === 'navidad-2026' && (
                  <div className="space-y-3 pt-2 border-t border-white/10">
                    <div>
                      <label className="block text-[11px] text-[#A69F92] mb-1">
                        Modo de Guarniciones en Combos
                      </label>
                      <select
                        value={rule.comboSidesMode ?? 'flexible_total'}
                        onChange={(e) =>
                          updateSalesRule(menu.slug, {
                            comboSidesMode: e.target.value as 'strict_by_group' | 'flexible_total',
                          })
                        }
                        className="w-full rounded-xl bg-[#141311] border border-[#D4AF37]/40 px-3 py-2 text-xs text-[#F7F5F0]"
                      >
                        <option value="flexible_total">
                          Flexible — Cualquier combinación (ej. 1 Puré + Vegetales)
                        </option>
                        <option value="strict_by_group">
                          Estricto — 1 Arroz + 1 Ensalada + 1 Papa/Vegetal
                        </option>
                      </select>
                    </div>

                    {(rule.comboSidesMode ?? 'flexible_total') === 'flexible_total' && (
                      <div>
                        <label className="block text-[11px] text-[#A69F92] mb-1">
                          Total de Guarniciones incluidas por Combo
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={rule.comboSidesLimit ?? 3}
                          onChange={(e) =>
                            updateSalesRule(menu.slug, {
                              comboSidesLimit: Math.max(1, Math.min(6, Number(e.target.value) || 3)),
                            })
                          }
                          className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-sm font-bold text-[#D4AF37] tabular-nums"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] text-[#A69F92] mb-1">
                        Etiqueta de Empaque KDS — Combo 20 Personas
                      </label>
                      <input
                        type="text"
                        value={rule.combo20TrayLabel}
                        onChange={(e) =>
                          updateSalesRule(menu.slug, { combo20TrayLabel: e.target.value })
                        }
                        className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                )}

                {menu.slug !== 'boquitas-navidenas' && (
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rule.enableBoquitasUpsell}
                      onChange={(e) =>
                        updateSalesRule(menu.slug, { enableBoquitasUpsell: e.target.checked })
                      }
                      className="accent-[#D4AF37]"
                    />
                    <span>Mostrar pregunta de sugerencia de Boquitas en este menú</span>
                  </label>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: LANDINGS DE CAMPAÑA */}
      {tab === 'landings' && (
        <div className="space-y-6">
          {/* Crear Nueva Landing */}
          <form
            onSubmit={handleCreateLanding}
            className="rounded-2xl border border-[#D4AF37]/30 bg-[#1E1C19] p-5 space-y-3.5"
          >
            <h3 className="font-serif text-lg font-semibold flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#D4AF37]" />
              Crear Nueva Landing para Campaña en Redes
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                placeholder="Identificador de enlace corto..."
                className="rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
              />
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Nombre de la campaña..."
                className="rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
              />
              <select
                value={newMenuSlug}
                onChange={(e) => setNewMenuSlug(e.target.value)}
                className="rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
              >
                {OFFICIAL_MENUS.map((m) => (
                  <option key={m.slug} value={m.slug}>
                    Menú: {m.shortName}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-bold px-4 py-2 text-xs cursor-pointer"
              >
                Crear y Activar Landing
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={newHeadline}
                onChange={(e) => setNewHeadline(e.target.value)}
                placeholder="Titular gancho principal..."
                className="rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
              />
              <input
                type="text"
                value={newSubtitle}
                onChange={(e) => setNewSubtitle(e.target.value)}
                placeholder="Subtítulo breve..."
                className="rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </form>

          {/* Listado de Landings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {landings.map((l) => {
              const baseUrl = `${origin}/c/${l.slug}`;
              const waUtmUrl = `${baseUrl}?utm_source=whatsapp_estado&utm_campaign=${l.slug}`;
              const fbUtmUrl = `${baseUrl}?utm_source=facebook_grupos&utm_campaign=${l.slug}`;

              return (
                <div
                  key={l.slug}
                  className={`rounded-2xl border p-5 space-y-3 transition ${
                    l.isActive
                      ? 'border-white/10 bg-[#1E1C19]'
                      : 'border-white/5 bg-[#141311] opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-mono text-[#D4AF37]">/c/{l.slug}</span>
                      <h4 className="font-serif text-lg font-semibold">{l.title}</h4>
                      <p className="text-xs text-[#A69F92] mt-0.5">{l.headline}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleLandingActive(l.slug)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                        l.isActive
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-red-500/20 text-red-300'
                      }`}
                    >
                      {l.isActive ? 'Activa' : 'Inactiva'}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => copyLink(`base-${l.slug}`, baseUrl)}
                      className="rounded-lg border border-white/15 bg-[#141311] hover:border-[#D4AF37] px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === `base-${l.slug}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      Copiar Enlace
                    </button>
                    <button
                      type="button"
                      onClick={() => copyLink(`wa-${l.slug}`, waUtmUrl)}
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === `wa-${l.slug}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      Enlace WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => copyLink(`fb-${l.slug}`, fbUtmUrl)}
                      className="rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-300 px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === `fb-${l.slug}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      Enlace Facebook
                    </button>
                    <a
                      href={`/c/${l.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] text-[#A69F92] hover:text-white inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" /> Abrir
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
