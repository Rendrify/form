"use client";

import { useMemo, useState } from "react";
import { Art, ProductThumb, productArt } from "@/components/Art";
import { Icon } from "@/components/Icon";
import { AddButton, Bar, Button, Chips, EmptyState, Field, Loading, PageHeader, Section, Select, Sheet, TextArea, TextInput, buttonClass, confirmAction, inputClass, toast } from "@/components/ui";
import { put, remove, uid } from "@/lib/db";
import { CATEGORY_LABEL, FREQUENCY_LABEL } from "@/lib/labels";
import { resizeImage } from "@/lib/files";
import { useCollection } from "@/lib/hooks";
import { FREQUENCIES, PRODUCT_CATEGORIES, type Frequency, type Product, type ProductCategory } from "@/lib/types";

const blank = (): Product => ({
  id: uid(),
  name: "",
  brand: "",
  category: "Hair styling",
  instructions: "",
  amountPerUse: "",
  frequency: "As needed",
  stock: 100,
  units: 1,
  notes: "",
  createdAt: Date.now(),
});

export default function ProductsPage() {
  const products = useCollection<Product>("products");
  const [filter, setFilter] = useState<string>("All");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<{ product: Product; isNew: boolean } | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (products ?? [])
      .filter((p) => filter === "All" || p.category === filter)
      .filter((p) => !q || `${p.brand} ${p.name}`.toLowerCase().includes(q))
      .sort((a, b) => a.createdAt - b.createdAt);
  }, [products, filter, query]);

  if (!products) {
    return (
      <>
        <PageHeader title="Produkter" />
        <Loading />
      </>
    );
  }

  const used = PRODUCT_CATEGORIES.filter((c) => products.some((p) => p.category === c));
  const groups = PRODUCT_CATEGORIES.map((c) => ({ category: c, items: visible.filter((p) => p.category === c) })).filter((g) => g.items.length);

  return (
    <>
      <PageHeader
        title="Produkter"
        eyebrow={`${products.length} ${products.length === 1 ? "produkt" : "produkter"}`}
        action={<AddButton label="Lägg till" onClick={() => setEditing({ product: blank(), isNew: true })} />}
      />

      {products.length === 0 ? (
        <EmptyState
          art="jar"
          title="Inga produkter än"
          action={<AddButton label="Lägg till produkt" onClick={() => setEditing({ product: blank(), isNew: true })} />}
        />
      ) : (
        <>
          <div className="relative mb-3">
            <Icon name="search" size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <TextInput type="search" aria-label="Sök produkter" placeholder="Sök" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
          </div>
          <div className="mb-6">
            <Chips value={filter} onChange={setFilter} options={["All", ...used]} label={(c) => (c === "All" ? "Alla" : CATEGORY_LABEL[c as ProductCategory])} />
          </div>

          {groups.length === 0 && <EmptyState title="Inga träffar" />}

          {groups.map((g) => (
            <Section key={g.category} title={CATEGORY_LABEL[g.category]}>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {g.items.map((p) => {
                  const low = p.stock <= 20;
                  return (
                    <button key={p.id} type="button" onClick={() => setEditing({ product: p, isNew: false })} className="overflow-hidden rounded-xl border border-line bg-surface text-left active:bg-raised">
                      <div className="relative flex aspect-[4/3] items-center justify-center bg-raised text-fg/80">
                        {p.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.image} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Art name={productArt(p)} size={64} />
                        )}
                        {p.units > 1 && <span className="num absolute right-2 top-2 rounded-full bg-bg/80 px-2 py-0.5 text-[11px] text-fg">×{p.units}</span>}
                      </div>
                      <div className="px-3 pt-2.5 pb-3">
                        <div className="truncate font-medium">{p.name}</div>
                        <div className="truncate text-[13px] text-muted">{p.brand || FREQUENCY_LABEL[p.frequency]}</div>
                        <div className="mt-2.5 flex items-center gap-2">
                          <Bar value={p.stock / 100} tone={low ? "danger" : "accent"} className="flex-1" />
                          <span className={`num text-[11px] ${low ? "text-danger" : "text-faint"}`}>{low ? "Lite kvar" : `${p.stock} %`}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Section>
          ))}
        </>
      )}

      {editing && <ProductSheet key={editing.product.id} initial={editing.product} isNew={editing.isNew} onClose={() => setEditing(null)} />}
    </>
  );
}

function ProductSheet({ initial, isNew, onClose }: { initial: Product; isNew: boolean; onClose: () => void }) {
  const [p, setP] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Product>) => setP((cur) => ({ ...cur, ...patch }));

  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const { data } = await resizeImage(file, 640, 0.82);
      set({ image: data });
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!p.name.trim()) return toast("Ge produkten ett namn");
    await put<Product>("products", { ...p, name: p.name.trim(), brand: p.brand.trim() });
    toast(isNew ? "Produkten är tillagd" : "Sparat");
    onClose();
  };

  const del = async () => {
    if (await confirmAction({ title: `Ta bort ${p.name}?`, body: "Produkten tas bort från din lista. Rutinsteg som använde den behåller sin text.", confirmLabel: "Ta bort", danger: true })) {
      await remove("products", p.id);
      onClose();
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? "Ny produkt" : "Redigera produkt"}
      footer={
        <>
          {!isNew && (
            <Button variant="danger" onClick={del}>
              Ta bort
            </Button>
          )}
          <Button variant="primary" block onClick={save}>
            Spara
          </Button>
        </>
      }
    >
      <div className="mb-5 flex items-center gap-4">
        <ProductThumb product={p} size={80} />
        <div className="flex flex-wrap gap-2">
          <label role="button" className={buttonClass("secondary", "sm")}>
            <Icon name="image" size={15} />
            {busy ? "Bearbetar" : p.image ? "Byt foto" : "Lägg till foto"}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickImage(e.target.files?.[0])} />
          </label>
          {p.image && (
            <Button variant="ghost" size="sm" onClick={() => set({ image: undefined })}>
              Ta bort
            </Button>
          )}
        </div>
      </div>

      <Field label="Namn">
        <TextInput value={p.name} onChange={(e) => set({ name: e.target.value })} placeholder="Produktens namn" />
      </Field>
      <Field label="Märke">
        <TextInput value={p.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Valfritt" />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Kategori">
          <Select value={p.category} onChange={(e) => set({ category: e.target.value as ProductCategory })}>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Hur ofta">
          <Select value={p.frequency} onChange={(e) => set({ frequency: e.target.value as Frequency })}>
            {FREQUENCIES.map((f) => (
              <option key={f} value={f}>
                {FREQUENCY_LABEL[f]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Mängd per gång">
        <TextInput value={p.amountPerUse} onChange={(e) => set({ amountPerUse: e.target.value })} placeholder="t.ex. en ärtstor klick" />
      </Field>
      <Field label="Började använda" hint="Valfritt. Analysen jämför hudanteckningar före och efter datumet.">
        <input type="date" value={p.startedOn ?? ""} onChange={(e) => set({ startedOn: e.target.value || undefined })} className={`${inputClass} num`} />
      </Field>
      <Field label="Så använder du den">
        <TextArea rows={4} value={p.instructions} onChange={(e) => set({ instructions: e.target.value })} placeholder="Hur du använder den" />
      </Field>
      <div className="grid grid-cols-[1fr_6rem] items-start gap-4">
        <Field label={`Kvar: ${p.stock} %`}>
          <input type="range" min={0} max={100} step={5} value={p.stock} onChange={(e) => set({ stock: Number(e.target.value) })} className="mt-2 w-full" aria-label="Mängd kvar" />
        </Field>
        <Field label="Antal">
          <TextInput type="number" inputMode="numeric" min={0} max={99} value={p.units} onChange={(e) => set({ units: Math.max(0, Math.min(99, Number(e.target.value) || 0)) })} className="num" />
        </Field>
      </div>
      <Field label="Anteckningar">
        <TextArea value={p.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Valfritt" />
      </Field>
    </Sheet>
  );
}
