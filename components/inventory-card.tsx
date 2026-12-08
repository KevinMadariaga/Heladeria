import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { ProductImage } from "@/components/product-image";
import { formatCOP } from "@/lib/money";
import { stockStatus, totalUnits, type ClientProduct } from "@/lib/serialize";
import { cn } from "@/lib/utils";

/** Sección de una categoría: título, total de unidades y tarjetas en fila. */
export function InventoryGroup({ id, name, products, children }: { id: string; name: string; products: ClientProduct[]; children: ReactNode }) {
  return (
    <section aria-labelledby={`cat-${id}`} className="sticker bg-card p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`cat-${id}`} className="text-xl font-semibold">
          {name}
        </h2>
        <span className="font-heading text-sm tabular-nums text-muted-foreground">
          Total: <strong className="text-base text-foreground">{totalUnits(products)}</strong> u.
        </span>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">{children}</ul>
    </section>
  );
}

/** Tarjeta de inventario: con stock muestra stock y valor; agotado muestra solo imagen (con aviso) y valor. */
export function InventoryCard({ product: p, color, inactive = false, children }: { product: ClientProduct; color?: string; inactive?: boolean; children?: ReactNode }) {
  const out = stockStatus(p) === "out";
  return (
    <li className={cn("flex flex-col gap-2 rounded-2xl border-2 p-3", out ? "border-destructive/60 bg-destructive/5" : "border-border", inactive && "opacity-60")}>
      <div className="relative">
        {p.isNew && (
          <span className="absolute top-2 left-2 z-10 flex items-center gap-1 rounded-full bg-caramelo-400 px-2.5 py-1 font-heading text-xs font-semibold text-uva-900 shadow-sm">
            <Sparkles aria-hidden className="size-3.5" /> Nuevo
          </span>
        )}
        <ProductImage src={p.imageUrl} name={p.name} color={color} className={cn("w-full", out && "opacity-50")} />
        {out && (
          <span className="absolute inset-0 grid place-items-center">
            <span className="rounded-xl bg-destructive px-3 py-1 font-heading text-lg font-semibold text-white shadow">Agotado</span>
          </span>
        )}
      </div>
      <span className="line-clamp-2 font-heading leading-tight font-medium">
        {p.name}
        {inactive && <span className="ml-1.5 rounded-full border border-border px-2 py-0.5 align-middle text-xs font-normal text-muted-foreground">Inactivo</span>}
      </span>
      <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-sm tabular-nums">
        {!out && (
          <>
            <dt className="text-muted-foreground">Stock</dt>
            <dd className="text-right font-heading">{p.trackStock ? `${p.stock} u.` : "Sin control"}</dd>
          </>
        )}
        <dt className="text-muted-foreground">Valor</dt>
        <dd className="text-right font-heading">{formatCOP(p.price)}</dd>
      </dl>
      {children}
    </li>
  );
}
