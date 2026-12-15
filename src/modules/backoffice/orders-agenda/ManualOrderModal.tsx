import { useState, type FormEvent } from 'react';
import { X, PlusCircle, Calendar, Clock, User, Phone, DollarSign, FileText, MapPin } from 'lucide-react';
import type { EventType } from '@/types/domain';
import { useOpsStore } from '../store/opsStore';
import { GlassInput, GlassTextarea } from '@/lib/components/GlassInput';

interface ManualOrderModalProps {
  isSandboxAccount: boolean;
  onClose: () => void;
}

export function ManualOrderModal({ isSandboxAccount, onClose }: ManualOrderModalProps) {
  const createManualOrder = useOpsStore((s) => s.createManualOrder);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [eventType, setEventType] = useState<EventType>('seasonal');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [eventTime, setEventTime] = useState('16:00');
  const [hasCateringMobilization, setHasCateringMobilization] = useState(false);
  const [locationNotes, setLocationNotes] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericTotal = Number(totalAmount);
    if (!customerName.trim() || !itemDescription.trim() || Number.isNaN(numericTotal) || numericTotal <= 0) {
      return;
    }

    createManualOrder({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      eventType,
      eventDate,
      eventTime,
      hasCateringMobilization,
      locationNotes: hasCateringMobilization ? locationNotes.trim() : undefined,
      itemDescription: itemDescription.trim(),
      totalAmount: numericTotal,
      notes: notes.trim() || undefined,
      isTestOrder: isSandboxAccount,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#1E1C19]/90 backdrop-blur-2xl overflow-hidden shadow-2xl shadow-black/60">
        <div className="px-5 py-4 border-b border-white/10 bg-[#141311]/80 backdrop-blur-md flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="font-serif text-lg font-semibold">Registrar Pedido Manual (WhatsApp)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[#A69F92] cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <GlassInput
              label="Nombre del cliente / Empresa"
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-white/12 bg-white/[0.03] backdrop-blur-md p-2">
              <label className="block text-[10px] uppercase font-semibold text-[#D4AF37] px-1 mb-1">
                Tipo de Evento
              </label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as EventType)}
                className="w-full rounded-lg bg-[#141311] border border-white/10 px-2.5 py-1.5 text-xs text-[#F7F5F0] focus:border-[#D4AF37] focus:outline-none"
              >
                <option value="seasonal">Navideño</option>
                <option value="corporate">Corporativo</option>
                <option value="casual">Casual (Tacos/Pupusas)</option>
                <option value="boquitas">Boquitas</option>
                <option value="custom">Personalizado</option>
              </select>
            </div>
            <GlassInput
              label="Fecha"
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              icon={<Calendar className="w-4 h-4" />}
            />
            <GlassInput
              label="Hora"
              type="time"
              required
              value={eventTime}
              onChange={(e) => setEventTime(e.target.value)}
              icon={<Clock className="w-4 h-4" />}
            />
          </div>

          <GlassInput
            label="Descripción del pedido o menú"
            required
            value={itemDescription}
            onChange={(e) => setItemDescription(e.target.value)}
            icon={<FileText className="w-4 h-4" />}
          />

          <GlassInput
            label="Total acordado (Lempiras)"
            type="number"
            min={1}
            step="0.01"
            required
            value={totalAmount}
            onChange={(e) => setTotalAmount(e.target.value)}
            icon={<DollarSign className="w-4 h-4" />}
          />

          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2">
            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={hasCateringMobilization}
                onChange={(e) => setHasCateringMobilization(e.target.checked)}
                className="accent-[#D4AF37] w-4 h-4"
              />
              <span>Incluye movilización / servicio de catering en sitio</span>
            </label>

            {hasCateringMobilization && (
              <GlassInput
                label="Lugar de entrega o montaje"
                value={locationNotes}
                onChange={(e) => setLocationNotes(e.target.value)}
                icon={<MapPin className="w-4 h-4" />}
              />
            )}
          </div>

          <GlassTextarea
            label="Notas internas / cocina (opcional)"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold cursor-pointer hover:bg-white/5 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] text-[#141311] font-bold px-5 py-2.5 text-xs sm:text-sm cursor-pointer shadow-lg shadow-[#D4AF37]/15 transition"
            >
              Guardar Pedido
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
