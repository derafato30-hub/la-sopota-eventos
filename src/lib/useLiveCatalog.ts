import { useMemo } from 'react';
import { useDynamicCatalogStore } from './dynamicCatalogStore';
import type { CatalogProductItem } from '@/data/fullCatalogData';

/**
 * Superpone precios, nombres y disponibilidad editados en Pilar 3 sobre cualquier
 * lista base de productos del Pilar 2 (principio Cero Hardcoding Público).
 */
export function useOverlayCatalogItems<T extends Pick<CatalogProductItem, 'sku' | 'name' | 'price' | 'compareAtPrice'>>(
  baseItems: T[],
): T[] {
  const products = useDynamicCatalogStore((s) => s.products);

  return useMemo(() => {
    const map = new Map(products.map((p) => [p.sku, p]));
    return baseItems
      .filter((item) => {
        const live = map.get(item.sku);
        return live ? live.isAvailable : true;
      })
      .map((item) => {
        const live = map.get(item.sku);
        if (!live) return item;
        return {
          ...item,
          name: live.name,
          price: live.price,
          compareAtPrice: live.compareAtPrice,
        };
      });
  }, [baseItems, products]);
}
