"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { CategoryPicker } from "@/components/category-picker";
import { ImagePicker, type ImageState } from "@/components/image-picker";
import { ModalActions } from "@/components/modal";
import { StockStepper } from "@/components/stock-stepper";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/money-input";
import { formatCOP } from "@/lib/money";
import type { Option } from "@/lib/cash";
import { type ClientProduct, STOCK_CATEGORY_SLUGS } from "@/lib/serialize";
import { type FormState, saveProduct } from "./actions";

const field = "flex flex-col gap-1.5";

/** Variantes o toppings: sin opciones se muestra solo un botón "+"; al tocarlo aparece el cuadro para agregarlas. */
function OptionsEditor({ name, label, help, initial }: { name: string; label: string; help: string; initial: Option[] }) {
  const [rows, setRows] = useState<Option[]>(initial);
  const [open, setOpen] = useState(initial.length > 0);
  const set = (i: number, patch: Partial<Option>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const add = () => setRows((r) => [...r, { name: "", price: 0 }]);
  if (!open)
    return (
      <>
        <input type="hidden" name={name} value="[]" />
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            add();
          }}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/35 bg-transparent font-heading text-primary transition-[background-color,border-color,transform] duration-150 hover:border-primary/60 hover:bg-lila-100/50 active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-ring"
        >
          <Plus aria-hidden className="size-5" /> {label}
        </button>
      </>
    );
  return (
    <fieldset className="flex flex-col gap-2 rounded-2xl border border-border p-3">
      <legend className="px-1 font-heading text-sm font-medium">
        {label} <span className="font-normal text-muted-foreground">— {help}</span>
      </legend>
      <input type="hidden" name={name} value={JSON.stringify(rows)} />
      {rows.map((o, i) => (
        <div key={i} className="flex gap-2">
          <Input aria-label={`${label}: nombre`} value={o.name} onChange={(e) => set(i, { name: e.target.value })} placeholder="Nombre" className="h-10" />
          <div className="w-32 shrink-0">
            <MoneyInput aria-label={`${label}: precio`} value={o.price ? String(o.price) : ""} onValueChange={(d) => set(i, { price: Number(d || 0) })} className="h-10" />
          </div>
          <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0" aria-label="Quitar" onClick={() => setRows((r) => r.filter((_, j) => j !== i))}>
            <X />
          </Button>
        </div>
      ))}
      <Button type="button" variant="ghost" className="h-10 self-center rounded-xl text-primary" onClick={add}>
        <Plus /> Agregar
      </Button>
    </fieldset>
  );
}

type Cat = { id: string; name: string; color: string; slug?: string; active?: boolean };

/** Todo lo que viaja en el formulario menos la foto: sirve para saber si hubo cambios. */
const snapshot = (form: HTMLFormElement) =>
  JSON.stringify([...new FormData(form).entries()].filter(([k]) => k !== "image").map(([k, v]) => [k, String(v)]));

