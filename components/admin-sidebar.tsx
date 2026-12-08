"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Shield, ShoppingCart } from "lucide-react";
import { Logo } from "@/components/logo";
import { ICONS, activeHref } from "@/components/nav-links";
import { cn } from "@/lib/utils";

export type NavGroup = { title: string; links: { href: string; label: string }[] };

/**
 * Menú lateral del admin (desde md). md–lg: riel angosto solo con íconos; lg+: menú completo con grupos.
 * En celular no se muestra: ahí manda la barra inferior de NavLinks.
 */
export function AdminSidebar({ groups, userName, roleLabel, logout }: { groups: NavGroup[]; userName: string; roleLabel: string; logout: React.ReactNode }) {
  const active = activeHref(
    groups.flatMap((g) => g.links),
    usePathname(),
  );
  return (
    <aside className="sticky top-0 hidden h-dvh w-20 shrink-0 flex-col gap-1 overflow-y-auto border-r border-border bg-card px-2 py-4 md:flex lg:w-64 lg:px-3.5 print:hidden">
      <div className="flex flex-col items-center gap-1 px-1 pb-2 lg:items-start lg:px-2.5">
        <span className="hidden text-xs font-semibold tracking-wide text-muted-foreground uppercase lg:block">Panel administrador</span>
        <Logo compact className="w-full max-w-16 lg:h-12 lg:w-auto lg:max-w-none" />
      </div>

      <Link
        href="/pos"
        aria-label="Abrir POS"
        title="Abrir POS"
        className="press-3d my-1.5 flex h-12 items-center justify-center gap-2.5 rounded-2xl bg-primary font-heading text-primary-foreground focus-visible:ring-4 focus-visible:ring-ring"
      >
        <ShoppingCart aria-hidden className="size-5" />
        <span className="hidden lg:inline">Abrir POS</span>
      </Link>

      <nav aria-label="Secciones" className="flex flex-col gap-0.5">
        {groups.map((g) => (
          <div key={g.title} className="flex flex-col gap-0.5">
            <div className="px-3 pt-3.5 pb-1 text-center text-[11px] font-semibold tracking-wider text-muted-foreground uppercase lg:text-left lg:text-xs">
              <span className="hidden lg:inline">{g.title}</span>
              <span aria-hidden className="mx-auto block h-px w-8 bg-border lg:hidden" />
            </div>
            {g.links.map((l) => {
              const on = l.href === active;
              const Icon = ICONS[l.href] ?? Shield;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  title={l.label}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "relative flex h-12 items-center justify-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors duration-150 focus-visible:ring-4 focus-visible:ring-ring lg:justify-start",
                    on ? "text-primary" : "text-foreground hover:bg-lila-100/60",
                  )}
                >
                  {on && (
                    <motion.span
                      layoutId="sidebar-active"
                      aria-hidden
                      className="absolute inset-0 rounded-xl bg-lila-100 ring-2 ring-lila-400 ring-inset"
                      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                    />
                  )}
                  <Icon aria-hidden className="relative size-5 shrink-0" />
                  <span className="relative hidden truncate lg:inline">{l.label}</span>
                  <span className="sr-only lg:hidden">{l.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="mt-auto flex flex-col items-center gap-2 border-t border-border pt-3 lg:flex-row lg:gap-2.5 lg:px-1.5">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-fresa-300 font-heading text-uva-900">
          {userName.charAt(0).toUpperCase()}
        </span>
        <div className="hidden min-w-0 flex-1 lg:block">
          <div className="truncate text-sm font-medium">{userName}</div>
          <div className="text-xs text-muted-foreground">{roleLabel}</div>
        </div>
        {logout}
      </div>
    </aside>
  );
}
