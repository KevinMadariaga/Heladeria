import type { Metadata } from "next";
import { activeCatalog } from "@/lib/catalog";
import { requireOpenShift } from "@/lib/pos-guard";
import { SaleScreen } from "../sale-screen";

export const metadata: Metadata = { title: "Venta rápida" };

export default async function Page() {
  await requireOpenShift();
  const { categories, products } = await activeCatalog();
  return <SaleScreen mode="quick" categories={categories} products={products} />;
}
