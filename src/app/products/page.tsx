"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { AddButton, Bar, Button, Chips, EmptyState, Field, Group, Loading, PageHeader, Section, Select, Sheet, TextArea, TextInput, buttonClass, confirmAction, inputClass, toast } from "@/components/ui";
import { put, remove, uid } from "@/lib/db";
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
        <PageHeader title="Products" />
        <Loading />
      </>
    );
  }

  const used = PRODUCT_CATEGORIES.filter((c) => products.some((p) => p.category === c));
  const groups = PRODUCT_CATEGORIES.map((c) => ({ category: c, items: visible.filter((p) => p.category === c) })).filter((g) => g.items.length);

  return (
    <>
      <PageHeader
        title="Products"
        eyebrow={`${products.length} ${products.length === 1 ? "item" : "items"}`}
        action={<AddButton label="Add" onClick={() => setEditing({ product: blank(), isNew: true })} />}
      />

      {products.length === 0 ? (
        <EmptyState
          title="No products yet"
          body="Add what you own to track quantities and link products to routine steps."
          action={<AddButton label="Add product" onClick={() => setEditing({ product: blank(), isNew: true })} />}
        />
      ) : (
        <>
          <div className="relative mb-3">
            <Icon name="search" size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <TextInput type="search" aria-label="Search products" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
          </div>
          <div className="mb-6">
            <Chips value={filter} onChange={setFilter} options={["All", ...used]} />
          </div>

          {groups.length === 0 && <EmptyState title="Nothing matches" body="Try a different search or category." />}

          {groups.map((g) => (
            <Section key={g.category} title={g.category}>
              <Group>
                {g.items.map((p) => (
                  <button key={p.id} type="button" onClick={() => setEditing({ product: p, isNew: false })} className="flex w-full items-center gap-3 px-3.5 py-3 text-left active:bg-raised">
                    <Thumb src={p.image} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{p.name}</div>
                      <div className="truncate text-[13px] text-muted">{[p.brand, p.amountPerUse, p.frequency].filter(Boolean).join(" · ")}</div>
                      <div className="mt-2 flex items-center gap-2">
                        <Bar value={p.stock / 100} tone={p.stock <= 20 ? "danger" : "muted"} className="w-20" />
                        <span className={`num text-[11px] ${p.stock <= 20 ? "text-danger" : "text-faint"}`}>
                          {p.stock}%{p.stock <= 20 ? " low" : ""}
                          {p.units > 1 ? ` · ${p.units} owned` : ""}
                        </span>
                      </div>
                    </div>
                    <Icon name="chevronRight" size={16} className="text-faint" />
                  </button>
                ))}
              </Group>
            </Section>
          ))}
          {!products.some((p) => p.category === "Skincare") && (
            <p className="text-[13px] text-muted">No skincare products are listed. Add your own and they become available in Skin Tracker and routine steps.</p>
          )}
        </>
      )}

      {editing && <ProductSheet key={editing.product.id} initial={editing.product} isNew={editing.isNew} onClose={() => setEditing(null)} />}
    </>
  );
}

function Thumb({ src, size = "h-12 w-12" }: { src?: string; size?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className={`${size} shrink-0 rounded-md border border-line object-cover`} />
  ) : (
    <div className={`${size} flex shrink-0 items-center justify-center rounded-md border border-line bg-raised text-faint`}>
      <Icon name="products" size={20} />
    </div>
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
    if (!p.name.trim()) return toast("Give the product a name");
    await put<Product>("products", { ...p, name: p.name.trim(), brand: p.brand.trim() });
    toast(isNew ? "Product added" : "Saved");
    onClose();
  };

  const del = async () => {
    if (await confirmAction({ title: `Delete ${p.name}?`, body: "It is removed from your inventory. Routine steps that used it keep their text.", confirmLabel: "Delete", danger: true })) {
      await remove("products", p.id);
      onClose();
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? "New product" : "Edit product"}
      footer={
        <>
          {!isNew && (
            <Button variant="danger" onClick={del}>
              Delete
            </Button>
          )}
          <Button variant="primary" block onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <div className="mb-5 flex items-center gap-4">
        <Thumb src={p.image} size="h-20 w-20" />
        <div className="flex flex-wrap gap-2">
          <label role="button" className={buttonClass("secondary", "sm")}>
            <Icon name="image" size={15} />
            {busy ? "Processing" : p.image ? "Replace photo" : "Add photo"}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickImage(e.target.files?.[0])} />
          </label>
          {p.image && (
            <Button variant="ghost" size="sm" onClick={() => set({ image: undefined })}>
              Remove
            </Button>
          )}
        </div>
      </div>

      <Field label="Name">
        <TextInput value={p.name} onChange={(e) => set({ name: e.target.value })} placeholder="Product name" />
      </Field>
      <Field label="Brand">
        <TextInput value={p.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Optional" />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Category">
          <Select value={p.category} onChange={(e) => set({ category: e.target.value as ProductCategory })}>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Usage frequency">
          <Select value={p.frequency} onChange={(e) => set({ frequency: e.target.value as Frequency })}>
            {FREQUENCIES.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Amount per use">
        <TextInput value={p.amountPerUse} onChange={(e) => set({ amountPerUse: e.target.value })} placeholder="e.g. Pea-sized amount" />
      </Field>
      <Field label="Started using" hint="Optional. Intelligence compares skin entries before and after this date.">
        <input type="date" value={p.startedOn ?? ""} onChange={(e) => set({ startedOn: e.target.value || undefined })} className={`${inputClass} num`} />
      </Field>
      <Field label="Instructions">
        <TextArea rows={4} value={p.instructions} onChange={(e) => set({ instructions: e.target.value })} placeholder="How you use it" />
      </Field>
      <div className="grid grid-cols-[1fr_6rem] items-start gap-4">
        <Field label={`Remaining: ${p.stock}%`}>
          <input type="range" min={0} max={100} step={5} value={p.stock} onChange={(e) => set({ stock: Number(e.target.value) })} className="mt-2 w-full" aria-label="Remaining quantity" />
        </Field>
        <Field label="Owned">
          <TextInput type="number" inputMode="numeric" min={0} max={99} value={p.units} onChange={(e) => set({ units: Math.max(0, Math.min(99, Number(e.target.value) || 0)) })} className="num" />
        </Field>
      </div>
      <Field label="Notes">
        <TextArea value={p.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Optional" />
      </Field>
    </Sheet>
  );
}
