import { useCmsStore } from '@/lib/cmsStore';
import { PublicSiteRenderer } from './PublicSiteRenderer';

/**
 * Pilar 1 — Página Pública Permanente.
 * Solo lee la versión publicada (publishedConfig) del Mini-CMS estilo Shopify.
 * Cero código del editor, cero botones administrativos.
 */
export function PublicSitePage() {
  const { settings, sections } = useCmsStore();

  return (
    <PublicSiteRenderer
      settings={settings}
      sections={sections}
      previewMode="published"
    />
  );
}
