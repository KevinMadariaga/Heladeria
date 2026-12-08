import type { Types } from "mongoose";
import type { Option } from "@/lib/cash";

type LeanProduct = {
  _id: Types.ObjectId;
  name: string;
  categoryId: Types.ObjectId;
  price: number;
  cost?: number | null;
  imageUrl?: string | null;
  variants: Option[];
  addons: Option[];
  trackStock: boolean;
  stock: number;
  minStock: number;
  active: boolean;
  createdAt?: Date;
};

/** Días que un producto muestra la etiqueta "Nuevo". */
export const NEW_PRODUCT_DAYS = 7;

/** Categorías (por slug) cuyos productos se crean con control de stock activado. */
export const STOCK_CATEGORY_SLUGS = ["bebidas", "paleteria"];

/** Objeto plano (sin ObjectId) para pasar a Client Components. */
export function toClientProduct(p: LeanProduct) {
  return {
    id: String(p._id),
    name: p.name,
    categoryId: String(p.categoryId),
    price: p.price,
    cost: p.cost ?? undefined,
    imageUrl: p.imageUrl ?? "",
    variants: p.variants.map(({ name, price }) => ({ name, price })),
    addons: p.addons.map(({ name, price }) => ({ name, price })),
    trackStock: p.trackStock,
    stock: p.stock,
    minStock: p.minStock,
    active: p.active,
    // Calculado en el servidor (evita diferencias de hora entre servidor y navegador al hidratar).
    isNew: !!p.createdAt && Date.now() - p.createdAt.getTime() < NEW_PRODUCT_DAYS * 86_400_000,
  };
}
export type ClientProduct = ReturnType<typeof toClientProduct>;

/** Regla fija para todos los productos: "Stock bajo" con 3 unidades o menos (el `minStock` guardado ya no se usa). */
export const LOW_STOCK = 3;

export const stockStatus = (p: Pick<ClientProduct, "trackStock" | "stock">) =>
  !p.trackStock ? null : p.stock <= 0 ? "out" : p.stock <= LOW_STOCK ? "low" : null;

/** Total de unidades en stock de un grupo (solo productos que controlan stock). */
export const totalUnits = (ps: Pick<ClientProduct, "trackStock" | "stock">[]) => ps.reduce((n, p) => n + (p.trackStock ? Math.max(0, p.stock) : 0), 0);
