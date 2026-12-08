"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bike, ChevronRight, Plus, Utensils, Zap } from "lucide-react";
import { Modal, ModalActions } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCOP } from "@/lib/money";
import type { ClientOrder, ClientTable } from "@/lib/orders";
import { cn } from "@/lib/utils";
import type { TicketSale } from "./actions";
import { addTableAction, createOrderAction, removeTableAction } from "./order-actions";
import { Ticket } from "./ticket";

const time = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", timeStyle: "short" });

/** Inicio de Vender: venta rápida, domicilio, nuevo pedido de mesa, pedidos abiertos y domicilios de hoy. */
export function PosHome({
  orders,
  tables,
  deliveries,
  notice,
  isAdmin,
}: {
  orders: ClientOrder[];
  tables: ClientTable[];
  deliveries: TicketSale[];
  notice: string;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [detailId, setDetailId] = useState<string | null>(null);
  const detail = deliveries.find((d) => d.id === detailId) ?? null;
  const [newOpen, setNewOpen] = useState(false);
  const [newError, setNewError] = useState("");
  const [tableName, setTableName] = useState("");
  const [pending, startTransition] = useTransition();
  const busyTables = new Set(orders.map((o) => o.tableId).filter(Boolean));

  // Otros cajeros pueden abrir o cobrar pedidos: se refresca la lista cada 20 s.
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 20_000);
    return () => clearInterval(t);
  }, [router]);

  function createNew(table: ClientTable) {
    setNewError("");
    startTransition(async () => {
      const res = await createOrderAction({ kind: "table", tableId: table.id });
      if (res.error !== undefined) return setNewError(res.error);
      router.push(`/pos/mesa/${res.orderId}`);
    });
  }

  function addTable() {
    setNewError("");
    startTransition(async () => {
      const res = await addTableAction(tableName);
      if (res.error !== undefined) return setNewError(res.error);
      setTableName("");
    });
  }

  function removeTable(t: ClientTable) {
    setNewError("");
    startTransition(async () => {
      const res = await removeTableAction(t.id);
      if (res.error !== undefined) setNewError(res.error);
    });
  }

  const START =
    "sticker flex h-32 flex-col items-center justify-center gap-2 p-3 font-heading text-lg transition-transform duration-150 active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-ring sm:h-36 sm:text-xl";

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {notice && (
        <p role="status" className="rounded-2xl bg-card px-4 py-3 text-center text-sm shadow-sm">
          {notice}
        </p>
      )}

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <Link href="/pos/venta-rapida" className={cn(START, "bg-primary text-primary-foreground")}>
          <Zap aria-hidden className="size-8" /> Venta rápida
        </Link>
        <Link href="/pos/domicilio" className={cn(START, "bg-card text-primary")}>
          <Bike aria-hidden className="size-8" /> Domicilio
        </Link>
        <button
          type="button"
          onClick={() => {
            setNewError("");
            setNewOpen(true);
          }}
          className={cn(START, "border-dashed bg-lila-100 text-primary")}
        >
          <Plus aria-hidden className="size-8" /> Nuevo pedido
        </button>
      </div>

      <section aria-labelledby="abiertos" className="flex flex-col gap-3">
        <h2 id="abiertos" className="flex items-center justify-center gap-2 text-xl font-semibold">
          Pedidos abiertos
          <span className="rounded-full bg-card px-2.5 py-0.5 font-heading text-sm">{orders.length}</span>
        </h2>
        {orders.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">No hay pedidos abiertos. Toca «Nuevo pedido» para atender una mesa.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {orders.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/pos/mesa/${o.id}`}
                  className="sticker flex h-24 w-full items-center justify-center gap-2 bg-card p-3 font-heading text-lg text-primary transition-transform duration-150 active:scale-[0.97] focus-visible:ring-4 focus-visible:ring-ring"
                >
                  {o.kind === "delivery" ? <Bike aria-hidden className="size-6 shrink-0" /> : <Utensils aria-hidden className="size-6 shrink-0" />}
                  <span className="truncate">{o.kind === "delivery" && o.delivery?.customer ? `Domicilio · ${o.delivery.customer}` : o.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="domicilios-hoy" className="flex flex-col gap-3">
        <h2 id="domicilios-hoy" className="flex items-center justify-center gap-2 text-xl font-semibold">
          Domicilios de hoy
          <span className="rounded-full bg-card px-2.5 py-0.5 font-heading text-sm">{deliveries.length}</span>
        </h2>
        {deliveries.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">Todavía no hay domicilios hoy.</p>
        ) : (
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
            {deliveries.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => setDetailId(d.id)}
                  className="flex w-full items-center gap-3 rounded-2xl border-2 border-white bg-card p-3 text-left shadow-sm transition-transform duration-150 active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-ring"
                >
                  <Bike aria-hidden className="size-5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-heading font-semibold">{d.delivery!.customer}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      #{d.number} · {time.format(new Date(d.createdAt))} · {d.delivery!.address}
                    </span>
                  </span>
                  <span className="font-heading font-semibold tabular-nums">{formatCOP(d.total)}</span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={!!detail} onClose={() => setDetailId(null)} title={detail ? `Domicilio · ${detail.delivery!.customer}` : ""} dismissible>
        {detail && (
          <div className="flex flex-col gap-5">
            <Ticket sale={detail} />
            <ModalActions>
              <Button type="button" className="press-3d" onClick={() => setDetailId(null)}>
                Listo
              </Button>
            </ModalActions>
          </div>
        )}
      </Modal>

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Nuevo pedido" size="md" dismissible>
        <div className="flex flex-col gap-4">
          <p className="text-center text-sm text-muted-foreground">Elige la mesa del cliente.</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {tables.map((t) => {
              const busy = busyTables.has(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={busy || pending}
                  onClick={() => createNew(t)}
                  className="flex h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-border bg-card font-heading text-primary transition-transform duration-150 active:scale-[0.97] disabled:opacity-50"
                >
                  <Utensils aria-hidden className="size-5" />
                  {t.name}
                  {busy && <span className="text-xs text-muted-foreground">Ocupada</span>}
                </button>
              );
            })}
          </div>
          {isAdmin && (
            <details className="rounded-2xl bg-lila-100/70 p-3">
              <summary className="cursor-pointer text-center font-heading text-sm">Administrar mesas</summary>
              <ul className="mt-3 flex flex-col gap-1.5">
                {tables.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 rounded-xl bg-card py-1 pr-1 pl-3">
                    <span className="font-heading text-sm">{t.name}</span>
                    <Button type="button" variant="ghost" className="h-10 rounded-xl text-destructive" disabled={pending} onClick={() => removeTable(t)}>
                      Quitar
                    </Button>
                  </li>
                ))}
              </ul>
              <form
                className="mt-2 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  addTable();
                }}
              >
                <Input aria-label="Nombre de la mesa nueva" placeholder="Ej: Mesa 2" value={tableName} onChange={(e) => setTableName(e.target.value)} maxLength={30} className="h-11 bg-card" />
                <Button type="submit" disabled={!tableName.trim() || pending} className="h-11 rounded-xl">
                  <Plus /> Agregar
                </Button>
              </form>
            </details>
          )}
          {newError && (
            <p role="alert" className="text-center text-sm text-destructive">
              {newError}
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
