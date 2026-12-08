import { expect, test } from "@playwright/test";

// PNG 1×1: la foto es obligatoria para crear productos.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

test.beforeEach(async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Usuario").fill("admin");
  await page.getByLabel("Contraseña").fill("123456");
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/admin$/);
});

test("admin sube foto de producto y se sirve", async ({ page }) => {
  // Foto grande generada en el navegador (2000×1500) → el form la reduce antes de subir.
  const base64 = await page.evaluate(async () => {
    const c = new OffscreenCanvas(2000, 1500);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#F7B9DA";
    ctx.fillRect(0, 0, 2000, 1500);
    ctx.fillStyle = "#5B1A7E";
    ctx.beginPath();
    ctx.arc(1000, 750, 500, 0, Math.PI * 2);
    ctx.fill();
    const blob = await c.convertToBlob({ type: "image/png" });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    bytes.forEach((b) => (s += String.fromCharCode(b)));
    return btoa(s);
  });

  await page.goto("/admin/productos");
  const name = "Producto foto E2E";
  const card = page.getByRole("button", { name: new RegExp(name) });
  let form;
  const editing = (await card.count()) > 0;
  if (editing) {
    await card.click();
    form = page.getByRole("dialog", { name, exact: true });
    // Sin cambios, Guardar queda deshabilitado
    await expect(form.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
  } else {
    await page.getByRole("button", { name: "Agregar producto" }).click();
    form = page.getByRole("region", { name: "Nuevo producto" });
    await form.getByLabel("Nombre").fill(name);
    await form.getByLabel("Precio de venta").fill("3000");
    // Sin foto no se puede crear
    await expect(form.getByRole("button", { name: "Crear producto" })).toBeDisabled();
    await expect(form.getByText("Agrega una foto para poder guardar")).toBeVisible();
  }
  await form.getByLabel(/Imagen/).setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") });
  const save = form.getByRole("button", { name: /Crear producto|Guardar cambios/ });
  await expect(save).toBeEnabled();
  await save.click();
  if (editing) {
    // Al guardar, la modal se cierra
    await expect(page.getByRole("dialog", { name, exact: true })).toBeHidden();
  } else {
    await expect(form.getByText("Guardado ✓")).toBeVisible();
  }

  // La tarjeta del catálogo abre la ficha con la foto grande
  await page.getByRole("button", { name: new RegExp(name) }).click();
  const img = page.getByRole("dialog", { name, exact: true }).locator("img").first();
  await expect(img).toBeVisible();
  const imageId = async () => decodeURIComponent((await img.getAttribute("src"))!).match(/\/api\/images\/([a-f0-9]{24})/)?.[1];
  // La ficha debe terminar mostrando la foto nueva (la anterior se borra al reemplazarla).
  await expect.poll(async () => (await page.request.get(`/api/images/${await imageId()}`)).status(), { timeout: 10_000 }).toBe(200);
  const res = await page.request.get(`/api/images/${await imageId()}`);
  expect(res.headers()["content-type"]).toBe("image/jpeg"); // reducida a JPEG en el navegador
  expect((await res.body()).length).toBeLessThan(300_000);
});

test("dashboard muestra KPIs y gráficas", async ({ page }) => {
  await expect(page.getByText("Hoy", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ventas" })).toBeVisible();
  await expect(page.locator(".recharts-bar-rectangle").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Más vendidos de la semana" })).toBeVisible();
  for (const tab of ["Semana", "Mes", "Año"]) {
    await page.getByRole("link", { name: tab, exact: true }).click();
    await expect(page.getByRole("link", { name: tab, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.locator(".recharts-bar-rectangle").first()).toBeVisible();
  }
});

test("admin elimina un producto con confirmación", async ({ page }) => {
  const name = `Eliminar E2E ${Date.now()}`;
  await page.goto("/admin/productos");
  await page.getByRole("button", { name: "Agregar producto" }).click();
  const form = page.getByRole("region", { name: "Nuevo producto" });
  await form.getByLabel("Nombre").fill(name);
  await form.getByLabel("Precio de venta").fill("1000");
  await form.getByLabel(/Imagen/).setInputFiles({ name: "p.png", mimeType: "image/png", buffer: PNG });
  await form.getByRole("button", { name: "Crear producto" }).click();
  await expect(form.getByText("Guardado ✓")).toBeVisible();

  await page.getByRole("button", { name: new RegExp(name) }).click();
  const dialog = page.getByRole("dialog", { name, exact: true });
  await dialog.getByRole("button", { name: "Eliminar" }).click();
  await dialog.getByRole("button", { name: "Eliminar definitivamente" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: new RegExp(name) })).toHaveCount(0);
});
