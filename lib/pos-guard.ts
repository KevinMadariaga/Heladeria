import "server-only";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth-guard";
import { CashShift } from "@/models/CashShift";

/** Pantallas de venta: cajero o admin con caja abierta; si no, al inicio de Vender (allí se abre caja). */
export async function requireOpenShift() {
  const user = await requireRole("admin", "cashier");
  if (!(await CashShift.exists({ cashierId: user.id, status: "open" }))) redirect("/pos");
  return user;
}
