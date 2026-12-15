import { useState } from 'react';
import { Sparkles, CheckCircle2, ArrowRight, X, GraduationCap } from 'lucide-react';

export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  targetTab: 'orders' | 'finance' | 'kds' | 'quotes' | 'cms';
}

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'step-orders',
    title: '1. Revisar Pedidos y Calendario',
    description: 'Mira tus fechas reservadas en el calendario y acepta o deniega pedidos nuevos con respuesta rápida a WhatsApp.',
    targetTab: 'orders',
  },
  {
    id: 'step-finance',
    title: '2. Registrar Abonos Flexibles y Reportes',
    description: 'Registra anticipos o abonos flexibles por banco o efectivo y exporta tus reportes financieros por fechas.',
    targetTab: 'finance',
  },
  {
    id: 'step-kds',
    title: '3. Usar Cocina KDS por Bandejas',
    description: 'Filtra por plato y bandeja exacta en el desplegable, marca con 1 toque cada bandeja servida e imprime comandas.',
    targetTab: 'kds',
  },
  {
    id: 'step-quotes',
    title: '4. Emitir Cotizaciones PDF (Oscuro o Blanco)',
    description: 'Agrega ítems personalizados, edita precios especiales, elige ISV opcional y convierte en pedido con 1 clic.',
    targetTab: 'quotes',
  },
  {
    id: 'step-cms',
    title: '5. Editar tu Página Pública (Estilo Shopify)',
    description: 'Sube fotos de Casos de Éxito, cambia textos o precios y previsualiza en móvil antes de publicar en vivo.',
    targetTab: 'cms',
  },
];

interface OnboardingGuideProps {
  userId: string;
  initiallyCompleted: boolean;
  onNavigateTab: (tab: OnboardingStep['targetTab'], guidanceMessage?: string) => void;
}

export function OnboardingGuide({
  userId,
  initiallyCompleted,
  onNavigateTab,
}: OnboardingGuideProps) {
  const storageKey = `lasopota_onboarding_${userId}`;

  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [modalOpen, setModalOpen] = useState<boolean>(
    () => !initiallyCompleted && completedIds.length < ONBOARDING_STEPS.length,
  );

  const allDone = completedIds.length >= ONBOARDING_STEPS.length;

  const markStepDone = (step: OnboardingStep) => {
    const next = completedIds.includes(step.id) ? completedIds : [...completedIds, step.id];
    setCompletedIds(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    setModalOpen(false);
    onNavigateTab(step.targetTab, `Guía activa — ${step.title}: ${step.description}`);
  };

  return (
    <>
      {/* Botón / Píldora permanente en la barra superior para reabrir el tutorial */}
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className={`rounded-xl px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 border transition cursor-pointer ${
          allDone
            ? 'border-white/15 bg-[#1E1C19] text-[#A69F92] hover:text-[#D4AF37]'
            : 'border-[#D4AF37]/45 bg-[#D4AF37]/15 text-[#D4AF37]'
        }`}
      >
        <GraduationCap className="w-4 h-4" />
        <span>
          {allDone
            ? 'Repetir Tutorial'
            : `Primeros Pasos (${completedIds.length}/${ONBOARDING_STEPS.length})`}
        </span>
      </button>

      {/* Modal de Tutorial Semi-Obligatorio */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-3xl border border-[#D4AF37]/40 bg-[#1E1C19] overflow-hidden shadow-2xl">
            <div className="px-6 py-5 bg-[#141311] border-b border-white/10 flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D4AF37] font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Guía Rápida de 2 Minutos
                </span>
                <h2 className="font-serif text-2xl font-semibold mt-1">
                  ¡Bienvenido a La Sopota Ops!
                </h2>
                <p className="text-xs text-[#A69F92] mt-1">
                  Toca cada paso para conocer tu sistema haciendo prácticas reales. No puedes romper nada.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-[#A69F92] cursor-pointer"
                aria-label="Cerrar por ahora"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-2.5 max-h-[65vh] overflow-y-auto">
              {ONBOARDING_STEPS.map((step) => {
                const done = completedIds.includes(step.id);
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => markStepDone(step)}
                    className={`w-full text-left rounded-2xl border p-4 flex items-center justify-between gap-3 transition cursor-pointer ${
                      done
                        ? 'border-emerald-500/35 bg-emerald-500/10'
                        : 'border-white/10 bg-[#141311] hover:border-[#D4AF37]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <CheckCircle2
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          done ? 'text-emerald-400' : 'text-[#A69F92]/50'
                        }`}
                      />
                      <div>
                        <p className="text-sm font-bold text-[#F7F5F0]">{step.title}</p>
                        <p className="text-xs text-[#A69F92] mt-0.5 leading-relaxed">
                          {step.description}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-[#D4AF37] inline-flex items-center gap-1">
                      Ir <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="px-6 py-4 bg-[#141311] border-t border-white/10 flex items-center justify-between">
              <span className="text-xs text-[#A69F92]">
                Progreso: <strong className="text-[#D4AF37]">{completedIds.length} / {ONBOARDING_STEPS.length}</strong>
              </span>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-[#A69F92] hover:text-white cursor-pointer"
              >
                {allDone ? 'Cerrar' : 'Hacerlo después'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
