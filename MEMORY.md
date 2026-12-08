# MEMORY.md — Kathy POS

Memoria del proyecto entre sesiones. Máximo ~50 líneas: resume o elimina lo que ya no aporte.

## Estado actual
- En producción (Vercel + `kathy_pos`) con datos reales desde 2026-10-03.
- Funciona: POS táctil con variantes, toppings, pagos mixtos, domicilios, descuento de cumpleaños por producto; caja con apertura/cierre; inventario; consumos de cajeros; reportes y CSV.
- Inventario (admin y cajero): tarjetas en cuadrícula por categoría con total de unidades; con stock muestra stock y valor (precio de venta); agotado muestra imagen con "Agotado" centrado y valor.
- Modal Ajustar (admin): imagen + cuadro de unidades con flechas ↑↓; al guardar, subir = Entrada, bajar = Merma; motivo obligatorio. Conteo retirado de la UI (el servidor aún acepta `adjust`).
- Productos (admin): mismas tarjetas que inventario (etiqueta "Nuevo" los primeros 7 días) + botón Detalle. Modal xl en dos columnas: izquierda foto + resumen (precio, margen solo si hay costo, stock) y debajo Desactivar/Eliminar; derecha datos, variantes/toppings como botón "+", stock con flechas compactas (subir = entrada, bajar = merma, con motivo). Guardar centrado, activo solo con cambios y con foto. Foto obligatoria (también en servidor).
- Admin con menú lateral agrupado (opción C del lienzo de estructura): "Panel administrador" sobre el logo, Abrir POS (misma pestaña), Ventas/Catálogo/Equipo, nombre + "Administrador" abajo. Solo admin; cajero sigue con encabezado superior.
- POS (rama `pruebas`, Fase 1): diseño A (categorías en fila deslizable, pedido a la derecha con foto, botones Domicilio/Porta/Cumpleaños con ícono, métodos de pago con ícono) + ventana "Revisar y cobrar" con fotos antes de registrar la venta.
- POS Fase 2 (rama `pruebas`): Vender abre en un inicio (`/pos`): Venta rápida, Domicilio, Nuevo pedido (solo mesas; admin agrega/quita mesas ahí), tarjetas de pedidos abiertos y Domicilios de hoy (clic = detalle con ticket). Cada tipo tiene su ruta: `/pos/venta-rapida` (con "Lo saco yo", sin domicilio; tras cobrar sigue ahí), `/pos/domicilio` (datos del cliente siempre visibles bajo los productos; tras cobrar vuelve al inicio), `/pos/mesa/[id]` (Guardar, Cobrar o X; vuelve al inicio). Catálogo de Vender: 3 productos por fila en cualquier pantalla, cuadros bajos (imagen 2:1), sin agotados; pedido en lista vertical. "← Pedidos" pregunta si hay cambios; recargar/cerrar con cambios muestra el aviso del navegador (el menú superior no pregunta). Todos los cajeros ven los pedidos (refresco cada 20 s); Caja avisa si hay pedidos abiertos al cerrar.
- Usuarios: admins `admin`, `katty` (Katerine), `pacheco` (Efraín); cajeros `liseth`, `imanol`, `prueba` (`viviana` inactiva).

## Decisiones (y por qué)
- Base propia `kathy_pos`: el cluster comparte `heladeria` de otra app y un seed inicial la contaminó.
- Rama `pruebas` + base `kathy_pos_pruebas`: todo cambio se prueba como admin antes de pasar a `main`.
- Ventas guardan copia de nombre/precio: borrar o editar productos no rompe el historial.
- Fotos en MongoDB si no hay Cloudinary: funciona sin servicios externos.
- 2026-12-08: ocultar una categoría pide confirmación con el número de productos afectados.
- 2026-12-08: inventario — "valor" = precio de venta unitario; total por categoría = suma de stock (solo productos con control).
- 2026-12-08: modales centradas (título al centro, botones fijos abajo, fondo bloqueado); tocar fuera cierra solo en modales sin formulario (Configurar producto, Venta registrada). Páginas del cajero con ancho máx. centrado, salvo el POS (todo el ancho para ver más productos). Ocultar categoría usa `ConfirmModal`.
- 2026-12-08: Bebidas/Paleteria activan stock al elegirlas (se puede desmarcar); otras categorías muestran la casilla sin marcar. Alerta "Stock bajo" fija en ≤3 para todos (`LOW_STOCK`); se retiró el campo "Stock mínimo" del formulario y `minStock` en la base ya no se usa.
- 2026-12-08: promo de cumpleaños = 50 % de 1 unidad de un solo helado por venta (reemplaza "50 % a cada producto de la mesa"); validada en servidor.
- 2026-12-08: categorías reordenadas con `scripts/reorganize-categories.ts` (Helados, Paletería, Malteadas, Postres, Café, Bebidas; 19 productos reubicados, paletas a Paletería sin promo). Aplicado solo en `kathy_pos_pruebas`; en `kathy_pos` falta correrlo con `--apply` (pedir confirmación).
- 2026-12-08: pedidos en colección `orders` (aprobada) + `tables` (modelo nuevo para que el admin agregue mesas). Stock y precios al cobrar, no al guardar. Domicilio ya no es un pedido guardado: es una venta con datos del cliente (los pedidos `kind: "delivery"` viejos se abren en `/pos/mesa/[id]`).
- 2026-12-08: se retiró el seguimiento de domicilios (Pendiente/En camino/Entregado, página Domicilios del menú y su acción); solo queda la lista y el detalle en el inicio. El campo `delivery.status` sigue en el esquema sin usarse.
- 2026-12-08: menú lateral solo en admin (el POS necesita todo el ancho). Completo desde 1024 px; 768–1024 px riel de íconos; celular, barra inferior.

## Aprendizajes y errores a evitar
- 2026-12-07: alguien ocultó "Helados" con un toque (sin confirmación ni registro) y 41 productos desaparecieron del POS; el admin sí los veía. Se reactivó el 2026-12-08.
- Por eso se crearon conos en "Café"; varias bebidas están en "Helados" (coronita, kola y pola, kola hipinto, Soda Bretaña, Tinto).
- El test E2E de consumo debe usar un producto sin stock para no vaciar inventario.

## Próximos pasos
- Al pasar a producción: correr `scripts/reorganize-categories.ts --db=kathy_pos --apply` (con confirmación).
- Opcional: registrar quién y cuándo oculta una categoría.
