import type { Metadata } from "next";
import { requireRole } from "@/lib/auth-guard";
import { listOpenOrders, listTables } from "@/lib/orders";
import { todayDeliveries } from "@/lib/sales";
import { CashShift } from "@/models/CashShift";
import { OpenShiftForm } from "./open-shift-form";
import { PosHome } from "./pos-home";

export const metadata: Metadata = { title: "Vender" };

export default async function PosPage({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const user = await requireRole("admin", "cashier");
  if (!(await CashShift.exists({ cashierId: user.id, status: "open" }))) return <OpenShiftForm />;
  const [orders, tables, deliveries, { aviso }] = await Promise.all([listOpenOrders(), listTables(), todayDeliveries(), searchParams]);
  return <PosHome orders={orders} tables={tables} deliveries={deliveries} notice={aviso?.slice(0, 200) ?? ""} isAdmin={user.role === "admin"} />;
}
