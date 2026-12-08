import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { auth, signOut } from "@/auth";
import { AdminSidebar, type NavGroup } from "@/components/admin-sidebar";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";

// Celular: barra inferior (NavLinks) con todas las secciones.
const links = [
  { href: "/admin", label: "Dashboard", short: "Inicio" },
  { href: "/admin/productos", label: "Productos", short: "Menú" },
  { href: "/admin/inventario", label: "Inventario", short: "Stock" },
  { href: "/admin/reportes", label: "Reportes", short: "Ventas" },
  { href: "/admin/consumos", label: "Consumos", short: "Deudas" },
  { href: "/admin/usuarios", label: "Usuarios", short: "Equipo" },
  { href: "/pos", label: "POS" },
] as const;

// Tablet y computador: menú lateral agrupado (el POS va como botón aparte, arriba).
const groups: NavGroup[] = [
  { title: "Ventas", links: [links[0], links[3]] },
  { title: "Catálogo", links: [links[1], links[2]] },
  { title: "Equipo", links: [links[4], links[5]] },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (session?.user.role !== "admin") redirect("/login");
  return (
    <>
      <div className="md:hidden">
        <AppHeader links={[...links]} userName={session.user.name} />
      </div>
      <div className="flex flex-1">
        <AdminSidebar
          groups={groups}
          userName={session.user.name}
          roleLabel="Administrador"
          logout={
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <Button type="submit" variant="ghost" size="icon" aria-label="Salir" title="Salir" className="size-11 rounded-xl text-muted-foreground">
                <LogOut />
              </Button>
            </form>
          }
        />
        <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-3 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:px-4 md:py-6 lg:px-8">{children}</main>
      </div>
    </>
  );
}