export function ProductForm({
  product,
  categories,
  onSaved,
  onDirtyChange,
  sideExtra,
}: {
  product?: ClientProduct;
  categories: Cat[];
  onSaved?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  /** Va en la columna izquierda, debajo de "En stock" (p. ej. Desactivar/Eliminar). Sin <form> propio: está dentro de este formulario. */
  sideExtra?: React.ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const initial = useRef("");
  const [formKey, setFormKey] = useState(0);
  const [trackStock, setTrackStock] = useState(product?.trackStock ?? STOCK_CATEGORY_SLUGS.includes(categories[0]?.slug ?? ""));
  const [stock, setStock] = useState(product?.stock ?? 0);
  const [image, setImage] = useState<ImageState>("kept");
  const [resizing, setResizing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [price, setPrice] = useState(product?.price ? String(product.price) : "");
  const [cost, setCost] = useState(product?.cost !== undefined ? String(product.cost) : "");
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await saveProduct(prev, fd);
    if (res?.ok && !product) {
      setFormKey((k) => k + 1); // remonta el form: limpia campos, foto, variantes y toppings
      setTrackStock(false);
      setStock(0);
      setImage("kept");
      setPrice("");
      setCost("");
    }
    if (res?.ok && product) onSaved?.();
    return res;
  }, undefined);

  const hasImage = image === "new" || (image === "kept" && !!product?.imageUrl);
  const stockChanged = !!product && trackStock && stock !== product.stock;
  const p = product?.id ?? "new";

  // Los campos controlados por React (opciones, precios, stock) se actualizan después del evento: se compara en el siguiente frame.
  const check = useCallback(() => {
    requestAnimationFrame(() => {
      if (formRef.current) setDirty(image !== "kept" || snapshot(formRef.current) !== initial.current);
    });
  }, [image]);
  useEffect(() => {
    if (formRef.current) initial.current = snapshot(formRef.current);
  }, [formKey, product]);
  useEffect(check, [check, trackStock, stock, formKey, product]);
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  // Bebidas y Paleteria: al elegirlas se activa el stock. Otra categoría en un producto nuevo: queda la casilla, sin marcar.
  const pickCategory = (id: string) => {
    const slug = categories.find((c) => c.id === id)?.slug ?? "";
    if (STOCK_CATEGORY_SLUGS.includes(slug)) setTrackStock(true);
    else if (!product) setTrackStock(false);
  };
  const margin = price && cost && Number(price) > 0 ? Math.round(((Number(price) - Number(cost)) / Number(price)) * 100) : null;
  const blocked = !hasImage ? "Agrega una foto para poder guardar" : "";
  const section = "flex flex-col gap-4 border-t border-border pt-5";

  const formId = `product-form-${p}-${formKey}`;
  const summary = "rounded-2xl border border-border bg-card p-3 text-center";

  return (
    <>
      <form id={formId} key={formKey} ref={formRef} action={action} onChange={check} onClick={check} className="grid gap-6 md:grid-cols-[19rem_minmax(0,1fr)]">
        {product && <input type="hidden" name="id" value={product.id} />}

        {/* Columna izquierda: foto y resumen en vivo */}
        <div className="flex flex-col items-center gap-4 md:sticky md:top-0 md:self-start">
          <ImagePicker key={product?.imageUrl} id={`${p}-image`} name="image" initialUrl={product?.imageUrl || undefined} onChange={setImage} onBusy={setResizing} />
          <div className="grid w-full grid-cols-2 gap-2">
            <div className={`${summary} ${margin === null ? "col-span-2" : ""}`}>
              <div className="text-xs text-muted-foreground">Precio</div>
              <div className="font-heading text-xl font-semibold text-primary tabular-nums">{price ? formatCOP(Number(price)) : "—"}</div>
            </div>
            {/* El margen solo tiene sentido si se escribió el costo */}
            {margin !== null && (
              <div className={summary}>
                <div className="text-xs text-muted-foreground">Margen</div>
                <div className={`font-heading text-xl font-semibold tabular-nums ${margin < 0 ? "text-destructive" : ""}`}>{margin}%</div>
              </div>
            )}
            <div className={`${summary} col-span-2`}>
              <div className="text-xs text-muted-foreground">En stock</div>
              <div className="font-heading text-xl font-semibold tabular-nums">{trackStock ? `${stock} u.` : "Sin control"}</div>
            </div>
          </div>
          {sideExtra}
        </div>

        {/* Columna derecha: datos editables */}
        <div className="flex min-w-0 flex-col gap-5">
          <div className={field}>
            <Label htmlFor={`${p}-name`}>Nombre</Label>
            <Input id={`${p}-name`} name="name" defaultValue={product?.name} required minLength={2} className="h-12 text-lg" />
          </div>
          <CategoryPicker name="categoryId" categories={categories} defaultValue={product?.categoryId ?? categories[0]?.id} onChange={pickCategory} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={field}>
              <Label htmlFor={`${p}-price`}>Precio de venta</Label>
              <MoneyInput id={`${p}-price`} name="price" value={price} onValueChange={setPrice} required className="h-12 font-heading text-lg" />
            </div>
            <div className={field}>
              <Label htmlFor={`${p}-cost`}>
                Costo <span className="font-normal text-muted-foreground">(opcional)</span>
              </Label>
              <MoneyInput id={`${p}-cost`} name="cost" value={cost} onValueChange={setCost} className="h-12 font-heading text-lg" />
            </div>
          </div>

          <div className="grid items-start gap-3 sm:grid-cols-2">
            <OptionsEditor name="variants" label="Variantes" help="el precio reemplaza al base" initial={product?.variants ?? []} />
            <OptionsEditor name="addons" label="Toppings" help="se suman al precio" initial={product?.addons ?? []} />
          </div>

          <div className={section}>
            <label className="flex cursor-pointer items-center justify-center gap-3">
              <input type="checkbox" name="trackStock" checked={trackStock} onChange={(e) => setTrackStock(e.target.checked)} className="size-5 accent-primary" />
              <span className="font-heading">Controlar stock por unidades</span>
            </label>
            {trackStock && (
              <>
                <input type="hidden" name="stockTarget" value={stock} />
                <StockStepper id={`${p}-stock`} label={product ? `Unidades (actual: ${product.stock})` : "Stock inicial"} current={product?.stock ?? 0} value={stock} onChange={setStock} />
                {stockChanged && (
                  <div className={field}>
                    <Label htmlFor={`${p}-reason`}>Motivo del cambio de stock</Label>
                    <Input id={`${p}-reason`} name="stockReason" required minLength={3} placeholder="Ej: pedido del proveedor, se derritió…" className="h-11" />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </form>

      <ModalActions className={product ? "flex-col gap-1.5" : "static mx-0 mt-5 mb-0 flex-col gap-1.5 px-0 pb-0"}>
        <Button type="submit" form={formId} disabled={pending || resizing || !!blocked || !dirty} className="press-3d w-full max-w-sm">
          {resizing ? "Preparando foto…" : pending ? "Guardando…" : product ? "Guardar cambios" : "Crear producto"}
        </Button>
        <p role="status" aria-live="polite" className={`min-h-5 text-center text-sm whitespace-pre-line ${state?.error ? "text-destructive" : "text-muted-foreground"}`}>
          {state?.error ?? (state?.ok && !product ? "Guardado ✓" : blocked)}
        </p>
      </ModalActions>
    </>
  );
}
