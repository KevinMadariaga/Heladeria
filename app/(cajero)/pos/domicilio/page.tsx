import type { Metadata } from "next";
import { activeCatalog } from "@/lib/catalog";
import { requireOpenShift } from "@/lib/pos-guard";
import { SaleScreen } from "../sale-screen";

export const metadata: Metadata = { title: "Domicilio" };

export default async function Page() {
  await requireOpenShift();
  const { categories, products } = await activeCatalog();
  return <SaleScreen mode="delivery" categories={categories} products={products} />;
}
