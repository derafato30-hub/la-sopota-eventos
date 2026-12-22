import { useMemo, useState, type FormEvent } from 'react';
import {
  ShoppingBag,
  X,
  Trash2,
  Plus,
  Minus,
  AlertTriangle,
  MessageCircle,
  CheckCircle2,
  Copy,
  Check,
  MapPin,
  User,
  Phone,
  Calendar,
  Clock,
} from 'lucide-react';
import { GlassInput, GlassTextarea } from '@/lib/components/GlassInput';
import { useCartStore } from '../store/cartStore';
import { useDynamicCatalogStore } from '@/lib/dynamicCatalogStore';
import {
  calculateTorrejasPricing,
  evaluateCasualOrderModality,
  formatLempiras,
  isShortNoticeDate,
  TORREJAS_SKU,
  validateBoquitasOrder,
} from '@/lib/pricing';
import { submitPublicOrder, type SubmitOrderResult } from '@/lib/orderService';

interface CheckoutDrawerProps {
  sourceLandingSlug?: string;
  utm?: Record<string, string>;
}

function getSuggestedDateIso(daysAhead = 3): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export function CheckoutDrawer({ sourceLandingSlug, utm }: CheckoutDrawerProps) {
  const { items, updateQuantity, removeItem, clearCart } = useCartStore();
  const rulesByMenu = useDynamicCatalogStore((s) => s.rulesByMenu);

  const boquitasMin = rulesByMenu['boquitas-navidenas']?.minQuantity ?? 25;
  const casualOnsiteThreshold = rulesByMenu['eventos-casuales']?.onsiteThresholdQty ?? 25;
  const shortNoticeDays = rulesByMenu['navidad-2026']?.shortNoticeDays ?? 3;

  const [open, setOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [eventDate, setEventDate] = useState(() => getSuggestedDateIso(3));
  const [eventTime, setEventTime] = useState('17:00');
  const [notes, setNotes] = useState('');
  const [onsiteRequested, setOnsiteRequested] = useState(false);
  const [locationNotes, setLocationNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<SubmitOrderResult | null>(null);
  const [copied, setCopied] = useState(false);

  const totalItemsCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const grandTotal = items.reduce((sum, i) => sum + i.lineTotal, 0);

  const torrejasCount = items
    .filter((i) => i.categoryKind === 'boquita' && i.sku === TORREJAS_SKU)
    .reduce((sum, i) => sum + i.quantity, 0);
  const torrejasCheck = calculateTorrejasPricing(torrejasCount);
  const torrejasInvalid = torrejasCount > 0 && !torrejasCheck.isValidMinimum;

  const boquitasCount = items
    .filter((i) => i.categoryKind === 'boquita' && i.sku !== TORREJAS_SKU)
    .reduce((sum, i) => sum + i.quantity, 0);
  const boquitasCheck = validateBoquitasOrder(boquitasCount, 20, boquitasMin);
  const regularBoquitasInvalid = boquitasCount > 0 && !boquitasCheck.isValidMinimum;
  const boquitasInvalid = torrejasInvalid || regularBoquitasInvalid;

  const hasCorporate = items.some((i) => i.categoryKind === 'corporate_package');
  const casualPlates = items
    .filter((i) => i.categoryKind === 'casual_plate')
    .reduce((sum, i) => sum + i.quantity, 0);
  const casualModality = evaluateCasualOrderModality(casualPlates, casualOnsiteThreshold);

  // Solo Corporativos o Casuales >= umbral habilitan opción de servicio/movilización en el lugar
  const canRequestOnsite = hasCorporate || casualModality.canPrepareOnsite;

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const shortNotice = isShortNoticeDate(eventDate, todayIso, shortNoticeDays);

  const handleConfirmOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || boquitasInvalid) return;
    setSubmitError(null);
    setSubmitting(true);

    try {
      const result = await submitPublicOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        eventDate,
        eventTime,
        notes: notes.trim(),
        onsiteRequested: canRequestOnsite && onsiteRequested,
        locationNotes: canRequestOnsite && onsiteRequested ? locationNotes.trim() : '',
        items,
        sourceLandingSlug,
        utm,
      });
      setConfirmation(result);
      clearCart();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'No se pudo procesar tu pedido.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySummary = async () => {
    if (!confirmation) return;
    await navigator.clipboard.writeText(confirmation.whatsappMessage);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      {/* Barra fija inferior (Zona del pulgar en móvil + botón flotante en escritorio) */}
      {(items.length > 0 || confirmation) && !open && (
        <div className="fixed bottom-0 inset-x-0 z-40 p-3 sm:p-4 pointer-events-none">
          <div className="max-w-4xl mx-auto flex justify-end">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="pointer-events-auto w-full sm:w-auto rounded-2xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] shadow-2xl shadow-black/70 px-5 py-3.5 flex items-center justify-between sm:justify-center gap-5 font-bold transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 text-sm">
                <span className="w-7 h-7 rounded-full bg-[#141311] text-[#D4AF37] text-xs font-extrabold flex items-center justify-center tabular-nums">
                  {totalItemsCount}
                </span>
                <span>{confirmation ? 'Ver Confirmación' : 'Ver Resumen y Confirmar'}</span>
              </span>
              {!confirmation && (
                <span className="text-base font-extrabold tabular-nums">
                  {formatLempiras(grandTotal)}
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Drawer Lateral / Modal de Checkout */}
      {open && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-lg bg-[#1E1C19] border-l border-[#D4AF37]/25 h-full flex flex-col shadow-2xl">
            {/* Header */}
            <div className="px-5 py-4 border-b border-white/10 bg-[#141311] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#D4AF37]" />
                <h2 className="font-serif text-lg font-semibold">
                  {confirmation ? '¡Pedido Registrado!' : 'Resumen de tu Pedido'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  if (confirmation) setConfirmation(null);
                }}
                aria-label="Cerrar resumen"
                className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-[#A69F92] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Contenido */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {confirmation ? (
                <div className="space-y-5 text-center py-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-9 h-9 text-emerald-400" />
                  </div>
                  <div>
                    <span className="text-xs uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
                      Código de Seguimiento
                    </span>
                    <h3 className="text-2xl font-extrabold text-[#F7F5F0] mt-1 tabular-nums">
                      #{confirmation.orderCode}
                    </h3>
                    <p className="text-sm text-[#A69F92] mt-2">
                      Tu solicitud quedó registrada en nuestro sistema por un total estimado de{' '}
                      <strong className="text-[#D4AF37] tabular-nums">
                        {formatLempiras(confirmation.verifiedTotal)}
                      </strong>
                      . Envía ahora el resumen a nuestro WhatsApp para confirmar cupo y coordinar tu anticipo.
                    </p>
                  </div>

                  <a
                    href={confirmation.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#141311] font-extrabold py-4 px-5 text-sm inline-flex items-center justify-center gap-2 transition shadow-lg"
                  >
                    <MessageCircle className="w-5 h-5" />
                    Enviar Pedido por WhatsApp (+504 9808-7101)
                  </a>

                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="w-full rounded-xl border border-white/15 bg-[#141311] hover:border-[#D4AF37]/50 py-3 px-4 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    {copied ? '¡Resumen copiado!' : 'Copiar resumen de texto'}
                  </button>

                  <pre className="text-left text-xs text-[#A69F92] whitespace-pre-wrap rounded-xl bg-[#141311] border border-white/10 p-4 font-sans leading-relaxed">
                    {confirmation.whatsappMessage}
                  </pre>
                </div>
              ) : items.length === 0 ? (
                <div className="text-center py-12 text-[#A69F92] text-sm">
                  Tu pedido está vacío. Agrega tus platillos favoritos para continuar.
                </div>
              ) : (
                <>
                  {/* Lista de ítems */}
                  <div className="space-y-2.5">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-white/10 bg-[#141311] p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold leading-snug">{item.name}</p>
                            {item.details.length > 0 && (
                              <ul className="mt-1 space-y-0.5 text-[11px] text-[#A69F92]">
                                {item.details.map((d) => (
                                  <li key={d}>• {d}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label="Eliminar"
                            className="p-1.5 text-[#A69F92] hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-white/5">
                          <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1E1C19]">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="p-1.5 text-[#A69F92] hover:text-white cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-bold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="p-1.5 text-[#A69F92] hover:text-white cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-sm font-bold text-[#D4AF37] tabular-nums">
                            {formatLempiras(item.lineTotal)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Alerta si boquitas < 25 o torrejas < 6 */}
                  {boquitasInvalid && (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                      <div className="space-y-1">
                        {torrejasInvalid && (
                          <p>
                            El mínimo para pedir <strong>Torrejas</strong> es de <strong>6 unidades</strong>. Llevas{' '}
                            {torrejasCount} (te faltan {torrejasCheck.missingUnits}).
                          </p>
                        )}
                        {regularBoquitasInvalid && (
                          <p>
                            El mínimo para pedir Boquitas Navideñas es de <strong>{boquitasMin} unidades</strong>. Llevas{' '}
                            {boquitasCount} (te faltan {boquitasCheck.missingUnits}).
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Formulario rápido con efectos cristal y animaciones fluidas */}
                  <form id="checkout-form" onSubmit={handleConfirmOrder} className="space-y-3 pt-3 border-t border-white/10">
                    <h3 className="text-xs uppercase tracking-wider font-semibold text-[#D4AF37]">
                      Tus Datos para Reservar
                    </h3>

                    <GlassInput
                      label="Nombre completo"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      icon={<User className="w-4 h-4" />}
                    />

                    <GlassInput
                      label="Teléfono WhatsApp"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      icon={<Phone className="w-4 h-4" />}
                    />

                    <div className="grid grid-cols-2 gap-2.5">
                      <GlassInput
                        label="Fecha del evento"
                        type="date"
                        required
                        value={eventDate}
                        onChange={(e) => setEventDate(e.target.value)}
                        icon={<Calendar className="w-4 h-4" />}
                      />
                      <GlassInput
                        label="Hora estimada"
                        type="time"
                        required
                        value={eventTime}
                        onChange={(e) => setEventTime(e.target.value)}
                        icon={<Clock className="w-4 h-4" />}
                      />
                    </div>

                    {shortNotice && (
                      <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Menos de 3 días de antelación:</strong> Tu pedido se enviará sujeto
                          a confirmación de disponibilidad por nuestro administrador.
                        </span>
                      </div>
                    )}

                    {/* Condicional: Servicio en sitio SOLO para Corporativos o Casuales >= 25 platos */}
                    {canRequestOnsite && (
                      <div className="rounded-xl border border-[#D4AF37]/35 bg-white/[0.03] backdrop-blur-md p-3.5 space-y-2.5">
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={onsiteRequested}
                            onChange={(e) => setOnsiteRequested(e.target.checked)}
                            className="mt-1 accent-[#D4AF37] w-4 h-4"
                          />
                          <span className="text-xs leading-relaxed">
                            <strong className="text-[#F7F5F0] inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
                              Solicitar preparación / servicio en el lugar del evento
                            </strong>
                            <span className="block text-amber-300 mt-0.5">
                              La movilización conlleva un costo extra según ubicación (confirmado por WhatsApp).
                            </span>
                          </span>
                        </label>

                        {onsiteRequested && (
                          <GlassInput
                            label="Dirección o punto de entrega"
                            required
                            value={locationNotes}
                            onChange={(e) => setLocationNotes(e.target.value)}
                            icon={<MapPin className="w-4 h-4" />}
                          />
                        )}
                      </div>
                    )}

                    <GlassTextarea
                      label="Indicaciones o notas adicionales (opcional)"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />

                    {submitError && (
                      <p className="text-xs text-red-400">{submitError}</p>
                    )}
                  </form>
                </>
              )}
            </div>

            {/* Footer Checkout */}
            {!confirmation && items.length > 0 && (
              <div className="px-5 py-4 border-t border-white/10 bg-[#141311] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#A69F92]">Total estimado del pedido</span>
                  <span className="text-xl font-extrabold text-[#D4AF37] tabular-nums">
                    {formatLempiras(grandTotal)}
                  </span>
                </div>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting || boquitasInvalid}
                  className="w-full rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-[#141311] font-extrabold py-3.5 text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  {submitting ? 'Registrando pedido...' : 'Confirmar Pedido y Abrir WhatsApp'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
