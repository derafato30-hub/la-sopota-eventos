import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ENV, isOpsSubdomain } from '@/lib/env';
import { useCmsStore } from '@/lib/cmsStore';
import { useDynamicCatalogStore } from '@/lib/dynamicCatalogStore';
import { PublicSitePage } from '@/modules/public-site/PublicSitePage';
import { OrderingPage } from '@/modules/ordering/OrderingPage';

// Aislamiento estricto: el código del Pilar 3 jamás se descarga en visitas públicas
const BackofficeApp = lazy(() => import('@/modules/backoffice/BackofficeApp'));

function OpsSuspenseFallback() {
  return (
    <div className="min-h-screen bg-[#141311] flex items-center justify-center text-[#D4AF37] text-sm">
      Cargando entorno privado...
    </div>
  );
}

export function AppRouter() {
  useEffect(() => {
    void useCmsStore.getState().syncFromSupabase(false);
    void useDynamicCatalogStore.getState().syncFromSupabase();
  }, []);

  // Modo Subdominio: ops.tudominio.com sirve exclusivamente el Pilar 3
  if (isOpsSubdomain()) {
    return (
      <BrowserRouter>
        <Suspense fallback={<OpsSuspenseFallback />}>
          <Routes>
            <Route path="/*" element={<BackofficeApp />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    );
  }

  // Modo Ruta Privada (path) o Dominio Público Principal
  const adminBasePath = `/${ENV.adminPath}`;

  return (
    <BrowserRouter>
      <Routes>
        {/* PILAR 1: Página Pública */}
        <Route path="/" element={<PublicSitePage />} />

        {/* PILAR 2: Landings de Campaña + Catálogo General */}
        <Route path="/c/:slug" element={<OrderingPage mode="landing" />} />
        <Route path="/menus" element={<OrderingPage mode="catalog" />} />

        {/* PILAR 3: Oculto y separado en chunk lazy (solo si VITE_OPS_MODE=path) */}
        {ENV.opsMode === 'path' && (
          <Route
            path={`${adminBasePath}/*`}
            element={
              <Suspense fallback={<OpsSuspenseFallback />}>
                <BackofficeApp />
              </Suspense>
            }
          />
        )}

        {/* Cualquier ruta desconocida redirige al inicio público sin delatar rutas privadas */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
