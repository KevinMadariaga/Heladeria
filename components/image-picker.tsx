"use client";

import { useRef, useState } from "react";
import { ImagePlus, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Reduce la foto a 900px JPEG en el navegador (las de cámara pesan varios MB) y la deja en el mismo input. */
async function shrinkImage(input: HTMLInputElement) {
  const file = input.files?.[0];
  if (!file?.type.startsWith("image/")) return;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob || blob.size >= file.size) return;
  const dt = new DataTransfer();
  dt.items.add(new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }));
  input.files = dt.files;
}

export type ImageState = "kept" | "new" | "removed";

/**
 * Foto centrada: tocarla abre cámara/galería, en computador también se puede arrastrar una imagen.
 * El <input type="file"> sigue en el formulario (name), solo que oculto.
 */
export function ImagePicker({
  id,
  name,
  initialUrl,
  onChange,
  onBusy,
}: {
  id: string;
  name: string;
  initialUrl?: string;
  onChange: (state: ImageState) => void;
  onBusy: (busy: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(initialUrl ?? "");
  const [over, setOver] = useState(false);

  async function take(input: HTMLInputElement) {
    if (!input.files?.[0]) return;
    onBusy(true);
    await shrinkImage(input).finally(() => onBusy(false));
    const f = input.files?.[0];
    if (f) {
      setPreview(URL.createObjectURL(f));
      onChange("new");
    }
  }

  function remove() {
    if (inputRef.current) inputRef.current.value = "";
    setPreview("");
    onChange(initialUrl ? "removed" : "kept");
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <label
        htmlFor={id}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const input = inputRef.current;
          if (!input || !e.dataTransfer.files[0]?.type.startsWith("image/")) return;
          input.files = e.dataTransfer.files;
          void take(input);
        }}
        className={cn(
          "group relative grid size-48 cursor-pointer place-items-center overflow-hidden rounded-3xl border-2 bg-lila-100/60 transition-[border-color,transform] duration-150 active:scale-[0.98] has-focus-visible:ring-4 has-focus-visible:ring-ring sm:size-64",
          preview ? "border-transparent" : "border-dashed border-primary/40",
          over && "border-solid border-primary",
        )}
      >
        <input
          ref={inputRef}
          id={id}
          name={name}
          type="file"
          accept="image/*"
          aria-label="Imagen del producto"
          className="sr-only"
          onChange={(e) => void take(e.currentTarget)}
        />
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:) o la foto actual */}
            <img src={preview} alt="" className="size-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-uva-900/60 py-2 font-heading text-sm text-white">
              <RefreshCw aria-hidden className="size-4" /> Cambiar foto
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-2 px-4 text-center text-uva-900">
            <ImagePlus aria-hidden className="size-10 text-primary" />
            <span className="font-heading font-semibold">Agregar foto</span>
            <span className="text-xs text-muted-foreground">Toca para elegir o arrastra una imagen</span>
          </span>
        )}
      </label>
      {preview && (
        <Button type="button" variant="ghost" className="h-10 rounded-xl text-destructive" onClick={remove}>
          <Trash2 /> Quitar foto
        </Button>
      )}
    </div>
  );
}
