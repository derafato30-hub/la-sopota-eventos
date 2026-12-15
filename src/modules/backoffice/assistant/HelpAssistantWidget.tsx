import { useMemo, useState } from 'react';
import { MessageSquareHeart, X, Search, ArrowRight, Sparkles } from 'lucide-react';

type TargetTab = 'orders' | 'kds' | 'finance' | 'quotes' | 'catalog' | 'cms' | 'pwa' | 'rbac';

interface AssistantGuide {
  id: string;
  question: string;
  keywords: string[];
  steps: string[];
  targetTab: TargetTab;
  actionLabel: string;
}

const ASSISTANT_KNOWLEDGE_BASE: AssistantGuide[] = [
  {
    id: 'g1',
    question: '¿Cómo cambio el precio de un combo, plato o pupusa?',
    keywords: ['precio', 'precios', 'cambiar', 'combo', 'pupusa', 'taco', 'lempiras', 'subir'],
    steps: [
      'Ve al módulo "Catálogo y Landings" en la pestaña "Precios y Platillos".',
      'Elige el menú (Navideño, Corporativos, Casuales o Boquitas).',
      'Edita el número en "Precio Oficial (L.)": el cambio se aplica al instante en la web.',
    ],
    targetTab: 'catalog',
    actionLabel: 'Ir a Precios y Platillos',
  },
  {
    id: 'g2',
    question: '¿Cómo pauso un platillo que se agotó hoy?',
    keywords: ['pausar', 'agotado', 'ocultar', 'disponible', 'desactivar', 'platillo'],
    steps: [
      'Entra a "Catálogo y Landings" → "Precios y Platillos".',
      'Ubica el platillo agotado en la tabla.',
      'Toca el botón verde "Disponible" para pasarlo a "Pausado" (desaparece de la web hasta reactivarlo).',
    ],
    targetTab: 'catalog',
    actionLabel: 'Ir a Pausar Platillo',
  },
  {
    id: 'g3',
    question: '¿Cómo cambio el mínimo de 25 boquitas, 25 platos o 15 corporativos?',
    keywords: ['minimo', '25', '15', 'umbral', 'boquitas', 'movilizacion', 'reglas'],
    steps: [
      'Abre "Catálogo y Landings" y toca la pestaña "Reglas de Venta".',
      'Modifica "Cantidad Mínima" o "Umbral para Servicio en Sitio" en el menú deseado.',
      'También puedes editar allí el aviso de costo extra de movilización.',
    ],
    targetTab: 'catalog',
    actionLabel: 'Ir a Reglas de Venta',
  },
  {
    id: 'g4',
    question: '¿Cómo subo una foto nueva de Caso de Éxito a mi página?',
    keywords: ['foto', 'fotos', 'imagen', 'casos', 'exito', 'galeria', 'subir'],
    steps: [
      'Abre "Editor Web (Shopify)" y haz clic en "4. Casos de Éxito".',
      'Pulsa "+ Agregar Caso" y luego "Subir Foto" (el sistema la comprime a WebP automáticamente).',
      'Revisa la Vista Previa a la derecha y presiona "Publicar en Vivo".',
    ],
    targetTab: 'cms',
    actionLabel: 'Ir a Casos de Éxito',
  },
  {
    id: 'g5',
    question: '¿Cómo cambio el banner, texto o tamaño de la portada?',
    keywords: ['portada', 'hero', 'banner', 'texto', 'tamano', 'editar', 'pagina', 'web'],
    steps: [
      'Entra a "Editor Web (Shopify)" y selecciona "1. Portada Principal (Hero)".',
      'Cambia titular, subtítulo, tamaño de texto o sube una nueva foto de fondo.',
      'Usa "Escritorio / Móvil" para previsualizar y presiona "Publicar en Vivo".',
    ],
    targetTab: 'cms',
    actionLabel: 'Ir al Editor de Portada',
  },
  {
    id: 'g6',
    question: '¿Cómo creo una nueva Landing para compartir en Facebook o WhatsApp?',
    keywords: ['landing', 'campana', 'enlace', 'link', 'facebook', 'redes', 'utm'],
    steps: [
      'Ve a "Catálogo y Landings" → pestaña "Landings de Campaña".',
      'Llena el identificador de enlace corto, titular y menú asociado, y pulsa "Crear".',
      'Usa los botones "Enlace WhatsApp" o "Enlace Facebook" para copiar tu link con rastreo.',
    ],
    targetTab: 'catalog',
    actionLabel: 'Ir a Landings de Campaña',
  },
  {
    id: 'g7',
    question: '¿Cómo apruebo o deniego un pedido pendiente?',
    keywords: ['aprobar', 'aceptar', 'denegar', 'rechazar', 'pedido', 'pendiente', 'cupo'],
    steps: [
      'En "Pedidos y Agenda", filtra por estado "Pendiente Aprobar".',
      'Revisa el calendario de ese día para confirmar si tienes cupo.',
      'Pulsa "Aceptar" o "Denegar" y usa el botón "WA Confirmación" para responderle al cliente.',
    ],
    targetTab: 'orders',
    actionLabel: 'Ir a Pedidos Pendientes',
  },
  {
    id: 'g8',
    question: '¿Cómo registro un abono o anticipo (transferencia o efectivo)?',
    keywords: ['abono', 'pago', 'anticipo', 'parcial', 'transferencia', 'efectivo', 'bac', 'ficohsa'],
    steps: [
      'En "Pedidos y Agenda", abre el pedido con "Administrar".',
      'Baja a "Estado de Pagos" y toca "+ Registrar Abono Parcial o Total".',
      'Escribe el monto exacto, elige el método de pago y guarda: el saldo se actualiza solo.',
    ],
    targetTab: 'orders',
    actionLabel: 'Ir a Registrar Abono',
  },
  {
    id: 'g9',
    question: '¿Cómo anulo un pago que digité mal?',
    keywords: ['anular', 'borrar', 'error', 'pago', 'equivocado'],
    steps: [
      'Por seguridad contable los pagos reales no se borran, se anulan dejando rastro.',
      'Abre el pedido en "Pedidos y Agenda" → historial de movimientos.',
      'Pulsa "Anular", escribe el motivo obligatorio y confirma: el saldo vuelve a sumarse automáticamente.',
    ],
    targetTab: 'orders',
    actionLabel: 'Ir a Historial de Pagos',
  },
  {
    id: 'g10',
    question: '¿Cómo saco el reporte financiero de esta semana o mes?',
    keywords: ['reporte', 'finanzas', 'excel', 'csv', 'ingresos', 'cobrado', 'deudores', 'fechas'],
    steps: [
      'Abre el módulo "Finanzas y Reportes".',
      'Elige las fechas "Desde" y "Hasta" para ver tu Caja Real, Ventas y Saldos por Cobrar.',
      'Presiona "Exportar Reporte CSV (Excel)" para descargar el detalle.',
    ],
    targetTab: 'finance',
    actionLabel: 'Ir a Reportes Financieros',
  },
  {
    id: 'g11',
    question: '¿Cómo veo en cocina cuántas bandejas exactas de un plato faltan?',
    keywords: ['cocina', 'kds', 'bandeja', 'bandejas', 'arroz', 'pure', 'faltan', 'servir'],
    steps: [
      'Abre "Cocina KDS (Bandejas)" y selecciona la fecha del evento.',
      'Elige el plato+tamaño en el desplegable superior (o toca su tarjeta en el resumen inferior).',
      'Verás solo los clientes que pidieron esa bandeja: toca cada checkbox conforme las sirvas.',
    ],
    targetTab: 'kds',
    actionLabel: 'Ir a Cocina KDS',
  },
  {
    id: 'g12',
    question: '¿Cómo imprimo una comanda en térmica 80mm o hoja Carta?',
    keywords: ['imprimir', 'comanda', 'ticket', '80mm', 'termica', 'carta', 'impresora'],
    steps: [
      'Desde "Cocina KDS" o dentro de cualquier pedido en "Pedidos y Agenda", elige "Térmica 80mm" o "Carta/A4".',
      'Presiona el botón "Imprimir Comanda" (o el ícono de impresora al lado de cada cliente).',
    ],
    targetTab: 'kds',
    actionLabel: 'Ir a Imprimir Comandas',
  },
  {
    id: 'g13',
    question: '¿Cómo hago una cotización con precios especiales e ítems personalizados?',
    keywords: ['cotizacion', 'cotizar', 'personalizado', 'cristaleria', 'transporte', 'mesero', 'descuento'],
    steps: [
      'Abre "Cotizaciones PDF" y pulsa "+ Nueva Cotización".',
      'Usa "Importar del Catálogo" o "+ Ítem Personalizado Libre" (cristalería, transporte, refrescos).',
      'Modifica directamente la casilla dorada de precio para pactar un precio especial sin alterar tu catálogo.',
    ],
    targetTab: 'quotes',
    actionLabel: 'Ir al Cotizador',
  },
  {
    id: 'g14',
    question: '¿Cómo exporto una cotización en Limpio Blanco con ISV 15%?',
    keywords: ['pdf', 'blanco', 'oscuro', 'isv', 'impuesto', '15%', 'exportar'],
    steps: [
      'Dentro de tu cotización en "Cotizaciones PDF", marca la casilla "Calcular y desglosar ISV (15%)".',
      'Pulsa "PDF Blanco" (ideal para empresas/impresión) o "PDF Oscuro" (elegante para WhatsApp).',
    ],
    targetTab: 'quotes',
    actionLabel: 'Ir a Exportar PDF',
  },
  {
    id: 'g15',
    question: '¿Cómo convierto una cotización aprobada en pedido con 1 clic?',
    keywords: ['convertir', 'clic', 'pedido', 'cotizacion', 'aprobada'],
    steps: [
      'Abre la cotización aprobada por el cliente en "Cotizaciones PDF".',
      'Pulsa el botón verde "Convertir en Pedido (1 Clic)".',
      'Aparecerá de inmediato en Agenda, Finanzas y Cocina KDS con los precios exactos pactados.',
    ],
    targetTab: 'quotes',
    actionLabel: 'Ir a Convertir Cotización',
  },
  {
    id: 'g16',
    question: '¿Cómo cambio el número de WhatsApp o cuentas bancarias?',
    keywords: ['whatsapp', 'numero', 'cuenta', 'banco', 'logo', 'color', 'contacto'],
    steps: [
      'Abre "Editor Web (Shopify)" y selecciona la pestaña "Marca y Contacto".',
      'Actualiza el WhatsApp oficial, color de acento o cuentas bancarias.',
    ],
    targetTab: 'cms',
    actionLabel: 'Ir a Marca y Contacto',
  },
  {
    id: 'g17',
    question: '¿Cómo instalo la app en mi celular y activo notificaciones Push?',
    keywords: ['pwa', 'app', 'celular', 'instalar', 'notificaciones', 'push', 'alertas', 'iphone', 'android'],
    steps: [
      'Abre "App PWA y Alertas Push" en el menú izquierdo.',
      'Instala la app (en iPhone usa Compartir → Añadir a pantalla de inicio; en Android usa el botón Instalar).',
      'Presiona "Activar Notificaciones" y luego "Probar Alerta" para confirmar que tu teléfono vibra.',
    ],
    targetTab: 'pwa',
    actionLabel: 'Ir a App PWA y Alertas',
  },
];

