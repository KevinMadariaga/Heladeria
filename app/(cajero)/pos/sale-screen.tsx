"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { ArrowLeft, Bike, Cake, CupSoda, HandCoins, Minus, Plus, Save, Search, ShoppingBag, Trash2, Utensils, X, Zap } from "lucide-react";
import { ConfirmModal } from "@/components/confirm-modal";
import { Modal, ModalActions } from "@/components/modal";
import { MoneyInput } from "@/components/money-input";
import { ProductImage } from "@/components/product-image";
import { StockBadge } from "@/components/stock-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BIRTHDAY_CATEGORY_SLUG, birthdayDiscount, type Option, unitPrice } from "@/lib/cash";
import { ACTIVE_PAYMENT_METHODS, formatCOP, PAYMENT_LABELS } from "@/lib/money";
import { type ClientProduct, stockStatus } from "@/lib/serialize";
import { cn } from "@/lib/utils";
import type { ClientOrder } from "@/lib/orders";
import type { PaymentMethod } from "@/models/Sale";
import { submitConsumption, submitSale, type TicketSale } from "./actions";
import { cancelOrderAction, saveOrderAction } from "./order-actions";
import { ChangeMethod, METHOD_ICON } from "./change-method";
import { Ticket } from "./ticket";

type Category = { id: string; name: string; slug: string; color: string };
type Line = { key: string; product: ClientProduct; variant?: string; addons: Option[]; unitPrice: number; qty: number; discount: number }; // discount: promo de cumpleaños (50 % de 1 unidad), en pesos

type Delivery = { customer: string; phone: string; address: string; notes: string; fee: string };
const EMPTY_DELIVERY: Delivery = { customer: "", phone: "", address: "", notes: "", fee: "" };

/** Lo que se guarda de un pedido abierto (sin precios: se calculan al cobrar). También sirve para saber si hay cambios sin guardar. */
function orderPayload(cart: Line[], isDelivery: boolean, d: Delivery, hasContainer: boolean, containerQty: number, containerFee: string) {
  return {
    items: cart.map((l) => ({ productId: l.product.id, variant: l.variant, addons: l.addons.map((a) => a.name), qty: l.qty, birthday: l.discount > 0 || undefined })),
    delivery: isDelivery ? { customer: d.customer, phone: d.phone, address: d.address, notes: d.notes, fee: Number(d.fee || 0) } : undefined,
    container: hasContainer ? { qty: containerQty, fee: Number(containerFee || 0) } : undefined,
  };
}
const orderLabel = (o: Pick<ClientOrder, "kind" | "name" | "delivery">) => (o.kind === "delivery" && o.delivery?.customer ? `Domicilio · ${o.delivery.customer}` : o.name);

const METHODS = ACTIVE_PAYMENT_METHODS;
const QUICK_CASH = [10000, 20000, 50000, 100000];
// Domicilio, Porta y Cumpleaños: botones con ícono arriba y texto abajo.
const TOGGLE =
  "relative flex h-14 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-border bg-card px-1 font-heading text-[13px] text-primary whitespace-nowrap transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] has-checked:border-primary has-checked:bg-lila-100 has-focus-visible:ring-4 has-focus-visible:ring-ring focus-visible:ring-4 focus-visible:ring-ring sm:text-sm";

