"use client";

import { useActionState, useState } from "react";
import { Modal, ModalActions } from "@/components/modal";
import { InventoryCard, InventoryGroup } from "@/components/inventory-card";
import { ProductImage } from "@/components/product-image";
import { StockBadge } from "@/components/stock-badge";
import { StockStepper } from "@/components/stock-stepper";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCOP } from "@/lib/money";
import type { ClientProduct } from "@/lib/serialize";
import { adjustStockAction, type FormState } from "./actions";

const REASONS = { in: ["Pedido proveedor", "Producción"], out: ["Dañado", "Vencido"] } as const;

function AdjustForm({ product, color, onDone }: { product: ClientProduct; color?: string; onDone: () => void }) {
  const [target, setTarget] = useState(product.stock);
  const [reason, setReason] = useState("");
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await adjustStockAction(prev, fd);
    if (res?.ok) onDone();
    return res;
  }, undefined);
  const delta = target - product.stock;
  // Al guardar, la dirección del cambio decide el tipo: subir = entrada, bajar = merma.
  const type = delta > 0 ? "in" : "out";
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="productId" value={product.id} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="qty" value={Math.abs(delta)} />

      <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
        <ProductImage src={product.imageUrl} name={product.name} color={color} className="size-24 shrink-0 sm:size-28" />
        <div className="flex min-w-0 flex-col items-center gap-1 sm:items-start">
          <span className="line-clamp-2 font-heading text-lg leading-tight font-semibold">{product.name}</span>
          <span className="font-heading tabular-nums text-muted-foreground">{formatCOP(product.price)}</span>
          <StockBadge product={product} />
        </div>
      </div>

      <StockStepper id="adj-stock" label={`Unidades (actual: ${product.stock})`} current={product.stock} value={target} onChange={setTarget} />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="adj-reason">Motivo</Label>
        <Input
          id="adj-reason"
          name="reason"
          required
          minLength={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ej: pedido del proveedor, se derritió…"
          className="h-11"
        />
        {delta !== 0 && (
          <div className="flex flex-wrap gap-2">
            {REASONS[type].map((r) => (
              <Button key={r} type="button" variant="secondary" className="h-10 rounded-xl" onClick={() => setReason(r)}>
                {r}
              </Button>
            ))}
          </div>
        )}
      </div>
      <p role="alert" className="min-h-5 text-sm whitespace-pre-line text-destructive">
        {state?.error}
      </p>
      <ModalActions>
        <Button type="submit" disabled={pending || delta === 0} className="press-3d">
          {pending ? "Guardando…" : "Guardar cambios"}
        </Button>
      </ModalActions>
    </form>
  );
}

type Cat = { id: string; name: string; color?: string };

export function StockTable({ products, categories }: { products: ClientProduct[]; categories: Cat[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = products.find((p) => p.id === openId);
  const known = new Set(categories.map((c) => c.id));
  const groups = [...categories, { id: "sin-categoria", name: "Sin categoría" }]
    .map((c) => ({ ...c, items: products.filter((p) => (c.id === "sin-categoria" ? !known.has(p.categoryId) : p.categoryId === c.id)) }))
    .filter((c) => c.items.length);
  return (
    <>
      <div className="flex flex-col gap-4">
        {groups.map((c) => (
          <InventoryGroup key={c.id} id={c.id} name={c.name} products={c.items}>
            {c.items.map((p) => (
              <InventoryCard key={p.id} product={p} color={c.color}>
                <Button type="button" variant="outline" className="mt-auto h-10 rounded-xl" onClick={() => setOpenId(p.id)}>
                  Ajustar
                </Button>
              </InventoryCard>
            ))}
          </InventoryGroup>
        ))}
      </div>
      <Modal open={!!open} onClose={() => setOpenId(null)} title={open ? `Ajustar · ${open.name}` : ""}>
        {open && <AdjustForm key={open.id} product={open} color={categories.find((c) => c.id === open.categoryId)?.color} onDone={() => setOpenId(null)} />}
      </Modal>
    </>
  );
}