function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

interface HelpAssistantWidgetProps {
  currentTab: TargetTab;
  onNavigateWithSpotlight: (tab: TargetTab, message: string) => void;
}

export function HelpAssistantWidget({
  currentTab,
  onNavigateWithSpotlight,
}: HelpAssistantWidgetProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedGuide, setSelectedGuide] = useState<AssistantGuide | null>(null);

  const matchingGuides = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) {
      // Prioriza guías relevantes a la pantalla actual
      return [...ASSISTANT_KNOWLEDGE_BASE].sort((a, b) => {
        const aMatch = a.targetTab === currentTab ? 0 : 1;
        const bMatch = b.targetTab === currentTab ? 0 : 1;
        return aMatch - bMatch;
      });
    }
    const words = q.split(/\s+/).filter(Boolean);
    return ASSISTANT_KNOWLEDGE_BASE.filter((g) => {
      const hay = normalizeText(`${g.question} ${g.keywords.join(' ')} ${g.steps.join(' ')}`);
      return words.some((w) => hay.includes(w));
    });
  }, [query, currentTab]);

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-20 right-3 sm:bottom-5 sm:right-5 z-40 rounded-full bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-extrabold p-3 sm:px-4 sm:py-3 shadow-2xl shadow-black/60 inline-flex items-center gap-2 text-xs sm:text-sm cursor-pointer transition-all duration-300 hover:scale-105"
        >
          <MessageSquareHeart className="w-5 h-5" />
          <span className="hidden sm:inline">Asistente de Ayuda</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-3xl border border-[#D4AF37]/40 bg-[#1E1C19] shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
          {/* Header */}
          <div className="px-4 py-3.5 bg-[#141311] border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              </span>
              <div>
                <p className="text-sm font-bold leading-none">Asistente La Sopota</p>
                <p className="text-[11px] text-[#A69F92] mt-0.5">Guía interactiva paso a paso</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-[#A69F92] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Buscador conversacional */}
          <div className="p-3 border-b border-white/10 bg-[#181613]">
            <div className="relative">
              <Search className="w-4 h-4 text-[#A69F92] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedGuide(null);
                }}
                placeholder="¿En qué puedo ayudarte hoy?..."
                className="w-full rounded-xl bg-white/[0.04] backdrop-blur-md border border-white/12 hover:border-white/20 pl-9 pr-3 py-2 text-xs text-[#F7F5F0] focus:border-[#D4AF37] focus:outline-none transition-all duration-200"
              />
            </div>
          </div>

          {/* Cuerpo */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {selectedGuide ? (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setSelectedGuide(null)}
                  className="text-xs text-[#D4AF37] hover:underline cursor-pointer"
                >
                  ← Ver todas las preguntas
                </button>
                <h3 className="text-sm font-bold text-[#F7F5F0]">{selectedGuide.question}</h3>
                <ol className="space-y-2">
                  {selectedGuide.steps.map((st, idx) => (
                    <li
                      key={st}
                      className="rounded-xl bg-[#141311] border border-white/10 p-3 text-xs text-[#F7F5F0]/90 flex gap-2.5"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] font-bold text-[11px] shrink-0 flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span>{st}</span>
                    </li>
                  ))}
                </ol>
                <button
                  type="button"
                  onClick={() => {
                    onNavigateWithSpotlight(
                      selectedGuide.targetTab,
                      `${selectedGuide.question} → ${selectedGuide.steps[0]}`,
                    );
                    setOpen(false);
                  }}
                  className="w-full rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-extrabold py-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {selectedGuide.actionLabel}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : matchingGuides.length === 0 ? (
              <p className="text-xs text-[#A69F92] text-center py-6">
                No encontré esa frase exacta. Prueba palabras como <strong>precio</strong>,{' '}
                <strong>foto</strong>, <strong>abono</strong>, <strong>bandeja</strong> o{' '}
                <strong>PDF</strong>.
              </p>
            ) : (
              matchingGuides.slice(0, 8).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGuide(g)}
                  className="w-full text-left rounded-xl border border-white/10 hover:border-[#D4AF37]/60 bg-[#141311] p-3 text-xs text-[#F7F5F0]/90 flex items-center justify-between gap-2 transition cursor-pointer"
                >
                  <span>{g.question}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </>
  );
}
