import { describe, expect, it } from 'vitest';
import {
  buildAdminDecisionWhatsAppMessage,
  buildClientOrderWhatsAppMessage,
  buildWhatsAppUrl,
} from '../whatsapp';

describe('Plantillas y Enlaces WhatsApp (+504 9808-7101)', () => {
  it('genera enlace wa.me con el número oficial de La Sopota', () => {
    const url = buildWhatsAppUrl('Hola La Sopota');
    expect(url).toBe('https://wa.me/50498087101?text=Hola%20La%20Sopota');
  });

  it('arma el mensaje de pedido con código, advertencia < 3 días y aviso de movilización', () => {
    const msg = buildClientOrderWhatsAppMessage({
      orderCode: 'LSP-2026-0042',
      customerName: 'Carlos Mejía',
      eventDate: '2026-12-24',
      eventTime: '17:00',
      eventTypeLabel: 'Eventos Casuales',
      lines: ['25x Plato #2 — 2 Tacos y 1 Gringa (L. 3,500)'],
      totalAmount: 3500,
      isShortNotice: true,
      onsiteNotice: 'La movilización conlleva un costo extra según zona.',
      locationNotes: 'Col. Brisas del Humuya',
    });

    expect(msg).toContain('#LSP-2026-0042');
    expect(msg).toContain('L. 3,500');
    expect(msg).toContain('Col. Brisas del Humuya');
    expect(msg).toContain('menos de 3 días');
  });

  it('arma mensajes de aprobación y denegación desde el Pilar 3', () => {
    const ok = buildAdminDecisionWhatsAppMessage({
      decision: 'approved',
      customerName: 'Ana',
      orderCode: 'LSP-2026-0010',
      eventDate: '2026-12-24',
      totalAmount: 1600,
    });
    expect(ok).toContain('L. 800');
    expect(ok).toContain('#LSP-2026-0010');

    const denied = buildAdminDecisionWhatsAppMessage({
      decision: 'denied',
      customerName: 'Ana',
      orderCode: 'LSP-2026-0010',
      eventDate: '2026-12-24',
      totalAmount: 1600,
      reason: 'cupo lleno para las 6:00 PM',
    });
    expect(denied).toContain('cupo lleno para las 6:00 PM');
  });
});
