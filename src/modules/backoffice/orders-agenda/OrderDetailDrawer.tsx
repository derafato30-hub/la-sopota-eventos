import { useState, type FormEvent } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  Printer,
  Wallet,
  MessageCircle,
  MapPin,
  AlertTriangle,
  Ban,
  Pencil,
  Trash2,
  Save,
  RotateCcw,
  User,
  Phone,
  Calendar,
  Clock,
  DollarSign,
} from 'lucide-react';
import { formatLempiras } from '@/lib/pricing';
import { buildAdminDecisionWhatsAppMessage, buildWhatsAppUrl } from '@/lib/whatsapp';
import type { EventType, OrderStatus, PaymentMethod } from '@/types/domain';
import { useAuth } from '../auth/AuthContext';
import { Can } from '../auth/Can';
import { PAYMENT_METHOD_LABELS, useOpsStore, type OpsOrder } from '../store/opsStore';
import { printOrderComanda, type PrintFormat } from '../components/ComandaPrintHelper';
import { GlassInput, GlassTextarea } from '@/lib/components/GlassInput';

interface OrderDetailDrawerProps {
  order: OpsOrder;
  initialEditMode?: boolean;
  onClose: () => void;
}

export function OrderDetailDrawer({ order, initialEditMode = false, onClose }: OrderDetailDrawerProps) {
  const { user } = useAuth();
  const {
    payments,
    syncError,
    clearSyncError,
    approveOrder,
    denyOrder,
    markOrderDelivered,
    recordPayment,
    voidPayment,
    updateOrder,
    cancelOrder,
    deleteOrder,
  } = useOpsStore();

  // Estados de Edición Completa de Pedido
  const [isEditing, setIsEditing] = useState(initialEditMode);
  const [editName, setEditName] = useState(order.customerName);
  const [editPhone, setEditPhone] = useState(order.customerPhone);
  const [editEventType, setEditEventType] = useState<EventType>(order.eventType);
  const [editDate, setEditDate] = useState(order.eventDate);
  const [editTime, setEditTime] = useState(order.eventTime);
  const [editGuests, setEditGuests] = useState(order.guestCount ? String(order.guestCount) : '');
  const [editTotal, setEditTotal] = useState(String(order.totalAmount));
  const [editStatus, setEditStatus] = useState<OrderStatus>(order.status);
  const [editMobilization, setEditMobilization] = useState(order.hasCateringMobilization);
  const [editLocation, setEditLocation] = useState(order.locationNotes ?? '');
  const [editNotes, setEditNotes] = useState(order.notes ?? '');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Estados de Confirmación para Cancelar o Eliminar
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReasonInput, setCancelReasonInput] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const [printFormat, setPrintFormat] = useState<PrintFormat>('thermal_80mm');
  const [showPayForm, setShowPayForm] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('transferencia_bac');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const [denying, setDenying] = useState(false);
  const [denialReason, setDenialReason] = useState('');

  const [voidingId, setVoidingId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');

  const orderPayments = payments.filter((p) => p.orderId === order.id);
  const paidPct =
    order.totalAmount > 0 ? Math.min(100, Math.round((order.paidAmount / order.totalAmount) * 100)) : 0;

  const clientPhoneDigits = order.customerPhone.replace(/\D/g, '');
  const fullClientWa = clientPhoneDigits.length === 8 ? `504${clientPhoneDigits}` : clientPhoneDigits;

  const approvedWaUrl = buildWhatsAppUrl(
    buildAdminDecisionWhatsAppMessage({
      decision: 'approved',
      customerName: order.customerName,
      orderCode: order.orderCode,
      eventDate: order.eventDate,
      totalAmount: order.totalAmount,
    }),
    fullClientWa || undefined,
  );

  const deniedWaUrl = buildWhatsAppUrl(
    buildAdminDecisionWhatsAppMessage({
      decision: 'denied',
      customerName: order.customerName,
      orderCode: order.orderCode,
      eventDate: order.eventDate,
      totalAmount: order.totalAmount,
      reason: denialReason || order.denialReason,
    }),
    fullClientWa || undefined,
  );

  const handleRecordPayment = (e: FormEvent) => {
    e.preventDefault();
    const num = Number(payAmount);
    if (Number.isNaN(num) || num <= 0) return;

    recordPayment(order.id, {
      amount: num,
      method: payMethod,
      referenceNumber: payRef,
      paidAt: new Date().toISOString(),
      notes: payNotes,
      recordedByName: user?.fullName ?? 'Administrador',
    });

    setPayAmount('');
    setPayRef('');
    setPayNotes('');
    setShowPayForm(false);
  };

  const handleSaveOrderEdits = (e: FormEvent) => {
    e.preventDefault();
    const parsedGuests = editGuests.trim() ? parseInt(editGuests.trim(), 10) : undefined;
    const parsedTotal = parseFloat(editTotal.trim()) || order.totalAmount;

    updateOrder(order.id, {
      customerName: editName.trim() || order.customerName,
      customerPhone: editPhone.trim() || order.customerPhone,
      eventType: editEventType,
      eventDate: editDate || order.eventDate,
      eventTime: editTime || order.eventTime,
      guestCount: parsedGuests,
      totalAmount: parsedTotal,
      status: editStatus,
      hasCateringMobilization: editMobilization,
      locationNotes: editMobilization ? editLocation.trim() : undefined,
      notes: editNotes.trim() || undefined,
    });

    setSaveSuccessMsg('¡Cambios guardados con éxito!');
    setTimeout(() => {
      setSaveSuccessMsg(null);
      setIsEditing(false);
    }, 1000);
  };

  const handleConfirmCancel = () => {
    cancelOrder(order.id, cancelReasonInput.trim() || 'Cancelado desde panel de operaciones');
    setShowCancelModal(false);
  };

  const handleConfirmDelete = () => {
    deleteOrder(order.id);
    setShowDeleteModal(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-xl bg-[#1E1C19] border-l border-[#D4AF37]/25 h-full flex flex-col shadow-2xl relative">
        {/* Header con Acciones de Edición, Cancelación y Eliminación */}
        <div className="px-5 py-4 border-b border-white/10 bg-[#141311] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold text-[#D4AF37] tabular-nums">
                #{order.orderCode}
              </span>
              {order.isTestOrder && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                  PRUEBA
                </span>
              )}
              {order.status === 'cancelled' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-300">
                  CANCELADO
                </span>
              )}
              {order.isShortNotice && order.status !== 'cancelled' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 inline-flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> &lt; 3 días
                </span>
              )}
            </div>
            <h2 className="font-serif text-xl font-semibold mt-0.5">{order.customerName}</h2>
            <p className="text-xs text-[#A69F92]">
              Tel/WA: {order.customerPhone || 'No registrado'} · {order.eventDate} a las {order.eventTime}
              {order.guestCount ? ` · ${order.guestCount} personas` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Botón Editar Todo */}
            <button
              type="button"
              onClick={() => setIsEditing((v) => !v)}
              className={`p-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer border ${
                isEditing
                  ? 'bg-[#D4AF37] text-[#141311] border-[#D4AF37]'
                  : 'bg-white/5 hover:bg-white/10 text-[#D4AF37] border-[#D4AF37]/30'
              }`}
              title="Editar todos los datos del pedido"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isEditing ? 'Cerrar' : 'Editar'}</span>
            </button>

            {/* Botón Cancelar */}
            {order.status !== 'cancelled' && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="p-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition cursor-pointer"
                title="Cancelar pedido"
              >
                <Ban className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cancelar</span>
              </button>
            )}

            {/* Botón Eliminar Definitivamente */}
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="p-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 transition cursor-pointer"
              title="Eliminar pedido permanentemente"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Eliminar</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-[#A69F92] cursor-pointer ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {syncError && (
          <div className="mx-5 mt-3 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200 flex items-center justify-between gap-2">
            <span>{syncError}</span>
            <button
              type="button"
              onClick={clearSyncError}
              className="rounded-lg border border-red-400/30 px-2 py-0.5 hover:bg-red-500/20 cursor-pointer shrink-0"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Modal de Confirmación para Cancelar Pedido */}
        {showCancelModal && (
          <div className="absolute inset-0 z-40 bg-black/80 backdrop-blur-md p-6 flex items-center justify-center">
            <div className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-[#1E1C19] p-5 space-y-4 shadow-2xl">
              <div className="flex items-center gap-2.5 text-amber-400 font-semibold text-base">
                <Ban className="w-5 h-5" />
                <span>¿Cancelar pedido #{order.orderCode}?</span>
              </div>
              <p className="text-xs text-[#A69F92] leading-relaxed">
                El pedido pasará a estado <strong>Cancelado</strong> y todas sus bandejas de producción
                serán retiradas automáticamente del tablero de cocina (KDS).
              </p>
              <GlassInput
                label="Motivo de cancelación (opcional)"
                value={cancelReasonInput}
                onChange={(e) => setCancelReasonInput(e.target.value)}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold cursor-pointer hover:bg-white/5"
                >
                  Volver
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCancel}
                  className="rounded-xl bg-amber-500 hover:bg-amber-400 text-[#141311] font-bold px-4 py-2 text-xs cursor-pointer"
                >
                  Confirmar Cancelación
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Confirmación para Eliminar Pedido Definitivamente */}
        {showDeleteModal && (
          <div className="absolute inset-0 z-40 bg-black/85 backdrop-blur-md p-6 flex items-center justify-center">
            <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-[#1E1C19] p-5 space-y-4 shadow-2xl">
              <div className="flex items-center gap-2.5 text-red-400 font-semibold text-base">
                <Trash2 className="w-5 h-5" />
                <span>¿Eliminar pedido #{order.orderCode} definitivamente?</span>
              </div>
              <p className="text-xs text-[#A69F92] leading-relaxed">
                Esta acción eliminará por completo el pedido de <strong>{order.customerName}</strong>,
                sus registros de producción en cocina y sus abonos registrados. Esta acción no se puede deshacer.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold cursor-pointer hover:bg-white/5"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold px-4 py-2 text-xs cursor-pointer shadow-lg shadow-red-600/30"
                >
                  Sí, Eliminar Definitivamente
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Formulario de Edición Total de Pedido */}
          {isEditing && (
            <form
              onSubmit={handleSaveOrderEdits}
              className="rounded-2xl border border-[#D4AF37]/40 bg-[#141311]/90 backdrop-blur-xl p-4 space-y-3.5 shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-[#D4AF37]" />
                  <h3 className="text-sm font-semibold text-[#D4AF37]">
                    Editar Datos Completos del Pedido
                  </h3>
                </div>
                {saveSuccessMsg && (
                  <span className="text-xs text-emerald-400 font-semibold animate-pulse">
                    {saveSuccessMsg}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <GlassInput
                  label="Nombre del cliente / Empresa"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  icon={<User className="w-4 h-4" />}
                />
                <GlassInput
                  label="Teléfono WhatsApp"
                  type="tel"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  icon={<Phone className="w-4 h-4" />}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <GlassInput
                  label="Fecha del evento"
                  type="date"
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  icon={<Calendar className="w-4 h-4" />}
                />
                <GlassInput
                  label="Hora aproximada"
                  type="time"
                  required
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  icon={<Clock className="w-4 h-4" />}
                />
                <GlassInput
                  label="Número de personas (pax)"
                  type="number"
                  min={1}
                  value={editGuests}
                  onChange={(e) => setEditGuests(e.target.value)}
                  icon={<User className="w-4 h-4" />}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <GlassInput
                  label="Total acordado (L.)"
                  type="number"
                  min={1}
                  step="0.01"
                  required
                  value={editTotal}
                  onChange={(e) => setEditTotal(e.target.value)}
                  icon={<DollarSign className="w-4 h-4" />}
                />

                <div className="rounded-xl border border-white/12 bg-white/[0.03] backdrop-blur-md p-2">
                  <label className="block text-[10px] uppercase font-semibold text-[#D4AF37] px-1 mb-1">
                    Tipo de Evento
                  </label>
                  <select
                    value={editEventType}
                    onChange={(e) => setEditEventType(e.target.value as EventType)}
                    className="w-full rounded-lg bg-[#141311] border border-white/10 px-2 py-1.5 text-xs text-[#F7F5F0] focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="seasonal">Navideño</option>
                    <option value="corporate">Corporativo / Catering</option>
                    <option value="casual">Casual (Tacos/Pupusas)</option>
                    <option value="boquitas">Boquitas</option>
                    <option value="custom">Personalizado</option>
                  </select>
                </div>

                <div className="rounded-xl border border-white/12 bg-white/[0.03] backdrop-blur-md p-2">
                  <label className="block text-[10px] uppercase font-semibold text-[#D4AF37] px-1 mb-1">
                    Estado del Pedido
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                    className="w-full rounded-lg bg-[#141311] border border-white/10 px-2 py-1.5 text-xs text-[#F7F5F0] focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="pending_review">Pendiente de revisión</option>
                    <option value="approved">Aprobado</option>
                    <option value="confirmed">Confirmado</option>
                    <option value="in_preparation">En preparación</option>
                    <option value="ready">Listo para entrega</option>
                    <option value="delivered">Entregado</option>
                    <option value="denied">Denegado</option>
                    <option value="cancelled">Cancelado</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2">
                <label className="flex items-center gap-2.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editMobilization}
                    onChange={(e) => setEditMobilization(e.target.checked)}
                    className="accent-[#D4AF37] w-4 h-4"
                  />
                  <span>Incluye servicio de movilización / catering en el lugar</span>
                </label>
                {editMobilization && (
                  <GlassInput
                    label="Ubicación o detalles de montaje"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    icon={<MapPin className="w-4 h-4" />}
                  />
                )}
              </div>

              <GlassTextarea
                label="Notas internas / especificaciones de cocina"
                rows={2}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
              />

              <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold cursor-pointer hover:bg-white/5 inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Descartar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-bold px-4 py-2 text-xs cursor-pointer inline-flex items-center gap-1.5 shadow-lg shadow-[#D4AF37]/15"
                >
                  <Save className="w-3.5 h-3.5" />
                  Guardar Cambios
                </button>
              </div>
            </form>
          )}
          {/* Acciones de Aprobación / Denegación */}
          {order.status === 'pending_review' && (
            <Can permission="orders:approve_deny">
              <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-3">
                <p className="text-xs font-semibold text-amber-200">
                  Este pedido está pendiente de revisión de disponibilidad.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => approveOrder(order.id)}
                    className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#141311] font-bold px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Aceptar Cupo
                  </button>
                  <button
                    type="button"
                    onClick={() => setDenying((d) => !d)}
                    className="rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 font-bold px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    Denegar
                  </button>
                </div>

                {denying && (
                  <div className="pt-2 space-y-2">
                    <input
                      type="text"
                      value={denialReason}
                      onChange={(e) => setDenialReason(e.target.value)}
                      placeholder="Motivo de la denegación..."
                      className="w-full rounded-xl bg-[#141311] border border-red-500/40 px-3 py-2 text-xs focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          denyOrder(order.id, denialReason || 'Sin disponibilidad en agenda');
                          setDenying(false);
                        }}
                        className="rounded-lg bg-red-500 text-white font-bold px-3 py-1.5 text-xs cursor-pointer"
                      >
                        Confirmar Denegación
                      </button>
                      <a
                        href={deniedWaUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-white/15 px-3 py-1.5 text-xs inline-flex items-center gap-1 text-[#A69F92] hover:text-white"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Avisar por WA
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </Can>
          )}

          {/* Respuesta rápida a WhatsApp + Impresión Dual */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#141311] p-3">
            <div className="flex items-center gap-2">
              <select
                value={printFormat}
                onChange={(e) => setPrintFormat(e.target.value as PrintFormat)}
                className="rounded-lg bg-[#1E1C19] border border-white/15 px-2.5 py-1.5 text-xs"
              >
                <option value="thermal_80mm">Térmica 80mm</option>
                <option value="letter_a4">Hoja Carta / A4</option>
              </select>
              <Can permission="kds:print_comanda">
                <button
                  type="button"
                  onClick={() => printOrderComanda(order, printFormat)}
                  className="rounded-lg bg-[#282520] hover:border-[#D4AF37] border border-white/15 px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#D4AF37]" />
                  Imprimir Comanda
                </button>
              </Can>
            </div>

            <div className="flex items-center gap-2">
              {order.status !== 'denied' && (
                <a
                  href={approvedWaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/40 text-emerald-300 hover:bg-[#22C55E]/25 px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WA Confirmación
                </a>
              )}
              {order.status !== 'delivered' && order.status !== 'denied' && (
                <button
                  type="button"
                  onClick={() => markOrderDelivered(order.id)}
                  className="rounded-lg border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37]/15 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Marcar Entregado
                </button>
              )}
            </div>
          </div>

          {/* Modalidad / Logística */}
          {order.hasCateringMobilization && (
            <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-3.5 text-xs text-indigo-200 flex items-start gap-2">
              <MapPin className="w-4 h-4 text-indigo-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Con Movilización / Catering en Sitio</p>
                {order.locationNotes && <p className="mt-0.5 text-indigo-100/80">{order.locationNotes}</p>}
              </div>
            </div>
          )}

          {/* Detalle de Platillos */}
          <div className="space-y-2.5">
            <h3 className="text-xs uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
              Detalle del Pedido
            </h3>
            {order.items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-white/10 bg-[#141311] p-3.5 space-y-1.5"
              >
                <div className="flex justify-between gap-2 text-sm font-semibold">
                  <span>
                    {item.quantity}x {item.name}
                  </span>
                  <span className="text-[#D4AF37] tabular-nums">{formatLempiras(item.lineTotal)}</span>
                </div>
                {item.details.length > 0 && (
                  <ul className="text-xs text-[#A69F92] space-y-0.5 pl-3">
                    {item.details.map((d) => (
                      <li key={d}>• {d}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            {order.notes && (
              <p className="text-xs text-[#A69F92] bg-[#141311] rounded-xl p-3 border border-white/5">
                <strong className="text-[#F7F5F0]">Notas:</strong> {order.notes}
              </p>
            )}
          </div>

          {/* Control Financiero Flexible (Abonos Parciales) */}
          <Can permission="finance:view_payments">
            <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#141311] p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#D4AF37]" />
                  Estado de Pagos y Abonos Flexibles
                </h3>
                <span className="text-xs font-bold text-[#D4AF37] tabular-nums">{paidPct}% pagado</span>
              </div>

              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all ${paidPct >= 100 ? 'bg-emerald-400' : 'bg-[#D4AF37]'}`}
                  style={{ width: `${paidPct}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#1E1C19] p-2.5">
                  <p className="text-[11px] text-[#A69F92]">Total</p>
                  <p className="text-sm font-bold tabular-nums">{formatLempiras(order.totalAmount)}</p>
                </div>
                <div className="rounded-xl bg-[#1E1C19] p-2.5">
                  <p className="text-[11px] text-[#A69F92]">Abonado</p>
                  <p className="text-sm font-bold text-emerald-400 tabular-nums">
                    {formatLempiras(order.paidAmount)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#1E1C19] p-2.5">
                  <p className="text-[11px] text-[#A69F92]">Saldo</p>
                  <p className="text-sm font-bold text-amber-300 tabular-nums">
                    {formatLempiras(order.balanceDue)}
                  </p>
                </div>
              </div>

              {/* Botón y formulario de abono flexible */}
              <Can permission="finance:record_payment">
                {order.balanceDue > 0 && !showPayForm && (
                  <button
                    type="button"
                    onClick={() => {
                      setPayAmount(String(order.balanceDue));
                      setShowPayForm(true);
                    }}
                    className="w-full rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-bold py-2.5 text-xs sm:text-sm cursor-pointer"
                  >
                    + Registrar Abono Parcial o Total
                  </button>
                )}

                {showPayForm && (
                  <form onSubmit={handleRecordPayment} className="space-y-3 pt-3 border-t border-white/10">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-[#A69F92] mb-1">Monto (L.) *</label>
                        <input
                          type="number"
                          min={1}
                          step="0.01"
                          required
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          placeholder="Monto"
                          className="w-full rounded-lg bg-[#1E1C19] border border-white/15 px-3 py-2 text-sm tabular-nums focus:border-[#D4AF37] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#A69F92] mb-1">Método de Pago *</label>
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                          className="w-full rounded-lg bg-[#1E1C19] border border-white/15 px-2.5 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
                        >
                          {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder="No. comprobante"
                        className="rounded-lg bg-[#1E1C19] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={payNotes}
                        onChange={(e) => setPayNotes(e.target.value)}
                        placeholder="Concepto o nota"
                        className="rounded-lg bg-[#1E1C19] border border-white/15 px-3 py-2 text-xs focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setShowPayForm(false)}
                        className="rounded-lg border border-white/15 px-3 py-1.5 text-xs cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="rounded-lg bg-emerald-500 text-[#141311] font-bold px-4 py-1.5 text-xs cursor-pointer"
                      >
                        Guardar Abono
                      </button>
                    </div>
                  </form>
                )}
              </Can>

              {/* Historial de Abonos */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <p className="text-[11px] uppercase tracking-wider text-[#A69F92]">
                  Historial de Movimientos ({orderPayments.length})
                </p>
                {orderPayments.length === 0 ? (
                  <p className="text-xs text-[#A69F92]">Sin abonos registrados aún.</p>
                ) : (
                  orderPayments.map((p) => (
                    <div
                      key={p.id}
                      className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                        p.isVoided
                          ? 'border-red-500/25 bg-red-500/5 opacity-60'
                          : 'border-white/10 bg-[#1E1C19]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-bold tabular-nums ${p.isVoided ? 'line-through text-red-300' : 'text-emerald-400'}`}>
                          {formatLempiras(p.amount)} · {PAYMENT_METHOD_LABELS[p.method]}
                        </span>
                        <span className="text-[11px] text-[#A69F92]">
                          {p.paidAt.slice(0, 10)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#A69F92]">
                        <span>
                          {p.referenceNumber ? `Ref: ${p.referenceNumber}` : 'Sin ref.'}
                          {p.notes ? ` · ${p.notes}` : ''}
                          {p.isVoided ? ` · ANULADO (${p.voidReason})` : ''}
                        </span>
                        {!p.isVoided && (
                          <Can permission="finance:void_payment">
                            <button
                              type="button"
                              onClick={() => setVoidingId(voidingId === p.id ? null : p.id)}
                              className="text-red-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Ban className="w-3 h-3" /> Anular
                            </button>
                          </Can>
                        )}
                      </div>

                      {voidingId === p.id && (
                        <div className="pt-2 flex gap-2">
                          <input
                            type="text"
                            value={voidReason}
                            onChange={(e) => setVoidReason(e.target.value)}
                            placeholder="Justificación de anulación auditada..."
                            className="flex-1 rounded-lg bg-[#141311] border border-red-500/40 px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const finalReason = voidReason.trim() || 'Anulado por error de registro';
                              voidPayment(p.id, finalReason);
                              setVoidingId(null);
                              setVoidReason('');
                            }}
                            className="rounded-lg bg-red-500 hover:bg-red-400 text-white font-bold px-3 py-1.5 text-xs cursor-pointer"
                          >
                            Confirmar
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </Can>
        </div>
      </div>
    </div>
  );
}
