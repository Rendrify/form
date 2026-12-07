"use client";

// The picture beside a routine step. Tapping it lets you use your own photo.
// A step with a product shares that product's photo, so it changes everywhere
// the product is shown. A step without one keeps a photo of its own.

import { useState } from "react";
import { put } from "@/lib/db";
import { resizeImage } from "@/lib/files";
import { withStepImage } from "@/lib/logic";
import type { Product, Routine, RoutineStep } from "@/lib/types";
import { ProductThumb } from "./Art";
import { Icon } from "./Icon";
import { Button, Sheet, buttonClass, toast } from "./ui";

function StepImage({ step, product, number, size }: { step: RoutineStep; product?: Product; number: number; size: number }) {
  if (product) return <ProductThumb product={product} size={size} />;
  return step.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={step.image} alt="" className="shrink-0 rounded-lg object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="num flex shrink-0 items-center justify-center rounded-lg bg-raised text-muted" style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}>
      {number}
    </span>
  );
}

export function StepPhoto({ routine, step, product, number }: { routine: Routine; step: RoutineStep; product?: Product; number: number }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const image = product ? product.image : step.image;
  const name = product ? product.name : step.title;

  const save = async (next: string | undefined) => {
    if (product) await put<Product>("products", { ...product, image: next });
    else await put<Routine>("routines", withStepImage(routine, step.id, next));
  };

  const pick = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    // Cleared so that choosing the same file again still fires a change.
    input.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const { data } = await resizeImage(file, 640, 0.82);
      await save(data);
      setOpen(false);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Change picture for ${name}`} className="shrink-0 rounded-lg active:opacity-70">
        <StepImage step={step} product={product} number={number} size={44} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={name}>
        <div className="mb-5 flex justify-center">
          <StepImage step={step} product={product} number={number} size={200} />
        </div>
        <label role="button" className={buttonClass("primary", "md", true)}>
          <Icon name="camera" size={18} />
          {busy ? "Processing" : image ? "Change photo" : "Add your photo"}
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => pick(e.target)} />
        </label>
        {image && (
          <Button variant="ghost" block className="mt-2" onClick={() => save(undefined)}>
            Remove photo
          </Button>
        )}
      </Sheet>
    </>
  );
}
