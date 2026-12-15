import { useState, type ChangeEvent } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Upload,
  Smartphone,
  Monitor,
  CheckCircle2,
  RotateCcw,
  Plus,
  Trash2,
  Palette,
  Layers,
  Undo2,
} from 'lucide-react';
import { useCmsStore, type CmsSectionRecord } from '@/lib/cmsStore';
import { compressImageToWebP, formatBytes } from '@/lib/imageCompressor';
import { PublicSiteRenderer } from '@/modules/public-site/PublicSiteRenderer';
import { Can } from '../auth/Can';

export function CmsEditorView() {
  const {
    settings,
    sections,
    hasUnpublishedChanges,
    updateSettings,
    updateSectionDraft,
    toggleSectionVisibility,
    moveSection,
    addMediaTextSection,
    removeSection,
    publishAllDrafts,
    discardDrafts,
    revertToPreviousPublished,
  } = useCmsStore();

  const sortedSections = [...sections].sort((a, b) => a.sortOrder - b.sortOrder);

  const [modeTab, setModeTab] = useState<'sections' | 'brand'>('sections');
  const [selectedId, setSelectedId] = useState<string>(sortedSections[0]?.id ?? '');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const selectedSection: CmsSectionRecord | undefined =
    sortedSections.find((s) => s.id === selectedId) ?? sortedSections[0];

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3500);
  };

  const handleImageUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    onDone: (dataUrl: string) => void,
    maxDim = 1200,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadStatus('Optimizando foto a WebP...');
      const res = await compressImageToWebP(file, maxDim, 0.82);
      onDone(res.dataUrl);
      setUploadStatus(
        `Foto lista: ${formatBytes(res.originalBytes)} → ${formatBytes(res.compressedBytes)} (WebP)`,
      );
      window.setTimeout(() => setUploadStatus(null), 4000);
    } catch (err) {
      setUploadStatus(err instanceof Error ? err.message : 'Error al procesar imagen');
    }
    e.target.value = '';
  };

  const cfg = selectedSection?.draftConfig ?? {};

  return (
    <div className="space-y-5">
      {/* Barra Superior de Publicación Segura */}
      <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#1E1C19] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-xl font-semibold">Editor Visual de Página Pública (Estilo Shopify)</h1>
            {hasUnpublishedChanges ? (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                Cambios en borrador
              </span>
            ) : (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                Todo publicado
              </span>
            )}
          </div>
          <p className="text-xs text-[#A69F92] mt-0.5">
            Edita textos, tamaños y sube fotos sin miedo: nada cambia en la web hasta que presiones <strong>Publicar en Vivo</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              discardDrafts();
              flashToast('Borrador descartado. Se restauró lo que está publicado.');
            }}
            disabled={!hasUnpublishedChanges}
            className="rounded-xl border border-white/15 bg-[#141311] hover:border-white/30 disabled:opacity-40 px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" /> Descartar
          </button>

          <button
            type="button"
            onClick={() => {
              const ok = revertToPreviousPublished();
              flashToast(
                ok ? 'Se revirtió a la versión publicada anterior.' : 'No hay versión anterior guardada aún.',
              );
            }}
            className="rounded-xl border border-white/15 bg-[#141311] hover:border-[#D4AF37]/50 px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#D4AF37]" /> Revertir
          </button>

          <Can permission="cms:publish">
            <button
              type="button"
              onClick={() => {
                publishAllDrafts();
                flashToast('¡Cambios publicados en vivo en la Página Pública!');
              }}
              className="rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-extrabold px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> Publicar en Vivo
            </button>
          </Can>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs text-emerald-200">
          {toast}
        </div>
      )}
      {uploadStatus && (
        <div className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-2.5 text-xs text-[#D4AF37]">
          {uploadStatus}
        </div>
      )}

      {/* Workspace Dividido 50/50: Controles Izquierda + Vista Previa en Vivo Derecha */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Panel Izquierdo de Edición */}
        <div className="xl:col-span-5 space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setModeTab('sections')}
              className={`flex-1 rounded-xl py-2.5 text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                modeTab === 'sections'
                  ? 'bg-[#D4AF37] text-[#141311] border-[#D4AF37]'
                  : 'bg-[#1E1C19] text-[#A69F92] border-white/10'
              }`}
            >
              <Layers className="w-4 h-4" /> Secciones de la Página
            </button>
            <button
              type="button"
              onClick={() => setModeTab('brand')}
              className={`flex-1 rounded-xl py-2.5 text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                modeTab === 'brand'
                  ? 'bg-[#D4AF37] text-[#141311] border-[#D4AF37]'
                  : 'bg-[#1E1C19] text-[#A69F92] border-white/10'
              }`}
            >
              <Palette className="w-4 h-4" /> Marca y Contacto
            </button>
          </div>

          {modeTab === 'brand' ? (
            <div className="rounded-2xl border border-white/10 bg-[#1E1C19] p-5 space-y-3.5">
              <h2 className="font-serif text-lg font-semibold">Identidad Global de la Marca</h2>
              <div>
                <label className="block text-[11px] text-[#A69F92] mb-1">Nombre Principal</label>
                <input
                  type="text"
                  value={settings.brandName}
                  onChange={(e) => updateSettings({ brandName: e.target.value })}
                  className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#A69F92] mb-1">WhatsApp (solo números)</label>
                  <input
                    type="text"
                    value={settings.whatsappNumber}
                    onChange={(e) => updateSettings({ whatsappNumber: e.target.value.replace(/\D/g, '') })}
                    className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#A69F92] mb-1">WhatsApp visible</label>
                  <input
                    type="text"
                    value={settings.whatsappDisplay}
                    onChange={(e) => updateSettings({ whatsappDisplay: e.target.value })}
                    className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#A69F92] mb-1">Ciudad / Ubicación</label>
                  <input
                    type="text"
                    value={settings.cityLocation}
                    onChange={(e) => updateSettings({ cityLocation: e.target.value })}
                    className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#A69F92] mb-1">Color de Acento</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={settings.accentColor}
                      onChange={(e) => updateSettings({ accentColor: e.target.value })}
                      className="w-10 h-9 rounded-lg bg-[#141311] border border-white/15 cursor-pointer"
                    />
                    <span className="text-xs font-mono text-[#A69F92]">{settings.accentColor}</span>
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-[#A69F92] mb-1">Eslogan de Pie de Página</label>
                <input
                  type="text"
                  value={settings.footerSlogan}
                  onChange={(e) => updateSettings({ footerSlogan: e.target.value })}
                  className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#A69F92] mb-1">Cuentas Bancarias (para mensajes WA)</label>
                <textarea
                  rows={2}
                  value={settings.bankAccountsText}
                  onChange={(e) => updateSettings({ bankAccountsText: e.target.value })}
                  className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                />
              </div>
            </div>
          ) : (
            <>
              {/* Lista Ordenable de Secciones */}
              <div className="rounded-2xl border border-white/10 bg-[#1E1C19] p-4 space-y-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-[#D4AF37]">Orden de Bloques</span>
                  <button
                    type="button"
                    onClick={() => {
                      const created = addMediaTextSection();
                      setSelectedId(created.id);
                    }}
                    className="text-[11px] font-bold text-[#D4AF37] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Nuevo Bloque
                  </button>
                </div>

                {sortedSections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    onClick={() => setSelectedId(sec.id)}
                    className={`rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition ${
                      selectedSection?.id === sec.id
                        ? 'border-[#D4AF37] bg-[#D4AF37]/15'
                        : 'border-white/10 bg-[#141311] hover:border-white/25'
                    }`}
                  >
                    <span className={`text-xs font-semibold truncate ${!sec.isVisible ? 'line-through text-[#A69F92]' : ''}`}>
                      {idx + 1}. {sec.label}
                    </span>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => moveSection(sec.id, 'up')}
                        disabled={idx === 0}
                        className="p-1 text-[#A69F92] hover:text-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(sec.id, 'down')}
                        disabled={idx === sortedSections.length - 1}
                        className="p-1 text-[#A69F92] hover:text-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSectionVisibility(sec.id)}
                        title={sec.isVisible ? 'Ocultar sección' : 'Mostrar sección'}
                        className="p-1 text-[#A69F92] hover:text-[#D4AF37] cursor-pointer"
                      >
                        {sec.isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      {sec.sectionType === 'media_text' && (
                        <button
                          type="button"
                          onClick={() => removeSection(sec.id)}
                          className="p-1 text-[#A69F92] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Editor Contextual de la Sección Seleccionada */}
              {selectedSection && (
                <div className="rounded-2xl border border-white/10 bg-[#1E1C19] p-5 space-y-3.5">
                  <h2 className="font-serif text-lg font-semibold text-[#D4AF37]">
                    Editando: {selectedSection.label}
                  </h2>

                  {selectedSection.sectionType === 'hero' && (
                    <>
                      <input
                        type="text"
                        value={String(cfg.badge ?? '')}
                        onChange={(e) => updateSectionDraft(selectedSection.id, { badge: e.target.value })}
                        placeholder="Etiqueta superior"
                        className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={String(cfg.headline ?? '')}
                        onChange={(e) => updateSectionDraft(selectedSection.id, { headline: e.target.value })}
                        placeholder="Titular principal"
                        className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={String(cfg.highlightedText ?? '')}
                        onChange={(e) =>
                          updateSectionDraft(selectedSection.id, { highlightedText: e.target.value })
                        }
                        placeholder="Texto resaltado en dorado"
                        className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                      />
                      <textarea
                        rows={3}
                        value={String(cfg.subtitle ?? '')}
                        onChange={(e) => updateSectionDraft(selectedSection.id, { subtitle: e.target.value })}
                        className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] text-[#A69F92] mb-1">Tamaño de texto</label>
                          <select
                            value={String(cfg.textSize ?? 'xl')}
                            onChange={(e) => updateSectionDraft(selectedSection.id, { textSize: e.target.value })}
                            className="w-full rounded-xl bg-[#141311] border border-white/15 px-2.5 py-2 text-xs"
                          >
                            <option value="md">Mediano</option>
                            <option value="lg">Grande</option>
                            <option value="xl">Extra Grande</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#A69F92] mb-1">Altura Portada</label>
                          <select
                            value={String(cfg.heightMode ?? 'standard')}
                            onChange={(e) => updateSectionDraft(selectedSection.id, { heightMode: e.target.value })}
                            className="w-full rounded-xl bg-[#141311] border border-white/15 px-2.5 py-2 text-xs"
                          >
                            <option value="compact">Compacta</option>
                            <option value="standard">Estándar</option>
                            <option value="full">Pantalla Amplia</option>
                          </select>
                        </div>
                      </div>
                      <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#D4AF37]/50 bg-[#141311] hover:bg-[#D4AF37]/10 py-3 text-xs font-semibold text-[#D4AF37] cursor-pointer">
                        <Upload className="w-4 h-4" /> Subir Foto de Portada (WebP automático)
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleImageUpload(
                              e,
                              (url) => updateSectionDraft(selectedSection.id, { bgImageUrl: url }),
                              1500,
                            )
                          }
                        />
                      </label>
                    </>
                  )}

                  {(selectedSection.sectionType === 'campaign_banner' ||
                    selectedSection.sectionType === 'media_text') && (
                    <>
                      <input
                        type="text"
                        value={String(cfg.title ?? '')}
                        onChange={(e) => updateSectionDraft(selectedSection.id, { title: e.target.value })}
                        placeholder="Título de campaña"
                        className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                      />
                      <textarea
                        rows={3}
                        value={String(cfg.description ?? cfg.body ?? '')}
                        onChange={(e) =>
                          updateSectionDraft(selectedSection.id, {
                            description: e.target.value,
                            body: e.target.value,
                          })
                        }
                        className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2.5">
                        <select
                          value={String(cfg.layout ?? cfg.imagePosition ?? 'image-right')}
                          onChange={(e) =>
                            updateSectionDraft(selectedSection.id, {
                              layout: e.target.value,
                              imagePosition: e.target.value === 'image-left' ? 'left' : 'right',
                            })
                          }
                          className="rounded-xl bg-[#141311] border border-white/15 px-2.5 py-2 text-xs"
                        >
                          <option value="image-right">Foto a la Derecha</option>
                          <option value="image-left">Foto a la Izquierda</option>
                        </select>
                        <input
                          type="text"
                          value={String(cfg.ctaLabel ?? '')}
                          onChange={(e) => updateSectionDraft(selectedSection.id, { ctaLabel: e.target.value })}
                          placeholder="Texto del botón"
                          className="rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                        />
                      </div>
                      <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#D4AF37]/50 bg-[#141311] hover:bg-[#D4AF37]/10 py-3 text-xs font-semibold text-[#D4AF37] cursor-pointer">
                        <Upload className="w-4 h-4" /> Cambiar Fotografía (WebP automático)
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleImageUpload(
                              e,
                              (url) => updateSectionDraft(selectedSection.id, { imageUrl: url }),
                              1100,
                            )
                          }
                        />
                      </label>
                    </>
                  )}

                  {selectedSection.sectionType === 'success_cases' && (
                    <>
                      <input
                        type="text"
                        value={String(cfg.title ?? '')}
                        onChange={(e) => updateSectionDraft(selectedSection.id, { title: e.target.value })}
                        placeholder="Título de sección"
                        className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2.5">
                        <select
                          value={Number(cfg.columns ?? 3)}
                          onChange={(e) =>
                            updateSectionDraft(selectedSection.id, { columns: Number(e.target.value) })
                          }
                          className="rounded-xl bg-[#141311] border border-white/15 px-2.5 py-2 text-xs"
                        >
                          <option value={2}>2 Columnas (Fotos grandes)</option>
                          <option value={3}>3 Columnas (Estándar)</option>
                          <option value={4}>4 Columnas (Galería compacta)</option>
                        </select>
                        <select
                          value={String(cfg.imageAspect ?? '4:3')}
                          onChange={(e) =>
                            updateSectionDraft(selectedSection.id, { imageAspect: e.target.value })
                          }
                          className="rounded-xl bg-[#141311] border border-white/15 px-2.5 py-2 text-xs"
                        >
                          <option value="4:3">Proporción 4:3</option>
                          <option value="1:1">Cuadrada 1:1</option>
                          <option value="4:5">Vertical 4:5</option>
                          <option value="16:9">Panorámica 16:9</option>
                        </select>
                      </div>

                      <div className="space-y-2.5 pt-2 border-t border-white/10">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#A69F92]">
                            Fotos de Casos de Éxito
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const current = (cfg.items as Array<Record<string, unknown>>) ?? [];
                              updateSectionDraft(selectedSection.id, {
                                items: [
                                  ...current,
                                  {
                                    id: `case-${Date.now()}`,
                                    title: 'Nuevo Evento Realizado',
                                    eventType: 'Evento Familiar',
                                    guestCount: 25,
                                    imageUrl: '/media/campana-navidad-2026.jpg',
                                    quoteText: 'Excelente servicio y sabor.',
                                  },
                                ],
                              });
                            }}
                            className="text-xs font-bold text-[#D4AF37] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" /> Agregar Caso
                          </button>
                        </div>

                        {((cfg.items as Array<Record<string, unknown>>) ?? []).map((item, idx) => (
                          <div
                            key={String(item.id)}
                            className="rounded-xl border border-white/10 bg-[#141311] p-3 space-y-2"
                          >
                            <div className="flex items-center gap-2">
                              <img
                                src={String(item.imageUrl ?? '')}
                                alt=""
                                className="w-12 h-12 rounded-lg object-cover shrink-0"
                              />
                              <input
                                type="text"
                                value={String(item.title ?? '')}
                                onChange={(e) => {
                                  const next = [...((cfg.items as Array<Record<string, unknown>>) ?? [])];
                                  next[idx] = { ...next[idx], title: e.target.value };
                                  updateSectionDraft(selectedSection.id, { items: next });
                                }}
                                className="flex-1 rounded-lg bg-[#1E1C19] border border-white/10 px-2.5 py-1.5 text-xs font-semibold"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = ((cfg.items as Array<Record<string, unknown>>) ?? []).filter(
                                    (_, i) => i !== idx,
                                  );
                                  updateSectionDraft(selectedSection.id, { items: next });
                                }}
                                className="p-1 text-[#A69F92] hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={String(item.eventType ?? '')}
                                onChange={(e) => {
                                  const next = [...((cfg.items as Array<Record<string, unknown>>) ?? [])];
                                  next[idx] = { ...next[idx], eventType: e.target.value };
                                  updateSectionDraft(selectedSection.id, { items: next });
                                }}
                                placeholder="Tipo evento"
                                className="rounded-lg bg-[#1E1C19] border border-white/10 px-2.5 py-1 text-[11px]"
                              />
                              <label className="rounded-lg border border-dashed border-[#D4AF37]/40 bg-[#1E1C19] px-2.5 py-1 text-[11px] text-[#D4AF37] text-center font-semibold cursor-pointer">
                                Subir Foto
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) =>
                                    handleImageUpload(
                                      e,
                                      (url) => {
                                        const next = [...((cfg.items as Array<Record<string, unknown>>) ?? [])];
                                        next[idx] = { ...next[idx], imageUrl: url };
                                        updateSectionDraft(selectedSection.id, { items: next });
                                      },
                                      900,
                                    )
                                  }
                                />
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {(selectedSection.sectionType === 'services_grid' ||
                    selectedSection.sectionType === 'testimonials' ||
                    selectedSection.sectionType === 'how_it_works') && (
                    <>
                      <input
                        type="text"
                        value={String(cfg.title ?? '')}
                        onChange={(e) => updateSectionDraft(selectedSection.id, { title: e.target.value })}
                        placeholder="Título de sección"
                        className="w-full rounded-xl bg-[#141311] border border-white/15 px-3 py-2 text-xs"
                      />
                      {selectedSection.sectionType === 'services_grid' && (
                        <div className="grid grid-cols-2 gap-2.5">
                          <select
                            value={Number(cfg.columns ?? 4)}
                            onChange={(e) =>
                              updateSectionDraft(selectedSection.id, { columns: Number(e.target.value) })
                            }
                            className="rounded-xl bg-[#141311] border border-white/15 px-2.5 py-2 text-xs"
                          >
                            <option value={2}>2 Columnas</option>
                            <option value={3}>3 Columnas</option>
                            <option value={4}>4 Columnas</option>
                          </select>
                          <select
                            value={String(cfg.imageAspect ?? '4:3')}
                            onChange={(e) =>
                              updateSectionDraft(selectedSection.id, { imageAspect: e.target.value })
                            }
                            className="rounded-xl bg-[#141311] border border-white/15 px-2.5 py-2 text-xs"
                          >
                            <option value="4:3">4:3 Clásica</option>
                            <option value="1:1">1:1 Cuadrada</option>
                            <option value="16:9">16:9 Panorámica</option>
                          </select>
                        </div>
                      )}
                      <p className="text-[11px] text-[#A69F92]">
                        Los cambios en título, columnas y visibilidad se reflejan en tiempo real en la Vista Previa.
                      </p>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Panel Derecho: Vista Previa en Vivo (Escritorio / Móvil) */}
        <div className="xl:col-span-7 rounded-2xl border border-white/15 bg-[#11100E] overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-white/10 bg-[#181613] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#A69F92]">
              Vista Previa en Vivo (Borrador)
            </span>
            <div className="inline-flex rounded-lg border border-white/10 bg-[#141311] p-0.5">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`px-2.5 py-1 rounded-md text-xs inline-flex items-center gap-1 cursor-pointer ${
                  previewDevice === 'desktop' ? 'bg-[#D4AF37] text-[#141311] font-bold' : 'text-[#A69F92]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> Escritorio
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`px-2.5 py-1 rounded-md text-xs inline-flex items-center gap-1 cursor-pointer ${
                  previewDevice === 'mobile' ? 'bg-[#D4AF37] text-[#141311] font-bold' : 'text-[#A69F92]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" /> Móvil
              </button>
            </div>
          </div>

          <div className="p-4 flex justify-center overflow-auto max-h-[760px] bg-[#0B0A09]">
            <div
              className={`border border-white/15 rounded-2xl overflow-hidden shadow-2xl transition-all duration-300 ${
                previewDevice === 'mobile' ? 'w-[390px]' : 'w-full'
              }`}
            >
              <PublicSiteRenderer
                settings={settings}
                sections={sections}
                previewMode="draft"
                isEmbeddedPreview
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
