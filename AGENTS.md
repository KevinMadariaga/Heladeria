<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — Kathy POS

Punto de venta e inventario de **Kathy Coffe Heladería**, en uso real (producción): cajeros venden en pantalla táctil, abren y cierran caja; admins gestionan productos, inventario, usuarios y reportes. Al empezar, lee `MEMORY.md`; al terminar, actualízalo si algo cambió.

## Stack y estructura
- Next.js 16 (App Router, Server Actions, Turbopack) · React 19 · TypeScript estricto · MongoDB Atlas + Mongoose 9 · Auth.js v5 beta (usuario/contraseña) · Tailwind v4 + shadcn/ui · Motion · Recharts · Zod 4.
- `app/(admin)/admin/*`: panel admin (productos, inventario, usuarios, reportes, consumos). `app/(cajero)/pos/*`: POS, caja, domicilios, inventario en solo lectura.
- `lib/`: lógica de negocio en servidor (`sales.ts` ventas en transacción, `cash.ts` caja, `inventory.ts` stock, `catalog.ts` catálogo del POS, `reports.ts` / `report-queries.ts`, `periods.ts` fechas en hora Colombia). `lib/validations/`: esquemas Zod.
- Vender: `app/(cajero)/pos/page.tsx` + `pos-home.tsx` = inicio (Venta rápida, Domicilio, Nuevo pedido de mesa, pedidos abiertos, domicilios de hoy con detalle). Rutas `pos/venta-rapida`, `pos/domicilio` y `pos/mesa/[id]` usan `sale-screen.tsx` con `mode` (quick/delivery/order); `lib/pos-guard.ts` exige caja abierta. `pos/domicilios` solo redirige al inicio.
- `components/admin-sidebar.tsx`: menú lateral del admin (grupos Ventas/Catálogo/Equipo, "Abrir POS" arriba, usuario y rol abajo); riel de íconos en 768–1024 px; en celular manda la barra inferior de `components/nav-links.tsx`.
- `models/`: esquemas Mongoose. `proxy.ts`: redirección optimista por rol (la autorización real está en `lib/auth-guard.ts`).
- Despliegue en Vercel: body máximo 4.5 MB, imágenes ≤ 3 MB. Ventas usan transacciones (requiere replica set; Atlas lo trae).

## Comandos
- `npm run dev`: desarrollo en http://localhost:3000.
- `npm run build` / `npm start`: compilar y servir.
- `npm run lint` · `npm run typecheck` · `npm test` (Vitest, `tests/unit`) · `npm run test:e2e` (Playwright, `tests/e2e`; detén `npm run dev` antes).
- `npm run seed`: admin + categorías base. Con `SEED_DEMO=1` agrega datos demo (solo bases de prueba).
- Variables: copia `.env.example` a `.env.local` y completa `MONGODB_URI`, `AUTH_SECRET` y opcionalmente `CLOUDINARY_*` (sin Cloudinary, las fotos se guardan en MongoDB).

## Convenciones
- Interfaz, comentarios y mensajes de commit en español; identificadores de código en inglés.
- Commits estilo Conventional Commits con alcance: `feat(pos): …`, `fix(pos): …`, `test(e2e): …`.
- Cada Server Action: valida con Zod (`lib/validations/`), verifica rol con `requireRole` y llama `revalidatePath`. Referencia: `app/(admin)/admin/productos/actions.ts`.
- Montos en pesos colombianos como enteros. Fechas y reportes en zona `America/Bogota`.
- Diseño táctil: botones grandes (`h-10`+), `aria-label` en botones de solo icono, responsive para tablet.
- Modales: siempre `components/modal.tsx` (`size` sm/md/lg; `dismissible` solo si no hay formulario) con botones en `<ModalActions>`; confirmaciones con `ConfirmModal`. Nunca `confirm()`/`alert()`.

