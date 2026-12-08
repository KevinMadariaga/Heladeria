"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "w-[min(26rem,calc(100vw-2rem))]",
  md: "w-[min(32rem,calc(100vw-2rem))]",
  lg: "w-[min(56rem,calc(100vw-2rem))]",
  xl: "w-[min(72rem,calc(100vw-2rem))] max-h-[92dvh]",
} as const;

/**
 * <dialog> nativo centrado en ambos ejes: foco atrapado, Esc y retorno de foco los maneja el navegador.
 * `dismissible`: tocar el fondo cierra. Úsalo solo en modales sin formulario (no se pierde lo escrito).
 * Para fijar los botones abajo, envuélvelos en <ModalActions>.
 */
export function Modal({
  open,
  onClose,
  title,
  size = "md",
  dismissible = false,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  size?: keyof typeof SIZES;
  dismissible?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // El toque debe empezar y terminar en el fondo: arrastrar desde un campo hacia afuera no cierra.
  const downOnBackdrop = useRef(false);
  // Sin dependencias: si el navegador la cerró por su cuenta (Esc repetido) pero `open` sigue en true, vuelve a mostrarla.
  useEffect(() => {
    const d = ref.current;
    if (open && !d?.open) d?.showModal();
    if (!open && d?.open) d.close();
  });

  return (
    <dialog
      ref={ref}
      onClose={() => open && onClose()}
      // Esc no cierra directo: pasa por onClose para que el padre decida (p. ej. confirmar descartar cambios).
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-label={title}
      onPointerDown={(e) => (downOnBackdrop.current = e.target === e.currentTarget)}
      onClick={(e) => {
        if (dismissible && downOnBackdrop.current && e.target === e.currentTarget) onClose();
      }}
      className={cn("modal sticker m-auto max-h-[min(90dvh,60rem)] flex-col overflow-hidden bg-card p-0 text-card-foreground open:flex", SIZES[size], className)}
    >
      {/* Columnas laterales iguales: el título queda en el centro exacto aunque la X ocupe un lado. */}
      <div className="grid shrink-0 grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 border-b border-border px-3 py-3">
        <span aria-hidden />
        <h2 className="line-clamp-2 text-center text-xl leading-tight font-semibold text-balance">{title}</h2>
        <Button variant="ghost" size="icon" className="size-10" aria-label="Cerrar" onClick={onClose}>
          <X />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
    </dialog>
  );
}

/** Botones de la modal: quedan fijos abajo, centrados y del mismo ancho. */
export function ModalActions({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("sticky -bottom-5 -mx-5 -mb-5 mt-1 flex items-center justify-center gap-2 border-t border-border bg-card px-5 py-4 [&>button]:h-12 [&>button]:flex-1 [&>button]:rounded-2xl [&>button]:text-base", className)}>
      {children}
    </div>
  );
}
