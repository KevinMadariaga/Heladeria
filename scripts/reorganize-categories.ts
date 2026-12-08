/**
 * Reubica productos mal clasificados y ordena las categorías del POS (decisión del 2026-12-08).
 * Uso: npx tsx --env-file=.env.local scripts/reorganize-categories.ts --db=kathy_pos_pruebas [--apply]
 * Sin --apply solo muestra lo que cambiaría. La base se elige a mano con --db (nunca `heladeria`).
 */
import mongoose from "mongoose";

const MOVES: { from: string; to: string; names: string[] }[] = [
  { from: "cafe", to: "helados", names: ["Cono Sencillo", "cono triple"] },
  { from: "helados", to: "bebidas", names: ["Michelada", "Soda Bretaña 300ml", "coronita 210ml", "kola hipinto 400ml", "kola y pola 269ml", "Saviloe", "Speed Lata"] },
  { from: "helados", to: "cafe", names: ["Tinto"] },
  { from: "helados", to: "postres", names: ["obleas con salsa y queso", "obleas con salsas"] },
  {
    from: "helados",
    to: "paleteria",
    names: ["Paleta Aloha Limon", "Paleta Dracula", "Paleta Explosión", "Paleta Polet Cereza Amarena", "Paleta Polet Explo Caramelo", "Paleta Tajin Aloha", "Paleta. Aloha Mix frutos rojos"],
  },
];
const ORDER = ["helados", "paleteria", "malteadas", "postres", "cafe", "bebidas"];

const dbName = process.argv.find((a) => a.startsWith("--db="))?.slice(5);
const apply = process.argv.includes("--apply");
if (!dbName || !/^kathy_pos(_pruebas)?$/.test(dbName)) throw new Error("Indica --db=kathy_pos_pruebas o --db=kathy_pos");

async function main() {
  await mongoose.connect(process.env.MONGODB_URI!, { dbName });
  const db = mongoose.connection.db!;
  console.log(`Base: ${db.databaseName} · ${apply ? "APLICANDO" : "solo vista previa (usa --apply para escribir)"}\n`);
  
  const cats = await db.collection("categories").find({ slug: { $in: ORDER } }).toArray();
  const bySlug = new Map(cats.map((c) => [c.slug as string, c]));
  const missingCats = ORDER.filter((s) => !bySlug.has(s));
  if (missingCats.length) throw new Error(`Faltan categorías: ${missingCats.join(", ")}`);
  
  let moved = 0;
  for (const m of MOVES) {
    const from = bySlug.get(m.from)!;
    const to = bySlug.get(m.to)!;
    for (const name of m.names) {
      const p = await db.collection("products").findOne({ name, categoryId: from._id });
      if (!p) {
        console.log(`  ⚠ No está en ${from.name}: ${name} (se omite)`);
        continue;
      }
      console.log(`  ${name}: ${from.name} → ${to.name}`);
      if (apply) await db.collection("products").updateOne({ _id: p._id }, { $set: { categoryId: to._id, updatedAt: new Date() } });
      moved++;
    }
  }
  console.log(`\nOrden de categorías:`);
  for (const [i, slug] of ORDER.entries()) {
    const c = bySlug.get(slug)!;
    console.log(`  ${i + 1}. ${c.name}${c.order === i + 1 ? "" : ` (antes ${c.order})`}`);
    if (apply) await db.collection("categories").updateOne({ _id: c._id }, { $set: { order: i + 1 } });
  }
  console.log(`\n${apply ? "Listo" : "Se moverían"}: ${moved} productos.`);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
