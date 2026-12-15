# La Sopota Eventos — Plataforma Web Integral (Pilares 1, 2 y 3)

Sistema web full-stack en **React + Vite + TypeScript + Tailwind CSS + Supabase (PostgreSQL/RLS/Realtime)** para **La Sopota Eventos** (`+504 9808-7101`).

## Arquitectura de los 3 Pilares
1. **Pilar 1 (`/`):** Página pública permanente estilo Shopify (administrable 100% desde el Pilar 3).
2. **Pilar 2 (`/c/:slug` y `/menus`):** Landings de campaña y catálogo general de los 4 menús (*Reuniones Navideñas*, *Arma Tu Evento Corporativo*, *Taqueadas y Pupusas*, *Boquitas Navideñas*).
3. **Pilar 3 (`/<VITE_ADMIN_PATH>` o subdominio `ops.*`):** Sistema reservado, oculto y aislado en chunk separado (`ops-backoffice-private`) con autenticación real, RBAC granular de 22 permisos, RLS *Deny-by-Default*, KDS por bandejas, Finanzas flexibles, Cotizador PDF Dual, CMS visual y PWA Push.

## Comandos Rápidos
```bash
npm install
npm run dev        # Servidor de desarrollo local
npm run test       # Pruebas unitarias (precios, umbrales, KDS por bandejas)
npm run typecheck  # Validación estricta TypeScript
npm run build      # Compilación de producción con aislamiento de chunks
```

## Estado de Fases
- ✅ **Fase 1**: Cimientos React/Vite/TS/Tailwind, esquema PostgreSQL/Supabase, RLS/RBAC de 22 permisos, seed de los 4 catálogos oficiales y chunk aislado `ops-backoffice-private`.
- ✅ **Fase 2**: Sistema de Pedidos Dual (Landings `/c/:slug` + Catálogo `/menus`), 4 configuradores guiados, umbral dinámico de 25 platos, upsell de Boquitas, carrito sticky y Edge Function `create-order`.
- ✅ **Fase 3**: Backoffice Core — Pedidos + Calendario Mensual, Abonos Flexibles + Reportes Financieros CSV, KDS por Bandejas estilo La Sopota e impresión dual (80mm / Carta).
- ✅ **Fase 4**: Cotizador PDF Dual (Elegante Oscuro / Limpio Blanco + ISV opcional + Conversión 1-Clic) + Gestor 100% Dinámico de Catálogos, Precios, Reglas de Venta y Landings.
- ✅ **Fase 5**: Página Pública dinámica y fotográfica + Editor Web estilo Shopify (Borrador/Vista Previa Móvil-Desktop/Compresión WebP/Publicar/Revertir) + Onboarding Semi-Obligatorio + Chatbot Asistente Accionable.
- ✅ **Fase 6**: PWA Instalable (`manifest.webmanifest` + manifest privado dinámico para Pilar 3 + `sw.js`) + Notificaciones Web Push VAPID + Recordatorios automáticos `pg_cron` + configuración lista para despliegue en Vercel (`vercel.json`).

## Acceso Rápido en Local (Modo Preview)
- **Pilar 1 (Página Pública)**: `http://localhost:5173/`
- **Pilar 2 (Landing Navideña)**: `http://localhost:5173/c/navidad-2026`
- **Pilar 2 (Catálogo de los 4 Menús)**: `http://localhost:5173/menus`
- **Pilar 3 (Sistema Reservado y Oculto)**: `http://localhost:5173/ops-sopota-interno`
  - Cuenta Pruebas (Sandbox): `dev@lasopota.com` / cualquier contraseña de 4+ caracteres
  - Cuenta Cliente Real (dispara Tutorial Semi-Obligatorio): `admin@lasopota.com` / cualquier contraseña de 4+ caracteres

## Configuración de Base de Datos (Supabase)
Ver guía completa en `supabase/README_SETUP.md`.