## Datos
- MongoDB, base `kathy_pos` (producción). Colecciones: `users`, `categories`, `products`, `sales`, `cashShifts`, `stockMovements`, `consumptions`, `counters`, `images`, `orders` (pedidos abiertos de mesa/domicilio), `tables` (mesas y barras).
- Las ventas guardan copia de nombre y precio de cada ítem: cambiar o borrar un producto no altera ventas pasadas.
- Pedidos abiertos (`lib/orders.ts`, `app/(cajero)/pos/order-actions.ts`): guardan qué se pidió sin precios; precios y stock se resuelven al cobrar, y la venta cierra el pedido en la misma transacción (`orderId` en `lib/sales.ts`). Guardar usa `rev` para no pisar cambios de otra caja. Una mesa = un pedido abierto. Solo el admin agrega o quita mesas (desde "Nuevo pedido" en el POS); si no hay, se crean Mesa 1, Barra 1 y Barra 2.
- Promo de cumpleaños: 50 % de 1 unidad de **un solo** producto de la categoría `helados` por venta (`BIRTHDAY_CATEGORY_SLUG` en `lib/cash.ts`). El cliente solo marca `birthday`; el servidor valida y calcula en `lib/sales.ts`.
- El stock se descuenta con `$inc` condicionado a `stock >= qty` dentro de la transacción de venta.
- Bebidas y Paleteria (slugs `bebidas`, `paleteria`, en `STOCK_CATEGORY_SLUGS` de `lib/serialize.ts`) activan el control de stock al elegirlas. "Stock bajo" es regla fija: 3 unidades o menos (`LOW_STOCK` en `lib/serialize.ts`); el campo `minStock` ya no se edita ni se usa. "Nuevo" = creado hace menos de 7 días.
- Cambios de formato: los documentos existentes no se migran solos; usa valores por defecto en el esquema o un script de migración revisado.

## Base de datos y entornos (fácil equivocarse)
- El cluster Atlas es compartido: la base `heladeria` es de **otra app**. Nunca escribas ahí.
- `.env.local` apunta a `kathy_pos`, que es **producción con datos reales**. Revisa el nombre de la base en `MONGODB_URI` antes de cualquier script que escriba.
- Pruebas manuales: base `kathy_pos_pruebas` + rama `pruebas` (Vercel Preview). E2E: `kathy_pos_test`, derivada automáticamente en `playwright.config.ts`.
- Una categoría inactiva oculta **todos** sus productos en el POS (`lib/catalog.ts`), pero el admin los sigue viendo. Si "no aparecen productos", revisa primero la categoría.
- Nunca cierres por script turnos de caja abiertos reales.
- `npx shadcn add` cambia imports a `from "cn"`: después de cada `add`, vuelve a `@/lib/utils`.

## Forma de trabajar
- Haz solo lo que se pide: no añadas funcionalidades por tu cuenta.
- Cambios pequeños y enfocados; no reescribas lo que ya funciona.
- Flujo: trabajar en rama `pruebas`, probar como admin en el sitio de pruebas y luego fusionar a `main` (producción).
- Al terminar, resume qué has cambiado y cualquier decisión que deba revisar.

## Límites
- ✅ Siempre: validar con Zod y verificar rol en el servidor; correr `typecheck` y `lint` después de cambios; lecturas en la base para diagnosticar.
- ⚠️ Pregunta antes: cualquier escritura en `kathy_pos`; dependencias nuevas; cambios en esquemas de `models/`; fusionar a `main` o hacer push.
- 🚫 Nunca: tocar la base `heladeria`; correr seed demo o tests contra `kathy_pos`; commitear `.env.local` o secretos.

## Verificación
- `npm run typecheck && npm run lint && npm test`; para flujos completos, `npm run test:e2e` (usa `kathy_pos_test` y la siembra con datos demo en cada corrida).
- Manual: `npm run dev`, entrar como admin y como cajero, abrir caja y vender. Para probar con datos reales sin riesgo, usa el sitio de la rama `pruebas`.
- Reiniciar estado: E2E se resiembra solo; para `kathy_pos_pruebas`, copiar de nuevo usuarios, categorías, productos e imágenes desde `kathy_pos` (pide confirmación).
