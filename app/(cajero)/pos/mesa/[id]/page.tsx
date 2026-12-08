import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { activeCatalog } from "@/lib/catalog";
import { getOrder } from "@/lib/orders";
import { requireOpenShift } from "@/lib/pos-guard";
import { SaleScreen } from "../../sale-screen";

export const metadata: Metadata = { title: "Pedido" };

export default async function MesaPage({ params }: { params: Promise<{ id: string }> }) {
  await requireOpenShift();
  const { id } = await params;
  const [order, { categories, products }] = await Promise.all([getOrder(id), activeCatalog()]);
  if (!order) redirect("/pos");
  // Cerrado (cobrado o cancelado): la pantalla avisa y vuelve al inicio, salvo que lo acabe de cerrar esta caja (muestra el ticket).
  return <SaleScreen key={order.id} mode="order" categories={categories} products={products} order={order} closed={!order.open} />;
}
