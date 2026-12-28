import { describe, expect, it } from 'vitest';
import { buildKdsTraySummary, explodeChristmasComboToKdsUnits } from '../kitchen-batching';

describe('Motor KDS por Bandejas — La Sopota Eventos', () => {
  it('explota Fiesta de Fin de Año (20 pax) con mezcla de carnes y etiqueta dual 20pax / 2x10pax', () => {
    const units = explodeChristmasComboToKdsUnits({
      orderId: 'ord-1',
      orderCode: 'LSP-2026-0042',
      customerName: 'María Fernanda López',
      eventDate: '2026-12-24',
      eventTime: '16:00',
      comboSku: 'NAV-CMB20-FINANIO',
      servingsPax: 20,
      quantity: 1,
      selectedProteins: [
        { key: 'pierna_horneada', name: 'Pierna horneada', count: 1 },
        { key: 'costilla_tradicional', name: 'Costilla tradicional', count: 1 },
      ],
      selectedSides: [
        { key: 'arroz_navideno', name: 'Arroz navideño', category: 'arroz' },
        { key: 'ensalada_waldorf', name: 'Ensalada Waldorf', category: 'ensalada' },
        { key: 'pure_papas', name: 'Puré de papas cremoso', category: 'papa_vegetal' },
      ],
    });

    // 2 pollos grandes + 1 pierna + 1 costilla + 3 guarniciones + 1 pack 20 panecillos = 8 unidades físicas
    expect(units).toHaveLength(8);
    const arroz = units.find((u) => u.unitKey === 'arroz_navideno__20pax');
    expect(arroz?.traySizeLabel).toBe('1 bandeja de 20 personas / 2 bandejas de 10 personas');
  });

  it('agrupa correctamente el resumen inferior por bandeja entre múltiples clientes (Total, Listos, Faltan)', () => {
    const client1Units = explodeChristmasComboToKdsUnits({
      orderId: 'ord-c1',
      orderCode: 'LSP-2026-0001',
      customerName: 'Cliente 1',
      eventDate: '2026-12-24',
      eventTime: '14:00',
      comboSku: 'NAV-CMB5-TRADICION',
      servingsPax: 5,
      quantity: 2, // 2 bandejas de Arroz navideño 5 pax
      selectedSides: [{ key: 'arroz_navideno', name: 'Arroz navideño', category: 'arroz' }],
    });

    const client2Units = explodeChristmasComboToKdsUnits({
      orderId: 'ord-c2',
      orderCode: 'LSP-2026-0002',
      customerName: 'Cliente 2',
      eventDate: '2026-12-24',
      eventTime: '15:00',
      comboSku: 'NAV-CMB5-TRADICION',
      servingsPax: 5,
      quantity: 3, // 3 bandejas de Arroz navideño 5 pax
      selectedSides: [{ key: 'arroz_navideno', name: 'Arroz navideño', category: 'arroz' }],
    });

    const allUnits = [...client1Units, ...client2Units];
    // Marcar 2 bandejas de arroz navideño como servidas
    const arrozUnits = allUnits.filter((u) => u.unitKey === 'arroz_navideno__5pax');
    expect(arrozUnits).toHaveLength(5);
    arrozUnits[0].isServed = true;
    arrozUnits[1].isServed = true;

    const summary = buildKdsTraySummary(allUnits);
    const arrozCard = summary.find((c) => c.unitKey === 'arroz_navideno__5pax');
    expect(arrozCard).toBeDefined();
    expect(arrozCard?.total).toBe(5);
    expect(arrozCard?.served).toBe(2);
    expect(arrozCard?.pending).toBe(3);
    expect(arrozCard?.isAllDone).toBe(false);
  });

  it('unifica combos y pedidos individuales en una sola tarjeta sin distinción ni etiqueta (COMBO)', () => {
    const comboUnits = explodeChristmasComboToKdsUnits({
      orderId: 'ord-combo',
      orderCode: 'LSP-2026-0100',
      customerName: 'Cliente Combo',
      eventDate: '2026-12-24',
      eventTime: '17:00',
      comboSku: 'NAV-CMB5-NOCHEBUENA',
      servingsPax: 5,
      quantity: 5,
      selectedSides: [],
    });

    const singleUnits = Array.from({ length: 5 }, (_, idx) => ({
      id: `ord-single-${idx}`,
      orderId: 'ord-single',
      orderCode: 'LSP-2026-0101',
      customerName: 'Cliente Individual',
      eventDate: '2026-12-24',
      eventTime: '17:00',
      unitKey: 'nav-pro-pollo-4-6lb__unidad',
      unitLabel: 'Pollo horneado tradicional (4 a 6 libras)',
      traySizeLabel: 'Unidad',
      category: 'ave' as const,
      trayIndex: idx + 1,
      trayTotalForItem: 5,
      isServed: false,
    }));

    const summary = buildKdsTraySummary([...comboUnits, ...singleUnits]);
    const polloCards = summary.filter((c) =>
      c.unitLabel.toLowerCase().includes('pollo horneado tradicional'),
    );
    expect(polloCards).toHaveLength(1);
    expect(polloCards[0].total).toBe(10);
    expect(polloCards[0].unitLabel).toBe('Pollo horneado tradicional (4 a 6 libras)');
  });

  it('unifica "Pollo relleno (4 a 6 lbs)" con "Pollo horneado tradicional relleno (4 a 6 libras)"', () => {
    const summary = buildKdsTraySummary([
      {
        id: 'u1',
        orderId: 'o1',
        orderCode: 'LSP-1',
        customerName: 'Aleida',
        eventDate: '2026-12-24',
        eventTime: '17:00',
        unitKey: 'k1',
        unitLabel: 'Pollo horneado tradicional relleno (4 a 6 libras)',
        traySizeLabel: 'Unidad',
        category: 'ave',
        trayIndex: 1,
        trayTotalForItem: 1,
        isServed: false,
      },
      {
        id: 'u2',
        orderId: 'o2',
        orderCode: 'LSP-2',
        customerName: 'Daniela',
        eventDate: '2026-12-24',
        eventTime: '17:00',
        unitKey: 'k2',
        unitLabel: 'Pollo relleno (4 a 6 lbs) (+L. 80) (COMBO)',
        traySizeLabel: 'Unidad',
        category: 'ave',
        trayIndex: 1,
        trayTotalForItem: 1,
        isServed: false,
      },
    ]);
    expect(summary).toHaveLength(1);
    expect(summary[0].total).toBe(2);
    expect(summary[0].unitLabel).toBe('Pollo horneado tradicional relleno (4 a 6 libras)');
  });
});
