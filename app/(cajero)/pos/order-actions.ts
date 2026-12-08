"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth-guard";
import { BusinessError } from "@/lib/cash";
import { addTable, cancelOrder, createOrder, removeTable, saveOrder } from "@/lib/orders";
import { createOrderSchema, saveOrderSchema, tableNameSchema } from "@/lib/validations/order";
import { objectId } from "@/lib/validations/sale";

type Result<T = object> = ({ error?: undefined } & T) | { error: string };

/** Ejecuta, traduce errores de negocio y refresca el POS (todos los cajeros ven los pedidos). */
async function run<T extends object>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    const res = await fn();
    revalidatePath("/pos", "layout");
    return res;
  } catch (err) {
    if (err instanceof BusinessError) return { error: err.message };
    throw err;
  }
}

export async function createOrderAction(raw: unknown) {
  const user = await requireRole("admin", "cashier");
  const parsed = createOrderSchema.safeParse(raw);
  if (!parsed.success) return { error: z.prettifyError(parsed.error) };
  return run(async () => ({ orderId: await createOrder(user, parsed.data) }));
}

export async function saveOrderAction(raw: unknown) {
  const user = await requireRole("admin", "cashier");
  const parsed = saveOrderSchema.safeParse(raw);
  if (!parsed.success) return { error: z.prettifyError(parsed.error) };
  return run(async () => ({ rev: await saveOrder(user, parsed.data) }));
}

export async function cancelOrderAction(orderId: string) {
  const user = await requireRole("admin", "cashier");
  const parsed = objectId.safeParse(orderId);
  if (!parsed.success) return { error: "Id inválido" };
  return run(async () => (await cancelOrder(user, parsed.data), {}));
}

/** Solo el admin agrega o quita mesas/barras. */
export async function addTableAction(name: string) {
  await requireRole("admin");
  const parsed = tableNameSchema.safeParse(name);
  if (!parsed.success) return { error: z.prettifyError(parsed.error) };
  return run(async () => (await addTable(parsed.data), {}));
}

export async function removeTableAction(tableId: string) {
  await requireRole("admin");
  const parsed = objectId.safeParse(tableId);
  if (!parsed.success) return { error: "Id inválido" };
  return run(async () => (await removeTable(parsed.data), {}));
}
