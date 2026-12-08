import type { Metadata } from "next";
import { InventoryCard, InventoryGroup } from "@/components/inventory-card";
import { requireRole } from "@/lib/auth-guard";
import { activeCatalog } from "@/lib/catalog";

export const metadata: Metadata = { title: "Inventario" };

export default async function InventarioPage() {
  await requireRole("admin", "cashier");
  const { categories, products } = await activeCatalog();
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <h1 className="text-center text-3xl font-semibold">Inventario</h1>
      {categories.map((c) => {
        const items = products.filter((p) => p.categoryId === c.id);
        if (!items.length) return null;
        return (
          <InventoryGroup key={c.id} id={c.id} name={c.name} products={items}>
            {items.map((p) => (
              <InventoryCard key={p.id} product={p} color={c.color} />
            ))}
          </InventoryGroup>
        );
      })}
    </div>
  );
}
