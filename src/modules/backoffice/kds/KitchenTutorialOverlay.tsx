import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Play,
  ChevronLeft,
  ChevronRight,
  X,
  Volume2,
  VolumeX,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

export type TourTargetId = 'header' | 'dates' | 'modes' | 'board_orders' | 'board_dishes' | 'print';

export interface KitchenTourStep {
  id: string;
  target: TourTargetId;
  title: string;
  narration: string;
  requiredView?: 'by_order' | 'by_dish';
}

const KITCHEN_TOUR_STEPS: KitchenTourStep[] = [
  {
    id: 'welcome',
    target: 'header',
    title: '1. Resumen del Día en Cocina',
    narration:
      'Bienvenido al Tablero de Cocina y Empaque de La Sopota Eventos. Aquí arriba ves de un vistazo cuántos pedidos activos tienes, cuántas bandejas faltan por servir y cuántas ya están listas.',
  },
  {
    id: 'dates',
    target: 'dates',
    title: '2. Elige la Fecha de Trabajo',
    narration:
      'Con estas píldoras seleccionas el día exacto en el que vas a cocinar, o dejas Todas para ver toda la agenda. El número entre paréntesis indica cuántos pedidos hay en esa fecha.',
  },
  {
    id: 'by_order',
    target: 'board_orders',
    title: '3. Vista Por Pedido (Armado y Empaque)',
    narration:
      'En Por Pedido ves una tarjeta por cada cliente ordenada por hora de entrega. Toca cada plato conforme lo vayas empacando, o presiona Marcar Todo Listo cuando la entrega esté completa.',
    requiredView: 'by_order',
  },
  {
    id: 'by_dish',
    target: 'board_dishes',
    title: '4. Vista Qué Cocinar (Totales por Estación)',
    narration:
      'Al cambiar a Qué Cocinar ves el total a preparar agrupado por estación: Carnes y Aves, Arroces, Papas y Vegetales, Ensaladas, Panecillos y Especiales de cotizaciones. Lo de combo lleva la etiqueta COMBO.',
    requiredView: 'by_dish',
  },
  {
    id: 'dish_detail',
    target: 'board_dishes',
    title: '5. Ver Qué Clientes Pidieron Cada Plato',
    narration:
      'Si tocas cualquier tarjeta en Qué Cocinar, se abre la lista exacta de los clientes que pidieron ese plato con su hora de entrega, para ir tachando uno por uno conforme sale de cocina.',
    requiredView: 'by_dish',
  },
  {
    id: 'print_undo',
    target: 'print',
    title: '6. Imprimir Comandas, Letra Grande y Deshacer',
    narration:
      'Aquí puedes imprimir comandas en tamaño Carta o térmica de 80 milímetros, agrandar la letra para leer desde lejos, y si tocas un plato por error tendrás 4 segundos para presionar Deshacer. ¡Todo listo para cocinar!',
    requiredView: 'by_order',
  },
];

interface KitchenTutorialOverlayProps {
  open: boolean;
  onClose: () => void;
  onStepChange: (step: KitchenTourStep) => void;
}

function pickSpanishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang.toLowerCase().startsWith('es-hn')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('es-mx')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('es-419')) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('es')) ??
    null
  );
}

export function KitchenTutorialOverlay({
  open,
  onClose,
  onStepChange,
}: KitchenTutorialOverlayProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const step = KITCHEN_TOUR_STEPS[stepIdx];
  const totalSteps = KITCHEN_TOUR_STEPS.length;

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speakText = useCallback(
    (text: string) => {
      stopSpeech();
      if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      try {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'es-HN';
        utter.rate = 1.02;
        utter.pitch = 1.0;
        const voice = pickSpanishVoice();
        if (voice) utter.voice = voice;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    },
    [voiceEnabled, stopSpeech],
  );

  // Al abrir o cambiar de paso, sincroniza la vista, hace scroll al bloque y narra
  useEffect(() => {
    if (!open) {
      stopSpeech();
      return;
    }

    onStepChange(step);

    const scrollTimer = window.setTimeout(() => {
      const el = document.querySelector(`[data-kds-tour="${step.target}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);

    speakText(step.narration);

    return () => {
      window.clearTimeout(scrollTimer);
    };
  }, [open, step, onStepChange, speakText, stopSpeech]);

  // Limpiar voz al desmontar
  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  // Reiniciar al paso 0 cuando se abre
  useEffect(() => {
    if (open) setStepIdx(0);
  }, [open]);

  if (!open) return null;

  const progressPct = Math.round(((stepIdx + 1) / totalSteps) * 100);

  const overlayNode = (
    <div className="fixed bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 z-[70] w-[calc(100vw-1.25rem)] max-w-xl rounded-3xl bg-[#151310]/95 backdrop-blur-2xl border border-[#D4AF37]/65 shadow-[0_20px_50px_rgba(0,0,0,0.9)] overflow-hidden oneui-enter">
      {/* Barra de progreso */}
      <div className="h-1.5 bg-white/10">
        <div
          className="h-full bg-[#D4AF37] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="p-4 space-y-3">
        {/* Fila superior: Paso + controles de audio/cierre */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
            </span>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#D4AF37] font-bold truncate">
              Tutorial · Paso {stepIdx + 1} de {totalSteps}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (voiceEnabled) {
                  stopSpeech();
                  setVoiceEnabled(false);
                } else {
                  setVoiceEnabled(true);
                  window.setTimeout(() => speakText(step.narration), 50);
                }
              }}
              title={voiceEnabled ? 'Silenciar voz' : 'Activar voz'}
              className={`oneui-press p-2 rounded-2xl border text-xs cursor-pointer transition ${
                voiceEnabled
                  ? 'border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#D4AF37]'
                  : 'border-white/10 bg-white/5 text-[#A69F92]'
              }`}
            >
              {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onClose();
              }}
              title="Cerrar tutorial"
              className="oneui-press p-2 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/15 text-[#A69F92] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Título completo */}
        <h4 className="text-base font-bold text-[#F7F5F0] leading-snug">
          {step.title}
        </h4>

        {/* Texto de narración */}
        <p className="text-xs sm:text-sm text-[#F7F5F0]/95 leading-relaxed bg-black/40 border border-white/10 rounded-2xl px-3.5 py-2.5 max-h-28 overflow-y-auto">
          {step.narration}
        </p>

        {/* Controles principales */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => speakText(step.narration)}
            className="oneui-press rounded-2xl border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-2 text-xs font-semibold text-[#F7F5F0] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isSpeaking ? <RotateCcw className="w-3.5 h-3.5 text-[#D4AF37]" /> : <Play className="w-3.5 h-3.5 text-[#D4AF37]" />}
            {isSpeaking ? 'Repetir' : 'Escuchar'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              disabled={stepIdx === 0}
              className="oneui-press rounded-2xl border border-white/15 bg-[#141311] hover:border-white/30 disabled:opacity-35 px-3 py-2 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Anterior
            </button>

            {stepIdx < totalSteps - 1 ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(totalSteps - 1, i + 1))}
                className="oneui-press rounded-2xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-extrabold px-4 py-2 text-xs inline-flex items-center gap-1 shadow-lg shadow-[#D4AF37]/25 cursor-pointer"
              >
                Siguiente
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  onClose();
                }}
                className="oneui-press rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-[#141311] font-extrabold px-4 py-2 text-xs cursor-pointer"
              >
                ¡Entendido!
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(overlayNode, document.body) : overlayNode;
}
