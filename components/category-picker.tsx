/** Selector de categoría con el estilo de los filtros: radios nativos (teclado, formulario y validación los da el navegador). */
export function CategoryPicker({
  name,
  categories,
  defaultValue,
  legend = "Categoría",
  onChange,
}: {
  name: string;
  categories: { id: string; name: string; color: string; active?: boolean }[];
  defaultValue?: string;
  legend?: string;
  onChange?: (id: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 font-heading text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {categories.map((c, i) => (
          <label
            key={c.id}
            className="flex h-11 cursor-pointer items-center gap-2 rounded-full border-2 border-border bg-card px-4 font-heading text-sm transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-4 has-focus-visible:ring-ring"
          >
            <input type="radio" name={name} value={c.id} defaultChecked={c.id === defaultValue} required={i === 0} onChange={() => onChange?.(c.id)} className="sr-only" />
            <span aria-hidden className="size-3 shrink-0 rounded-full ring-2 ring-white" style={{ background: c.color }} />
            {c.name}
            {c.active === false && <span className="text-xs opacity-75">(oculta)</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
