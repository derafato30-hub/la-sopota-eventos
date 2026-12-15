import { describe, expect, it } from 'vitest';
import { useCmsStore } from '../cmsStore';

describe('Mini-CMS Estilo Shopify (cmsStore) — Borrador, Publicar y Revertir', () => {
  it('mantiene aislados los cambios de borrador hasta publicar y permite revertir', () => {
    const heroId = 'sec-hero';
    const originalPublished = String(
      useCmsStore.getState().sections.find((s) => s.id === heroId)?.publishedConfig.headline,
    );

    // Editar borrador NO altera la página pública publicada
    useCmsStore.getState().updateSectionDraft(heroId, { headline: 'Nuevo Titular en Borrador' });
    let hero = useCmsStore.getState().sections.find((s) => s.id === heroId)!;
    expect(hero.draftConfig.headline).toBe('Nuevo Titular en Borrador');
    expect(hero.publishedConfig.headline).toBe(originalPublished);
    expect(useCmsStore.getState().hasUnpublishedChanges).toBe(true);

    // Publicar en vivo
    useCmsStore.getState().publishAllDrafts();
    hero = useCmsStore.getState().sections.find((s) => s.id === heroId)!;
    expect(hero.publishedConfig.headline).toBe('Nuevo Titular en Borrador');
    expect(useCmsStore.getState().hasUnpublishedChanges).toBe(false);

    // Revertir a versión anterior
    const reverted = useCmsStore.getState().revertToPreviousPublished();
    expect(reverted).toBe(true);
    hero = useCmsStore.getState().sections.find((s) => s.id === heroId)!;
    expect(hero.publishedConfig.headline).toBe(originalPublished);
  });
});
