import "server-only";
import { Types } from "mongoose";
import { BusinessError, birthdayLine } from "@/lib/cash";
import type { SaveOrderInput } from "@/lib/validations/order";
import { Order } from "@/models/Order";
import { Table } from "@/models/Table";

type Actor = { id: string; name: string };
export type ClientTable = { id: string; name: string };
export type ClientOrder = {
  id: string;
  kind: "table" | "delivery";
  tableId?: string;
  name: string;
  rev: number;
  items: { productId: string; variant?: string; addons: string[]; qty: number; birthday?: boolean }[];
  delivery?: { customer: string; phone: string; address: string; notes: string; fee: number };
  container?: { qty: number; fee: number };
  createdBy: string;
};

const DEFAULT_TABLES = ["Mesa 1", "Barra 1", "Barra 2"];

/** Mesas y barras. La primera vez crea las del local (Mesa 1, Barra 1, Barra 2). */
export async function listTables(): Promise<ClientTable[]> {
  let docs = await Table.find().sort({ order: 1, name: 1 }).lean();
  if (!docs.length) {
    await Table.insertMany(DEFAULT_TABLES.map((name, order) => ({ name, order })), { ordered: false }).catch(() => undefined); // otra pestaña pudo crearlas a la vez
    docs = await Table.find().sort({ order: 1, name: 1 }).lean();
  }
  return docs.map((t) => ({ id: String(t._id), name: t.name }));
}

const findOpen = () => Order.find({ status: "open" }).lean();
type LeanOrder = Awaited<ReturnType<typeof findOpen>>[number];
const toClientOrder = (o: LeanOrder): ClientOrder => ({
    id: String(o._id),
    kind: o.kind,
    tableId: o.tableId ? String(o.tableId) : undefined,
    name: o.name,
    rev: o.rev,
    items: o.items.map((i) => ({ productId: String(i.productId), variant: i.variant ?? undefined, addons: i.addons ?? [], qty: i.qty, birthday: i.birthday ?? undefined })),
    delivery: o.delivery
      ? { customer: o.delivery.customer ?? "", phone: o.delivery.phone ?? "", address: o.delivery.address ?? "", notes: o.delivery.notes ?? "", fee: o.delivery.fee ?? 0 }
      : undefined,
    container: o.container?.qty ? { qty: o.container.qty, fee: o.container.fee ?? 0 } : undefined,
    createdBy: o.createdBy?.name ?? "",
});

export async function listOpenOrders(): Promise<ClientOrder[]> {
  return (await findOpen().sort({ createdAt: 1 })).map(toClientOrder);
}

/** Un pedido con `open` = sigue sin cobrar ni cancelar; null si no existe. */
export async function getOrder(id: string): Promise<(ClientOrder & { open: boolean }) | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  const o = await Order.findById(id).lean();
  return o ? { ...toClientOrder(o), open: o.status === "open" } : null;
}

export async function createOrder(actor: Actor, input: { kind: "table"; tableId: string } | { kind: "delivery" }) {
  let name = "Domicilio";
  if (input.kind === "table") {
    const table = await Table.findById(input.tableId).lean();
    if (!table) throw new BusinessError("Esa mesa ya no existe");
    if (await Order.exists({ tableId: table._id, status: "open" })) throw new BusinessError(`${table.name} ya tiene un pedido abierto`);
    name = table.name;
  }
  try {
    const doc = await Order.create({ ...input, name, delivery: input.kind === "delivery" ? { fee: 0 } : undefined, createdBy: actor, updatedBy: actor });
    return String(doc._id);
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new BusinessError(`${name} ya tiene un pedido abierto`);
    throw err;
  }
}

/** Guarda el pedido solo si nadie lo cambió desde que se abrió (rev). */
export async function saveOrder(actor: Actor, input: SaveOrderInput) {
  birthdayLine(input.items); // una sola promo de cumpleaños
  const r = await Order.updateOne(
    { _id: input.orderId, status: "open", rev: input.rev },
    { $set: { items: input.items, delivery: input.delivery, container: input.container, updatedBy: actor }, $inc: { rev: 1 } },
  );
  if (r.matchedCount !== 1) throw new BusinessError("Este pedido cambió en otra caja o ya se cobró. Vuelve a abrirlo.");
  return input.rev + 1;
}

export async function cancelOrder(actor: Actor, orderId: string) {
  const r = await Order.updateOne({ _id: orderId, status: "open" }, { $set: { status: "cancelled", updatedBy: actor } });
  if (r.matchedCount !== 1) throw new BusinessError("Este pedido ya no está abierto");
}

export async function addTable(name: string) {
  if (await Table.exists({ name })) throw new BusinessError(`Ya existe "${name}"`);
  const last = await Table.findOne().sort({ order: -1 }).lean();
  await Table.create({ name, order: (last?.order ?? 0) + 1 });
}

export async function removeTable(tableId: string) {
  if (await Order.exists({ tableId, status: "open" })) throw new BusinessError("Esa mesa tiene un pedido abierto: cóbralo o cancélalo primero");
  await Table.deleteOne({ _id: tableId });
}