function ProductCard({ product, color, inCart, onPick }: { product: ClientProduct; color?: string; inCart: number; onPick: () => void }) {
  const [scope, animate] = useAnimate();
  const out = stockStatus(product) === "out";
  const price = product.variants.length ? Math.min(...product.variants.map((v) => v.price)) : product.price;
  return (
    <button
      ref={scope}
      type="button"
      disabled={out}
      onClick={() => {
        animate(scope.current, { transform: ["scale(1)", "scale(0.94)", "scale(1.03)", "scale(1)"] }, { duration: 0.3 });
        onPick();
      }}
      className={cn(
        "lift sticker relative flex flex-col gap-1 bg-card p-1.5 text-left sm:gap-2 sm:p-2 focus-visible:ring-4 focus-visible:ring-ring disabled:opacity-50",
        inCart > 0 && "outline-4 outline-offset-0 outline-lila-400",
      )}
    >
      <div className="relative">
        <ProductImage src={product.imageUrl} name={product.name} color={color} className="aspect-[2/1]" />
        {/* Etiqueta de precio tipo sticker */}
        <span className="absolute right-1 bottom-1 max-w-[calc(100%-0.5rem)] truncate rounded-full border-2 border-white bg-card px-1.5 py-0.5 font-heading text-xs font-semibold text-primary shadow-md sm:right-1.5 sm:bottom-1.5 sm:px-2.5 sm:text-sm">
          {product.variants.length > 0 && <span className="font-normal text-muted-foreground">desde </span>}
          {formatCOP(price)}
        </span>
        <span className="absolute top-1.5 left-1.5">
          <StockBadge product={product} />
        </span>
      </div>
      <span className="line-clamp-2 min-h-[2.5em] px-0.5 pb-0.5 font-heading text-[13px] leading-tight font-semibold sm:px-1 sm:text-sm">{product.name}</span>
      <AnimatePresence>
        {inCart > 0 && (
          <motion.span
            key={inCart}
            initial={{ transform: "scale(0.6)", opacity: 0 }}
            animate={{ transform: "scale(1)", opacity: 1 }}
            exit={{ transform: "scale(0.6)", opacity: 0 }}
            transition={{ type: "spring", duration: 0.3, bounce: 0.3 }}
            aria-label={`${inCart} en el pedido`}
            className="absolute -top-2 -right-2 grid size-7 place-items-center sm:size-8 rounded-full bg-primary font-heading text-sm text-primary-foreground ring-4 ring-white"
          >
            {inCart}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

function Configurator({
  product,
  color,
  onAdd,
}: {
  product: ClientProduct;
  color?: string;
  onAdd: (variant: string | undefined, addons: string[], qty: number) => void;
}) {
  const [variant, setVariant] = useState(product.variants[0]?.name);
  const [addons, setAddons] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const price = unitPrice(product, variant, addons).unitPrice;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <ProductImage src={product.imageUrl} name={product.name} color={color} className="size-20 shrink-0 rounded-2xl" />
        <div>
          <p className="font-heading text-lg leading-tight font-semibold">{product.name}</p>
          <p className="text-sm text-muted-foreground">Elige tamaño y toppings</p>
        </div>
      </div>
      {product.variants.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-heading font-semibold">Tamaño</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {product.variants.map((v) => (
              <label
                key={v.name}
                className="flex cursor-pointer flex-col rounded-2xl border-2 border-border p-3 has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-4 has-focus-visible:ring-ring"
              >
                <input type="radio" name="variant" className="sr-only" checked={variant === v.name} onChange={() => setVariant(v.name)} />
                <span className="font-heading font-medium">{v.name}</span>
                <span className="text-sm text-muted-foreground">{formatCOP(v.price)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {product.addons.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-heading font-semibold">Toppings</legend>
          <div className="grid grid-cols-2 gap-2">
            {product.addons.map((a) => (
              <label
                key={a.name}
                className="flex cursor-pointer flex-col rounded-2xl border-2 border-border p-3 has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-4 has-focus-visible:ring-ring"
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={addons.includes(a.name)}
                  onChange={(e) => setAddons((s) => (e.target.checked ? [...s, a.name] : s.filter((x) => x !== a.name)))}
                />
                <span className="font-heading font-medium">{a.name}</span>
                <span className="text-sm text-muted-foreground">+{formatCOP(a.price)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <ModalActions>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Menos" onClick={() => setQty((q) => Math.max(1, q - 1))}>
            <Minus />
          </Button>
          <span className="w-8 text-center font-heading text-xl" aria-live="polite">
            {qty}
          </span>
          <Button type="button" variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Más" onClick={() => setQty((q) => q + 1)}>
            <Plus />
          </Button>
        </div>
        <Button type="button" className="press-3d" onClick={() => onAdd(variant, addons, qty)}>
          Agregar · {formatCOP(price * qty)}
        </Button>
      </ModalActions>
    </div>
  );
}

export type SaleMode = "quick" | "delivery" | "order";

/** Datos iniciales del panel a partir de un pedido abierto. Lo que ya no exista (producto inactivo, opción borrada) se quita. */
function fromOrder(o: ClientOrder, productsById: Map<string, ClientProduct>) {
  let missing = 0;
  const lines: Line[] = [];
  o.items.forEach((it, i) => {
    const p = productsById.get(it.productId);
    try {
      if (!p) throw new Error();
      const priced = unitPrice(p, it.variant, it.addons);
      const base = [p.id, it.variant ?? "", ...[...it.addons].sort()].join("|");
      lines.push({ key: `${base}#o${i}`, product: p, variant: it.variant, addons: priced.addons, unitPrice: priced.unitPrice, qty: it.qty, discount: it.birthday ? birthdayDiscount(priced.unitPrice) : 0 });
    } catch {
      missing++;
    }
  });
  const delivery: Delivery = o.delivery ? { ...o.delivery, fee: o.delivery.fee ? String(o.delivery.fee) : "" } : EMPTY_DELIVERY;
  const isDelivery = o.kind === "delivery" || !!o.delivery;
  const containerQty = o.container?.qty ?? 1;
  const containerFee = o.container?.fee ? String(o.container.fee) : "";
  const saved = JSON.stringify(orderPayload(lines, isDelivery, delivery, !!o.container, containerQty, containerFee));
  return { lines, missing, delivery, isDelivery, hasContainer: !!o.container, containerQty, containerFee, saved };
}

/**
 * Selección de productos y cobro. `mode`: venta rápida (con "Lo saco yo"), domicilio (datos del cliente siempre a la vista)
 * o pedido de mesa (`order`: Guardar, Cobrar o cancelar). Mesa y domicilio vuelven al inicio al terminar.
 */
export function SaleScreen({
  mode,
  products,
  categories,
  order,
  closed = false,
}: {
  mode: SaleMode;
  products: ClientProduct[];
  categories: Category[];
  order?: ClientOrder;
  closed?: boolean;
}) {
  const router = useRouter();
  const productsById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [init] = useState(() => (order ? fromOrder(order, productsById) : null));
  const active = order ? { id: order.id, name: orderLabel(order), kind: order.kind } : null;
  const [rev, setRev] = useState(order?.rev ?? 0);
  const [cat, setCat] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<Line[]>(init?.lines ?? []);
  const [configuring, setConfiguring] = useState<ClientProduct | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [cashReceived, setCashReceived] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [containerFeeInput, setContainerFeeInput] = useState(init?.containerFee ?? "");
  const [hasContainer, setHasContainer] = useState(init?.hasContainer ?? false);
  const [containerQty, setContainerQty] = useState(init?.containerQty ?? 1);
  const isDelivery = mode === "delivery" || !!init?.isDelivery;
  const [delivery, setDelivery] = useState<Delivery>(init?.delivery ?? EMPTY_DELIVERY);
  const setDel = (k: keyof typeof delivery) => (v: string) => setDelivery((d) => ({ ...d, [k]: v }));
  const [error, setError] = useState("");
  const [ticket, setTicket] = useState<TicketSale | null>(null);
  const [consuming, setConsuming] = useState(false); // confirmar "lo saco yo"
  const [bdayOpen, setBdayOpen] = useState(false); // selector de la promo de cumpleaños
  const [reviewing, setReviewing] = useState(false); // ventana "Revisar y cobrar"
  const [consumeNote, setConsumeNote] = useState("");
  const [consumed, setConsumed] = useState(0); // total anotado (aviso)
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(init?.saved ?? ""); // pedido tal como está guardado (para saber si hay cambios)
  const [cancelling, setCancelling] = useState(false);
  const [leaving, setLeaving] = useState(false); // confirmar salida con cambios sin guardar
  const [notice] = useState(init?.missing ? `${init.missing} producto(s) de ${order!.name} ya no están disponibles y se quitaron del pedido.` : "");
  const finished = useRef(false); // esta caja ya cobró, guardó o canceló el pedido
  const cartRef = useRef<HTMLElement>(null);
  const [cartInView, setCartInView] = useState(false);

  // La barra flotante "Carrito" sobra cuando el carrito ya está en pantalla (móvil).
  useEffect(() => {
    const el = cartRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setCartInView(!!e?.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const colorOf = useMemo(() => new Map(categories.map((c) => [c.id, c.color])), [categories]);
  const bdayCategory = categories.find((c) => c.slug === BIRTHDAY_CATEGORY_SLUG)?.id;
  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("es");
    // Agotados no se muestran en Vender.
    return products.filter((p) => stockStatus(p) !== "out" && (cat === "all" || p.categoryId === cat) && (!q || p.name.toLocaleLowerCase("es").includes(q)));
  }, [products, cat, query]);

  const itemsTotal = cart.reduce((s, l) => s + l.unitPrice * l.qty - l.discount, 0);
  const fee = isDelivery ? Number(delivery.fee || 0) : 0;
  const containerFee = hasContainer ? containerQty * Number(containerFeeInput || 0) : 0;
  const total = itemsTotal + fee + containerFee;
  const units = cart.reduce((s, l) => s + l.qty, 0);
  const transfer = Number(transferAmount || 0);
  // Parte que se paga en efectivo: todo (efectivo), el resto de la transferencia (mixto) o nada.
  const cashPart = method === "cash" ? total : method === "mixed" ? Math.max(total - transfer, 0) : 0;
  const received = Number(cashReceived || 0);
  const takesCash = method === "cash" || method === "mixed";
  const cashShort = takesCash && cashReceived !== "" && received < cashPart;
  const mixedInvalid = method === "mixed" && (transfer <= 0 || transfer >= total);
  const deliveryInvalid = isDelivery && (delivery.customer.trim().length < 2 || delivery.address.trim().length < 3);
  const cannotCharge = !cart.length || cashShort || mixedInvalid || deliveryInvalid || pending;
  const changeDue = cashShort ? cashPart - received : cashReceived === "" ? 0 : received - cashPart;

  const payload = orderPayload(cart, isDelivery, delivery, hasContainer, containerQty, containerFeeInput);
  const dirty = !!active && JSON.stringify(payload) !== saved;
  const unsaved = dirty || (!active && cart.length > 0); // venta sin cobrar también se pierde al salir

  // Recargar o cerrar la pestaña con cambios sin guardar: aviso del navegador.
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  // Promo de cumpleaños: un solo producto de Helados por pedido.
  const bdayLine = cart.find((l) => l.discount > 0);
  const helados = cart.filter((l) => l.product.categoryId === bdayCategory);

  function add(product: ClientProduct, variant: string | undefined, addonNames: string[], qty: number) {
    const priced = unitPrice(product, variant, addonNames);
    const base = [product.id, variant ?? "", ...[...addonNames].sort()].join("|");
    setCart((c) => {
      // Se suma a la línea igual SIN promo; la del cumpleañero no se toca (otra persona de la mesa paga precio normal).
      const found = c.find((l) => l.key.split("#")[0] === base && l.discount === 0);
      if (found) return c.map((l) => (l === found ? { ...l, qty: l.qty + qty } : l));
      const key = c.some((l) => l.key.split("#")[0] === base) ? `${base}#${Date.now()}` : base;
      return [...c, { key, product, variant, addons: priced.addons, unitPrice: priced.unitPrice, qty, discount: 0 }];
    });
    setError("");
    setConsumed(0);
  }

  function pick(p: ClientProduct) {
    if (p.variants.length || p.addons.length) setConfiguring(p);
    else add(p, undefined, [], 1);
  }

  const setQty = (key: string, qty: number) => setCart((c) => (qty <= 0 ? c.filter((l) => l.key !== key) : c.map((l) => (l.key === key ? { ...l, qty } : l))));
  // Pone (o quita, con null) la promo en una sola línea: 50 % de una unidad.
  function setBirthday(key: string | null) {
    setCart((c) => c.map((l) => ({ ...l, discount: l.key === key ? birthdayDiscount(l.unitPrice) : 0 })));
    if (key) setBdayOpen(false);
  }

  // Marcar porta muestra sus campos debajo y lleva el cursor al valor.
  function togglePorta(on: boolean) {
    setHasContainer(on);
    if (on) requestAnimationFrame(() => document.getElementById("container-fee")?.focus());
  }

  function checkout() {
    setError("");
    finished.current = true;
    startTransition(async () => {
      const res = await submitSale({
        items: cart.map((l) => ({
          productId: l.product.id,
          variant: l.variant,
          addons: l.addons.map((a) => a.name),
          qty: l.qty,
          birthday: l.discount > 0 || undefined,
        })),
        paymentMethod: method,
        orderId: active?.id,
        cashReceived: takesCash && cashReceived !== "" ? received : undefined,
        transferAmount: method === "mixed" ? transfer : undefined,
        containerFee: containerFee || undefined,
        containerQty: containerFee ? containerQty : undefined,
        delivery: isDelivery
          ? {
              customer: delivery.customer,
              phone: delivery.phone || undefined,
              address: delivery.address,
              notes: delivery.notes || undefined,
              fee,
            }
          : undefined,
      });
      if (res.error) {
        finished.current = false;
        return setError(res.error);
      }
      setReviewing(false);
      setTicket(res.sale!);
      resetOrder();
      setSaved(JSON.stringify(orderPayload([], isDelivery, EMPTY_DELIVERY, false, 1, ""))); // ya cobrado: nada pendiente al salir
    });
  }

  // Deja el pedido en blanco (productos, pago, domicilio, porta y promo) para el siguiente cliente.
  function resetOrder() {
    setCart([]);
    setBdayOpen(false);
    setCashReceived("");
    setTransferAmount("");
    setMethod("cash");
    setContainerFeeInput("");
    setHasContainer(false);
    setContainerQty(1);
    setDelivery(EMPTY_DELIVERY);
  }

  // Al inicio de Vender; `aviso` se muestra allá (pedido guardado, cancelado…).
  const goHome = (aviso?: string) => router.push(aviso ? `/pos?aviso=${encodeURIComponent(aviso)}` : "/pos");

  // Otra caja lo cobró o lo canceló (o se abrió un enlace viejo): de vuelta al inicio con aviso.
  useEffect(() => {
    if (closed && !finished.current) router.replace(`/pos?aviso=${encodeURIComponent("Ese pedido ya se cobró o se canceló.")}`);
  }, [closed, router]);
  // Mesa y domicilio terminan al cerrar el ticket; la venta rápida sigue para el siguiente cliente.
  function closeTicket() {
    setTicket(null);
    if (mode !== "quick") goHome();
  }

  function saveActive() {
    if (!active) return;
    setError("");
    startTransition(async () => {
      const res = await saveOrderAction({ orderId: active.id, rev, ...payload });
      if (res.error !== undefined) return setError(res.error);
      setRev(res.rev);
      setSaved(JSON.stringify(payload));
      goHome(`${active.name}: pedido guardado.`);
    });
  }

  function cancelActive() {
    if (!active) return;
    finished.current = true;
    startTransition(async () => {
      const res = await cancelOrderAction(active.id);
      setCancelling(false);
      if (res.error !== undefined) {
        finished.current = false;
        return setError(res.error);
      }
      setSaved(JSON.stringify(payload));
      goHome(`${active.name}: pedido cancelado.`);
    });
  }

  function consume() {
    setError("");
    startTransition(async () => {
      const res = await submitConsumption({
        items: cart.map((l) => ({ productId: l.product.id, variant: l.variant, addons: l.addons.map((a) => a.name), qty: l.qty })),
        note: consumeNote || undefined,
      });
      setConsuming(false);
      if (res.error) return setError(res.error);
      setConsumed(itemsTotal);
      resetOrder();
      setConsumeNote("");
    });
  }

  const inCart = new Map<string, number>();
  for (const l of cart) inCart.set(l.product.id, (inCart.get(l.product.id) ?? 0) + l.qty);
  const MethodIcon = METHOD_ICON[method];

  return (
    <>
    <div className="grid gap-4 pb-20 sm:gap-x-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_1fr] lg:pb-0 xl:grid-cols-[minmax(0,1fr)_27rem]">
      {/* Volver al inicio y qué se está atendiendo */}
      <div className="order-first flex items-center gap-3 lg:col-start-1 lg:row-start-1">
        <Button asChild variant="outline" className="h-12 rounded-2xl border-2 border-white bg-card px-4 text-base shadow-sm">
          <Link
            href="/pos"
            onClick={(e) => {
              if (!unsaved) return;
              e.preventDefault();
              setLeaving(true);
            }}
          >
            <ArrowLeft aria-hidden /> Pedidos
          </Link>
        </Button>
        <p className="flex min-w-0 items-center gap-2 font-heading text-lg">
          {active ? <Utensils aria-hidden className="size-5 shrink-0 text-primary" /> : isDelivery ? <Bike aria-hidden className="size-5 shrink-0 text-primary" /> : <Zap aria-hidden className="size-5 shrink-0 text-primary" />}
          <span className="truncate">{active ? active.name : mode === "delivery" ? "Domicilio" : "Venta rápida"}</span>
        </p>
      </div>

      <section aria-label="Productos" className="flex min-w-0 flex-col gap-3 lg:col-start-1 lg:row-start-2">
        <div className="relative">
          <Search aria-hidden className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Buscar producto"
            placeholder="Buscar producto…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-12 rounded-full border-2 border-white bg-card pl-11 text-base shadow-[var(--sticker-shadow)]"
          />
        </div>
        {/* Categorías en una fila que se desliza; el punto de color ayuda a reconocerlas */}
        <div role="group" aria-label="Categorías" className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pt-1 pb-2 [scrollbar-width:none]">
          {[{ id: "all", name: "Todo", color: "var(--uva-700)" }, ...categories].map((c) => {
            const on = cat === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setCat(c.id)}
                className={cn(
                  "flex h-11 shrink-0 snap-start items-center gap-2 rounded-full border-2 px-4 font-heading text-[15px] whitespace-nowrap transition-[background-color,color,transform] duration-150 active:scale-[0.97]",
                  on ? "border-white bg-primary text-primary-foreground shadow-[0_3px_0_var(--press-shadow)]" : "border-white bg-card text-foreground shadow-sm",
                )}
              >
                <span aria-hidden className="size-3 shrink-0 rounded-full ring-2 ring-white" style={{ background: c.color }} />
                {c.name}
              </button>
            );
          })}
        </div>
        {visible.length === 0 ? (
          <p className="py-10 text-center text-muted-foreground">No hay productos para mostrar.</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {visible.map((p) => (
              <ProductCard key={p.id} product={p} color={colorOf.get(p.categoryId)} inCart={inCart.get(p.id) ?? 0} onPick={() => pick(p)} />
            ))}
          </div>
        )}
      </section>

      <aside
        ref={cartRef}
        id="carrito"
        aria-label="Carrito"
        className="sticker order-first flex scroll-mt-4 flex-col self-start overflow-hidden bg-card lg:sticky lg:top-22 lg:order-none lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-6rem)]"
      >
        <div className="flex min-h-15 items-center gap-2 bg-lila-100 px-4 py-3">
          {active ? (active.kind === "delivery" ? <Bike aria-hidden className="shrink-0 text-primary" /> : <Utensils aria-hidden className="shrink-0 text-primary" />) : <ShoppingBag aria-hidden className="shrink-0 text-primary" />}
          <h2 className="min-w-0 truncate text-xl font-semibold">{active ? active.name : "Pedido"}</h2>
          {units > 0 && <span className="rounded-full bg-primary px-2 py-0.5 font-heading text-sm text-primary-foreground">{units}</span>}
          <span className="ml-auto flex shrink-0 items-center">
            {cart.length > 0 && (
              <Button type="button" variant="ghost" className="h-10 rounded-xl text-muted-foreground" onClick={active ? () => setCart([]) : resetOrder}>
                <Trash2 /> Vaciar
              </Button>
            )}
            {active && (
              <Button type="button" variant="ghost" size="icon" aria-label={`Cancelar pedido ${active.name}`} title="Cancelar pedido" className="size-10 rounded-xl text-muted-foreground" onClick={() => setCancelling(true)}>
                <X />
              </Button>
            )}
          </span>
        </div>

        <div className="flex flex-col gap-3 p-4 lg:min-h-0 lg:flex-1">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-3 text-center text-muted-foreground lg:flex-1 lg:justify-center">
              <span aria-hidden className="text-4xl">🍦</span>
              <p>{active ? `Toca los productos para agregarlos a ${active.name}.` : "Toca un producto para agregarlo al pedido."}</p>
            </div>
          ) : (
            <ul className="-mx-1 flex max-h-[42dvh] flex-col gap-2 overflow-y-auto overscroll-contain px-1 lg:max-h-none lg:min-h-[6rem] lg:flex-[1_1_8rem]">
              <AnimatePresence initial={false}>
                {cart.map((l) => (
                  <motion.li
                    key={l.key}
                    layout
                    initial={{ opacity: 0, transform: "translateX(12px)" }}
                    animate={{ opacity: 1, transform: "translateX(0px)" }}
                    exit={{ opacity: 0, transform: "translateX(-12px)" }}
                    transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                    className={cn("flex items-center gap-3 rounded-2xl bg-lila-100/70 p-2", l.discount > 0 && "ring-2 ring-caramelo-400")}
                  >
                    <div className="relative shrink-0">
                      <ProductImage src={l.product.imageUrl} name={l.product.name} color={colorOf.get(l.product.categoryId)} className="size-14 rounded-xl" />
                      {l.discount > 0 && (
                        <span className="absolute -top-1.5 -left-1.5 grid size-6 place-items-center rounded-full bg-caramelo-400 text-uva-900 ring-2 ring-white">
                          <Cake aria-label="Promo de cumpleaños" className="size-3.5" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 font-heading leading-tight font-semibold">{l.product.name}</p>
                      {(l.variant || l.addons.length > 0) && (
                        <p className="line-clamp-1 text-xs text-muted-foreground">{[l.variant, ...l.addons.map((a) => `+ ${a.name}`)].filter(Boolean).join(" · ")}</p>
                      )}
                      <p className="flex flex-wrap items-baseline gap-x-1.5 font-heading text-sm font-semibold text-primary tabular-nums">
                        {l.discount > 0 && <span className="text-xs font-normal text-muted-foreground line-through">{formatCOP(l.unitPrice * l.qty)}</span>}
                        {formatCOP(l.unitPrice * l.qty - l.discount)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center rounded-full border-2 border-white bg-card shadow-sm">
                      <button
                        type="button"
                        aria-label={`Quitar uno de ${l.product.name}`}
                        onClick={() => setQty(l.key, l.qty - 1)}
                        className="grid size-10 place-items-center rounded-full text-primary active:bg-muted"
                      >
                        {l.qty === 1 ? <Trash2 className="size-4" /> : <Minus className="size-4" />}
                      </button>
                      <span className="w-6 text-center font-heading tabular-nums">{l.qty}</span>
                      <button
                        type="button"
                        aria-label={`Agregar uno de ${l.product.name}`}
                        onClick={() => setQty(l.key, l.qty + 1)}
                        className="grid size-10 place-items-center rounded-full text-primary active:bg-muted"
                      >
                        <Plus className="size-4" />
                      </button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}

          {/* Celular: con el pedido vacío solo se ve el aviso, para que los productos queden cerca */}
          <div className={cn("contents", !cart.length && !active && "max-lg:hidden")}>
            {/* Opciones y pago: toman su alto; si no cabe, se desliza esta parte y el cobro queda fijo abajo */}
            <div className="-mx-1 flex flex-col gap-2.5 border-t-2 border-dashed border-border px-1 pt-3 lg:min-h-[9rem] lg:flex-[0_1_auto] lg:overflow-y-auto lg:overscroll-contain">
              {isDelivery && (
                // Domicilio: los datos del cliente van justo después de los productos
                <fieldset id="delivery-fields" className="grid grid-cols-2 gap-2 rounded-2xl bg-lila-100/70 p-2.5">
                  <legend className="sr-only">Datos del domicilio</legend>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="del-customer" className="text-xs">Cliente *</Label>
                    <Input id="del-customer" value={delivery.customer} onChange={(e) => setDel("customer")(e.target.value)} autoComplete="off" className="h-10 bg-card" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="del-phone" className="text-xs">Teléfono</Label>
                    <Input id="del-phone" type="tel" inputMode="tel" value={delivery.phone} onChange={(e) => setDel("phone")(e.target.value)} className="h-10 bg-card" />
                  </div>
                  <div className="col-span-2 flex flex-col gap-1">
                    <Label htmlFor="del-address" className="text-xs">Dirección *</Label>
                    <Input id="del-address" value={delivery.address} onChange={(e) => setDel("address")(e.target.value)} autoComplete="off" className="h-10 bg-card" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="del-fee" className="text-xs">Valor domicilio</Label>
                    <MoneyInput id="del-fee" value={delivery.fee} onValueChange={setDel("fee")} className="h-10 bg-card" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="del-notes" className="text-xs">Notas</Label>
                    <Input id="del-notes" value={delivery.notes} onChange={(e) => setDel("notes")(e.target.value)} placeholder="Torre 2, apto 301" className="h-10 bg-card" />
                  </div>
                </fieldset>
              )}

              <div className="grid grid-cols-2 gap-2">
                <label className={TOGGLE}>
                  <input type="checkbox" checked={hasContainer} onChange={(e) => togglePorta(e.target.checked)} className="absolute inset-0 size-full cursor-pointer appearance-none rounded-xl opacity-0" />
                  <CupSoda aria-hidden className="size-5 shrink-0" />
                  Porta
                </label>
                <button
                  type="button"
                  aria-expanded={bdayOpen}
                  aria-controls="bday-panel"
                  disabled={!helados.length}
                  title={helados.length ? undefined : "Agrega un helado para usar la promo"}
                  onClick={() => setBdayOpen((o) => !o)}
                  className={cn(TOGGLE, "disabled:cursor-not-allowed disabled:opacity-50", (bdayLine || bdayOpen) && "border-caramelo-400 bg-caramelo-400/25")}
                >
                  <Cake aria-hidden className="size-5 shrink-0" />
                  Cumpleaños
                </button>
              </div>

              {bdayOpen && (
                <div id="bday-panel" role="group" aria-label="Promo de cumpleaños" className="flex flex-col gap-2 rounded-2xl bg-caramelo-400/20 p-2.5">
                  {bdayLine ? (
                    <div className="flex items-center gap-2">
                      <p className="min-w-0 flex-1 text-sm text-pretty">
                        La promo ya está en <strong>{bdayLine.product.name}</strong> (−{formatCOP(bdayLine.discount)}). Es una por cumpleañero.
                      </p>
                      <Button type="button" variant="outline" className="h-10 rounded-xl bg-card" onClick={() => setBirthday(null)}>
                        Quitar promo
                      </Button>
                    </div>
                  ) : (
                    <>
                      <p className="text-center font-heading text-sm">¿A qué helado se le aplica el 50 %?</p>
                      <div className="grid grid-cols-2 gap-2">
                        {helados.map((l) => (
                          <button
                            key={l.key}
                            type="button"
                            onClick={() => setBirthday(l.key)}
                            className="flex items-center gap-2 rounded-xl border-2 border-white bg-card p-1.5 text-left shadow-sm transition-transform duration-150 active:scale-[0.97]"
                          >
                            <ProductImage src={l.product.imageUrl} name={l.product.name} color={colorOf.get(l.product.categoryId)} className="size-10 shrink-0 rounded-lg" />
                            <span className="min-w-0 flex-1">
                              <span className="line-clamp-1 font-heading text-sm leading-tight">{l.product.name}</span>
                              <span className="text-xs text-muted-foreground tabular-nums">−{formatCOP(birthdayDiscount(l.unitPrice))}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {hasContainer && (
                <fieldset id="container-fields" className="grid grid-cols-[auto_1fr_auto] items-end gap-2 rounded-2xl bg-lila-100/70 p-2.5">
                  <legend className="sr-only">Porta / envase</legend>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="container-qty" className="text-xs">Cantidad</Label>
                    <div className="flex h-10 items-center rounded-full border-2 border-white bg-card shadow-sm">
                      <button type="button" aria-label="Un porta menos" onClick={() => setContainerQty((q) => Math.max(1, q - 1))} className="grid size-9 place-items-center rounded-full text-primary active:bg-muted">
                        <Minus className="size-4" />
                      </button>
                      <input
                        id="container-qty"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={99}
                        value={containerQty}
                        onChange={(e) => setContainerQty(Math.min(99, Math.max(1, Math.trunc(Number(e.target.value)) || 1)))}
                        className="w-7 [appearance:textfield] bg-transparent text-center font-heading tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button type="button" aria-label="Un porta más" onClick={() => setContainerQty((q) => Math.min(99, q + 1))} className="grid size-9 place-items-center rounded-full text-primary active:bg-muted">
                        <Plus className="size-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="container-fee" className="text-xs">Valor de cada porta</Label>
                    <MoneyInput id="container-fee" value={containerFeeInput} onValueChange={setContainerFeeInput} className="h-10 bg-card" />
                  </div>
                  <p className="pb-2.5 font-heading text-sm tabular-nums">= {formatCOP(containerFee)}</p>
                </fieldset>
              )}

              <div role="radiogroup" aria-label="Método de pago" className="grid grid-cols-3 gap-2">
                {METHODS.map((m) => {
                  const Icon = METHOD_ICON[m];
                  const on = method === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setMethod(m)}
                      className={cn(
                        "flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-1 font-heading text-xs transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.97] sm:text-sm",
                        on ? "border-primary bg-primary text-primary-foreground shadow-[0_3px_0_var(--press-shadow)]" : "border-border bg-card text-foreground",
                      )}
                    >
                      <Icon aria-hidden className="size-4 shrink-0" />
                      {PAYMENT_LABELS[m]}
                    </button>
                  );
                })}
              </div>

              {takesCash && (
                <div className="flex flex-col gap-1.5 rounded-2xl bg-lila-100/70 p-2.5">
                  {method === "mixed" && (
                    // Mismo formato que el efectivo: casilla angosta y lo que falta en efectivo al lado
                    <div className="grid grid-cols-[minmax(6rem,9rem)_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 border-b border-dashed border-border pb-2">
                      <label htmlFor="transferAmount" className="col-span-2 font-heading text-xs font-medium">
                        Valor por transferencia
                      </label>
                      <MoneyInput id="transferAmount" value={transferAmount} onValueChange={setTransferAmount} className="h-10 bg-card text-base" aria-invalid={mixedInvalid} />
                      <p className="font-heading text-sm tabular-nums">
                        {mixedInvalid ? (
                          <span className="text-destructive">Mayor a $ 0 y menor a {formatCOP(total)}</span>
                        ) : (
                          <>
                            En efectivo: <strong className="text-base">{formatCOP(cashPart)}</strong>
                          </>
                        )}
                      </p>
                    </div>
                  )}
                  {/* Casilla angosta y el cambio en grande justo al lado */}
                  <div className="grid grid-cols-[minmax(6rem,9rem)_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
                    <label htmlFor="cashReceived" className="col-span-2 font-heading text-xs font-medium">
                      Efectivo recibido (vacío = exacto)
                    </label>
                    <MoneyInput id="cashReceived" value={cashReceived} onValueChange={setCashReceived} className="h-10 bg-card text-base" aria-invalid={cashShort} />
                    <p aria-live="polite" className={cn("flex flex-wrap items-baseline gap-x-1.5 font-heading tabular-nums", cashShort ? "text-destructive" : "text-primary")}>
                      <span className="text-sm font-medium text-muted-foreground">{cashShort ? "Faltan:" : "Cambio:"}</span>{" "}
                      <span className="text-2xl leading-none font-semibold">{formatCOP(changeDue)}</span>
                    </p>
                    <div className="col-span-2 flex flex-wrap gap-1.5">
                      {QUICK_CASH.filter((v) => v >= cashPart).slice(0, 3).map((v) => (
                        <Button key={v} type="button" variant="outline" className="h-9 rounded-full bg-card px-3 text-xs" onClick={() => setCashReceived(String(v))}>
                          {formatCOP(v)}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {error && !reviewing && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>

            {/* Total y cobro siempre a la vista */}
            <div className="flex shrink-0 flex-col gap-2 border-t-2 border-dashed border-border pt-2.5">
              {(fee > 0 || containerFee > 0) && (
                <dl className="flex flex-col text-xs text-muted-foreground">
                  <div className="flex justify-between">
                    <dt>Productos</dt>
                    <dd className="tabular-nums">{formatCOP(itemsTotal)}</dd>
                  </div>
                  {containerFee > 0 && (
                    <div className="flex justify-between">
                      <dt>Porta / envase{containerQty > 1 && ` x${containerQty}`}</dt>
                      <dd className="tabular-nums">{formatCOP(containerFee)}</dd>
                    </div>
                  )}
                  {fee > 0 && (
                    <div className="flex justify-between">
                      <dt>Domicilio</dt>
                      <dd className="tabular-nums">{formatCOP(fee)}</dd>
                    </div>
                  )}
                </dl>
              )}
              {deliveryInvalid && <p className="text-xs text-destructive">Completa el cliente y la dirección del domicilio.</p>}
              <div className="flex gap-2">
                <Button
                  type="button"
                  disabled={cannotCharge}
                  onClick={() => {
                    setError("");
                    setReviewing(true);
                  }}
                  className="press-3d h-14 flex-1 rounded-2xl text-lg"
                >
                  Cobrar {formatCOP(total)}
                </Button>
                {active && (
                  <Button type="button" variant="outline" disabled={!dirty || pending} onClick={saveActive} className="h-14 rounded-2xl px-3 text-sm" title="Guardar el pedido y volver a venta rápida">
                    <Save aria-hidden /> Guardar
                  </Button>
                )}
                {mode === "quick" && (
                  <Button type="button" variant="outline" disabled={!cart.length || pending} onClick={() => setConsuming(true)} className="h-14 rounded-2xl px-3 text-xs" title="Lo saco yo (anotar a mi cuenta)">
                    <HandCoins aria-hidden /> Lo saco yo
                  </Button>
                )}
              </div>
            </div>
          </div>
          {notice && (
            <p role="status" className="text-center text-sm text-muted-foreground">
              {notice}
            </p>
          )}
          {consumed > 0 && (
            <p role="status" className="text-sm text-muted-foreground">
              Consumo anotado a tu cuenta: {formatCOP(consumed)}. Lo ves en Caja.
            </p>
          )}
        </div>
      </aside>

      {/* Barra móvil: fotos de lo que va en el pedido + total; lleva al pedido */}
      {cart.length > 0 && !cartInView && (
        <a
          href="#carrito"
          className="press-3d fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] z-20 flex h-16 items-center gap-3 rounded-2xl bg-primary px-3 font-heading text-primary-foreground md:inset-x-4 md:bottom-4 lg:hidden"
        >
          <span className="flex -space-x-3">
            {cart.slice(0, 3).map((l) => (
              <ProductImage key={l.key} src={l.product.imageUrl} name={l.product.name} color={colorOf.get(l.product.categoryId)} className="size-10 rounded-full ring-2 ring-white" />
            ))}
          </span>
          <span className="min-w-0 flex-1 truncate">Ver carrito · {units}</span>
          <span className="text-lg tabular-nums">{formatCOP(total)}</span>
        </a>
      )}

    </div>

      <Modal open={!!configuring} onClose={() => setConfiguring(null)} title={configuring?.name ?? ""} dismissible>
        {configuring && (
          <Configurator
            key={configuring.id}
            product={configuring}
            color={colorOf.get(configuring.categoryId)}
            onAdd={(variant, addons, qty) => {
              add(configuring, variant, addons, qty);
              setConfiguring(null);
            }}
          />
        )}
      </Modal>

      {/* Revisar y cobrar: lo que se lleva el cliente, con foto, antes de registrar la venta */}
      <Modal open={reviewing} onClose={() => !pending && setReviewing(false)} title="Revisar y cobrar" size="md">
        <div className="flex flex-col gap-4">
          <ul className="flex flex-col gap-2">
            {cart.map((l) => (
              <li key={l.key} className="flex items-center gap-3 rounded-2xl bg-lila-100/70 p-2">
                <ProductImage src={l.product.imageUrl} name={l.product.name} color={colorOf.get(l.product.categoryId)} className="size-14 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 font-heading leading-tight font-semibold">
                    {l.qty} × {l.product.name}
                  </p>
                  {(l.variant || l.addons.length > 0) && (
                    <p className="line-clamp-1 text-xs text-muted-foreground">{[l.variant, ...l.addons.map((a) => `+ ${a.name}`)].filter(Boolean).join(" · ")}</p>
                  )}
                  {l.discount > 0 && (
                    <p className="flex items-center gap-1 text-xs font-medium text-uva-900">
                      <Cake aria-hidden className="size-3.5" /> Cumpleaños −{formatCOP(l.discount)}
                    </p>
                  )}
                </div>
                <span className="font-heading font-semibold tabular-nums">{formatCOP(l.unitPrice * l.qty - l.discount)}</span>
              </li>
            ))}
          </ul>
          <dl className="flex flex-col gap-1 text-sm">
            {containerFee > 0 && (
              <div className="flex justify-between">
                <dt className="flex items-center gap-1.5">
                  <CupSoda aria-hidden className="size-4 text-primary" /> Porta{containerQty > 1 && ` x${containerQty}`}
                </dt>
                <dd className="tabular-nums">{formatCOP(containerFee)}</dd>
              </div>
            )}
            {isDelivery && (
              <div className="flex justify-between gap-3">
                <dt className="flex min-w-0 items-center gap-1.5">
                  <Bike aria-hidden className="size-4 shrink-0 text-primary" /> <span className="truncate">Domicilio · {delivery.customer}</span>
                </dt>
                <dd className="tabular-nums">{formatCOP(fee)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="flex items-center gap-1.5">
                <MethodIcon aria-hidden className="size-4 text-primary" /> Pago
              </dt>
              <dd>{PAYMENT_LABELS[method]}</dd>
            </div>
            {takesCash && cashReceived !== "" && (
              <div className="flex justify-between">
                <dt>Recibido · cambio</dt>
                <dd className="tabular-nums">
                  {formatCOP(received)} · <strong>{formatCOP(changeDue)}</strong>
                </dd>
              </div>
            )}
          </dl>
          <div className="flex items-baseline justify-between border-t-2 border-dashed border-border pt-3">
            <span className="font-heading text-lg">Total</span>
            <span className="font-heading text-3xl font-semibold text-primary tabular-nums">{formatCOP(total)}</span>
          </div>
          {error && (
            <p role="alert" className="text-center text-sm text-destructive">
              {error}
            </p>
          )}
          <ModalActions>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setReviewing(false)}>
              Volver
            </Button>
            <Button type="button" className="press-3d" disabled={cannotCharge} onClick={checkout}>
              {pending ? "Cobrando…" : "Confirmar cobro"}
            </Button>
          </ModalActions>
        </div>
      </Modal>

      <ConfirmModal
        open={cancelling}
        title="Cancelar pedido"
        message={`¿Cancelar el pedido de ${active?.name ?? ""}? Se borra lo que tiene y no se cobra nada.`}
        confirmLabel="Sí, cancelar"
        destructive
        onConfirm={cancelActive}
        onCancel={() => setCancelling(false)}
      />

      <ConfirmModal
        open={leaving}
        title="Cambios sin guardar"
        message={active ? `${active.name} tiene cambios sin guardar. Si sales, se pierden.` : "Hay productos sin cobrar. Si sales, se borran del panel."}
        confirmLabel="Salir sin guardar"
        destructive
        onConfirm={() => {
          setLeaving(false);
          setSaved(JSON.stringify(payload)); // ya confirmado: el aviso del navegador no vuelve a salir
          goHome();
        }}
        onCancel={() => setLeaving(false)}
      />

      <Modal open={consuming} onClose={() => setConsuming(false)} title="Anotar a mi cuenta">
        <div className="flex flex-col gap-4">
          <p className="text-center text-pretty">
            Vas a sacar {units} producto(s) por <strong>{formatCOP(itemsTotal)}</strong>. No entra dinero a la caja: queda anotado como lo que debes y el
            administrador lo ve al final del mes.
          </p>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="consume-note">Nota (opcional)</Label>
            <Input id="consume-note" value={consumeNote} onChange={(e) => setConsumeNote(e.target.value)} placeholder="Ej: almuerzo" className="h-11" />
          </div>
          <ModalActions>
            <Button type="button" variant="outline" onClick={() => setConsuming(false)}>
              Cancelar
            </Button>
            <Button type="button" disabled={pending} onClick={consume}>
              {pending ? "Anotando…" : "Sí, anotar"}
            </Button>
          </ModalActions>
        </div>
      </Modal>

      <Modal open={!!ticket} onClose={closeTicket} title="Venta registrada" dismissible>
        {ticket && (
          <div className="flex flex-col gap-5">
            <Ticket sale={ticket} />
            <ChangeMethod key={ticket.id} saleId={ticket.id} current={ticket.paymentMethod} total={ticket.total} onChanged={(c) => setTicket((t) => (t ? { ...t, ...c } : t))} />
            <ModalActions>
              <Button type="button" variant="outline" onClick={() => window.print()}>
                Imprimir
              </Button>
              <Button type="button" className="press-3d" onClick={closeTicket}>
                {mode === "quick" ? "Nueva venta" : "Listo"}
              </Button>
            </ModalActions>
          </div>
        )}
      </Modal>
    </>
  );
}
