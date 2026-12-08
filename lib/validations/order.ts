import { z } from "zod";
import { cartItem, objectId } from "@/lib/validations/sale";

const money = z.coerce.number().int().min(0).max(100_000_000);
const text = (max: number) => z.string().trim().max(max).optional();

/** Abrir pedido: en una mesa/barra o como domicilio. */
export const createOrderSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("table"), tableId: objectId }),
  z.object({ kind: z.literal("delivery") }),
]);

/** Guardar lo que lleva el pedido. Los datos del domicilio se exigen completos solo al cobrar. */
export const saveOrderSchema = z.object({
  orderId: objectId,
  rev: z.number().int().min(0),
  items: z.array(cartItem).max(50),
  delivery: z.object({ customer: text(80), phone: text(30), address: text(200), notes: text(200), fee: money }).optional(),
  container: z.object({ qty: z.number().int().min(1).max(99), fee: money }).optional(),
});
export type SaveOrderInput = z.infer<typeof saveOrderSchema>;

export const tableNameSchema = z.string().trim().min(1, "Escribe el nombre").max(30);
