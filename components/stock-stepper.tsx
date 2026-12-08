"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const MAX = 100_000;

/** Unidades con flechas ↑↓ en una sola línea. `current` es el stock guardado: al lado se lee la diferencia (entrada o merma). */
export function StockStepper({
  id,
  label,
  current,
  value,
  onChange,
}: {
  id: string;
  label: string;
  current: number;
  value: number;
  onChange: (n: number) => void;
}) {
  const delta = value - current;
  const set = (n: number) => onChange(Math.max(0, Math.min(MAX, Math.trunc(n) || 0)));
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-2xl border border-border px-3 py-2">
      <Label htmlFor={id} className="text-muted-foreground">
        {label}
      </Label>
      <div className="flex items-center gap-1.5">
        <Button type="button" variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Bajar una unidad" disabled={value <= 0} onClick={() => set(value - 1)}>
          <ChevronDown className="size-5" />
        </Button>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          max={MAX}
          value={value}
          onChange={(e) => set(Number(e.target.value))}
          className="h-11 w-20 text-center font-heading text-xl tabular-nums"
        />
        <Button type="button" variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Subir una unidad" onClick={() => set(value + 1)}>
          <ChevronUp className="size-5" />
        </Button>
      </div>
      <span aria-live="polite" className={cn("min-w-28 text-center font-heading text-sm tabular-nums", delta > 0 ? "text-emerald-700" : delta < 0 ? "text-destructive" : "text-muted-foreground")}>
        {delta > 0 ? `Entrada de ${delta} u.` : delta < 0 ? `Merma de ${-delta} u.` : "Sin cambios"}
      </span>
    </div>
  );
}
