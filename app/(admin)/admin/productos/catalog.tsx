"use client";

import { useMemo, useState, useTransition } from "react";
import { Eye, EyeOff, Search, Trash2 } from "lucide-react";
import { ConfirmModal } from "@/components/confirm-modal";
import { InventoryCard } from "@/components/inventory-card";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ClientProduct } from "@/lib/serialize";
import { deleteProduct, setProductActive } from "./actions";
import { ProductForm } from "./product-form";

type Category = { id: string; name: string; color: string; slug: string; active: boolean };

// Estos botones van dentro del formulario del producto (columna izquierda): no pueden tener <form> propio,
// así que llaman a las Server Actions directamente con un FormData.
const fd = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

function DeleteProduct({ product, onDeleted }: { product: ClientProduct; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  if (!confirming) {
    return (
      <Button type="button" variant="ghost" onClick={() => setConfirming(true)} className="h-11 rounded-xl text-destructive">
        <Trash2 /> Eliminar
      </Button>
    );
  }
  return (
    <div role="alertdialog" aria-labelledby={`del-${product.id}`} className="flex w-full flex-col gap-3 rounded-2xl border-2 border-destructive/30 bg-destructive/5 p-3 text-center">
      <p id={`del-${product.id}`} className="text-sm">
        ¿Eliminar <strong>{product.name}</strong>? No se puede deshacer. Las ventas pasadas se conservan. Si solo quieres ocultarlo del POS, usa Desactivar.
      </p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" variant="outline" onClick={() => setConfirming(false)} className="h-10 rounded-xl">
          Cancelar
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={pending}
          autoFocus
          className="h-10 rounded-xl bg-destructive text-white hover:bg-destructive/90"
          onClick={() =>
            start(async () => {
              const res = await deleteProduct(undefined, fd({ id: product.id }));
              if (res?.ok) onDeleted();
              else setError(res?.error ?? "No se pudo eliminar");
            })
          }
        >
          {pending ? "Eliminando…" : "Eliminar definitivamente"}
        </Button>
      </div>
    </div>
  );
}

/** Desactivar y eliminar: en la columna izquierda, debajo de "En stock", separados de Guardar. */
function DangerZone({ product, onDeleted }: { product: ClientProduct; onDeleted: () => void }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex w-full flex-wrap items-start justify-center gap-2 border-t border-dashed border-border pt-4">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        className="h-11 rounded-xl"
        onClick={() => start(() => setProductActive(fd({ id: product.id, active: String(!product.active) })))}
      >
        {product.active ? <EyeOff /> : <Eye />}
        {product.active ? "Desactivar" : "Reactivar"}
      </Button>
      <DeleteProduct key={product.id} product={product} onDeleted={onDeleted} />
    </div>
  );
}

export function Catalog({ products, categories }: { products: ClientProduct[]; categories: Category[] }) {
  const [cat, setCat] = useState("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const close = () => {
    setOpenId(null);
    setDirty(false);
    setDiscarding(false);
  };

  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("es");
    return products.filter((p) => (cat === "all" || p.categoryId === cat) && (!q || p.name.toLocaleLowerCase("es").includes(q)));
  }, [products, cat, query]);
  // Se deriva de props: tras guardar, revalidatePath trae el producto actualizado y la ficha lo refleja.
  const open = products.find((p) => p.id === openId);

  return (
    <section aria-labelledby="catalogo" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="catalogo" className="text-2xl font-semibold">
          Catálogo <span className="text-base font-normal text-muted-foreground">({products.length})</span>
        </h2>
        <div className="relative w-full sm:w-72">
          <Search aria-hidden className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Buscar producto"
            placeholder="Buscar…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-11 rounded-2xl bg-card pl-10"
          />
        </div>
      </div>
      <div role="group" aria-label="Filtrar por categoría" className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:-mx-4 sm:px-4">
        {[{ id: "all", name: "Todo", color: "var(--uva-700)" }, ...categories].map((c) => (
          <Button
            key={c.id}
            type="button"
            variant={cat === c.id ? "default" : "outline"}
            aria-pressed={cat === c.id}
            onClick={() => setCat(c.id)}
            className="h-10 shrink-0 rounded-full px-4"
          >
            <span aria-hidden className="size-3 rounded-full border border-white" style={{ background: c.color }} />
            {c.name}
          </Button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">No hay productos para mostrar.</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
          {visible.map((p) => (
            <InventoryCard key={p.id} product={p} color={catById.get(p.categoryId)?.color} inactive={!p.active}>
              <Button type="button" variant="outline" aria-haspopup="dialog" aria-label={`Detalle de ${p.name}`} className="mt-auto h-10 rounded-xl" onClick={() => setOpenId(p.id)}>
                Detalle
              </Button>
            </InventoryCard>
          ))}
        </ul>
      )}

      <Modal open={!!open} onClose={() => (dirty ? setDiscarding(true) : close())} title={open?.name ?? ""} size="xl">
        {open && (
          <>
            <ProductForm
              key={open.id}
              product={open}
              categories={categories}
              onSaved={close}
              onDirtyChange={setDirty}
              sideExtra={<DangerZone product={open} onDeleted={close} />}
            />
          </>
        )}
      </Modal>
      <ConfirmModal
        open={discarding}
        title="¿Descartar cambios?"
        message="Hiciste cambios en este producto que no se han guardado."
        confirmLabel="Descartar"
        destructive
        onCancel={() => setDiscarding(false)}
        onConfirm={close}
      />
    </section>
  );
}
