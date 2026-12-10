import { useState } from "react";
import { ProductThumb } from "@/components/Art";
import { Icon } from "@/components/Icon";
import { HeaderActions } from "@/components/Shell";
import { Badge, Button, EmptyState, Field, Group, Loading, Note, PageHeader, Section, Segmented, Sheet, TextArea, TextInput, Toggle, buttonClass, confirmAction, inputClass, toast } from "@/components/ui";
import { relDay } from "@/lib/dates";
import { put, remove, uid } from "@/lib/db";
import { resizeImage } from "@/lib/files";
import { useCollection, useToday } from "@/lib/hooks";
import { CATEGORIES, CATEGORY_LABEL, OWNERSHIP_LABEL, type Category, type Ownership, type Product, type TaskEvent } from "@/lib/types";

export function blankProduct(category: Category): Product {
  return { id: uid(), name: "", brand: "", category, ownership: "owned", purpose: "", quantity: "", instructions: "", frequency: "", warnings: "", notes: "", createdAt: Date.now() };
}

export function Products() {
  const products = useCollection<Product>("products");
  const events = useCollection<TaskEvent>("events") ?? [];
  const today = useToday();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Product | null>(null);

  if (!products) return <Loading />;

  const q = query.trim().toLowerCase();
  const list = products
    .filter((p) => !q || `${p.name} ${p.brand} ${p.purpose}`.toLowerCase().includes(q))
    .sort((a, b) => Number(!!a.tool) - Number(!!b.tool) || a.name.localeCompare(b.name, "sv"));
  const current = products.find((p) => p.id === open) ?? null;
  const lastUsed = current ? events.filter((e) => e.status === "done" && e.productIds.includes(current.id)).reduce((m, e) => (e.date > m ? e.date : m), "") : "";

  return (
    <>
      <PageHeader title="Produkter" action={<HeaderActions />} />

      {products.length > 0 && (
        <div className="relative mb-6">
          <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Sök" aria-label="Sök produkt" className={`${inputClass} pl-10`} />
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState art="jar" title={products.length ? "Ingen träff" : "Inga produkter än"} body={products.length ? undefined : "Lägg till dina produkter här, eller importera din fil under Inställningar."} />
      ) : (
        CATEGORIES.map((c) => {
          const items = list.filter((p) => p.category === c);
          if (!items.length) return null;
          return (
            <Section key={c} title={CATEGORY_LABEL[c]}>
              <Group>
                {items.map((p) => (
                  <button key={p.id} type="button" onClick={() => setOpen(p.id)} className="flex min-h-[68px] w-full items-center gap-3 px-3 py-2 text-left active:bg-raised">
                    <ProductThumb product={p} size={48} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[16px] leading-snug">{p.name}</div>
                      {p.brand && <div className="truncate text-[13px] text-muted">{p.brand}</div>}
                    </div>
                    {p.ownership !== "owned" && <Badge tone={p.ownership === "confirm" ? "warn" : "muted"}>{OWNERSHIP_LABEL[p.ownership]}</Badge>}
                  </button>
                ))}
              </Group>
            </Section>
          );
        })
      )}

      <Button block onClick={() => setEditing(blankProduct("hud"))} className="mt-2">
        <Icon name="plus" size={16} />
        Lägg till produkt
      </Button>

      {current && !editing && <ProductSheet product={current} lastUsed={lastUsed ? relDay(lastUsed, today) : ""} onEdit={() => setEditing(current)} onClose={() => setOpen(null)} />}
      {editing && <ProductForm key={editing.id} product={editing} isNew={!products.some((p) => p.id === editing.id)} onClose={() => setEditing(null)} />}
    </>
  );
}

function Block({ label, text }: { label: string; text: string }) {
  if (!text) return null;
  return (
    <div className="mb-5">
      <div className="mb-1 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">{label}</div>
      <p className="prose-form text-[15px] leading-relaxed">{text}</p>
    </div>
  );
}

function ProductSheet({ product: p, lastUsed, onEdit, onClose }: { product: Product; lastUsed: string; onEdit: () => void; onClose: () => void }) {
  const setOwnership = (ownership: Ownership) => put<Product>("products", { ...p, ownership, inTreatment: ownership === "owned" ? p.inTreatment : false });
  return (
    <Sheet open onClose={onClose} title={p.name} footer={<Button variant="primary" block onClick={onEdit}><Icon name="edit" size={16} />Redigera</Button>}>
      <div className="mb-5 flex items-center gap-4">
        <ProductThumb product={p} size={88} />
        <div className="min-w-0 text-[14px] text-muted">
          {p.brand && <div>{p.brand}</div>}
          {p.purpose && <div className="mt-0.5 leading-snug">{p.purpose}</div>}
          {lastUsed && <div className="mt-0.5">Senast använd {lastUsed}</div>}
        </div>
      </div>

      {p.ownership !== "owned" && (
        <div className="mb-5">
          <Note tone="warn" icon="alert">
            Har du den här? Annars blir den aldrig ett krav i rutinerna.
            <div className="mt-2 flex gap-2">
              <Button size="sm" onClick={() => setOwnership("owned")}>
                Jag har den
              </Button>
              {p.ownership !== "missing" && (
                <Button size="sm" onClick={() => setOwnership("missing")}>
                  Har den inte
                </Button>
              )}
            </div>
          </Note>
        </div>
      )}

      <Block label="Mängd" text={p.quantity} />
      <Block label="Så använder du den" text={p.instructions} />
      {p.warnings && (
        <div className="mb-5">
          <Note tone="warn" icon="alert">
            <span className="prose-form">{p.warnings}</span>
          </Note>
        </div>
      )}
      <Block label="Anteckningar" text={p.notes} />
    </Sheet>
  );
}

function ProductForm({ product, isNew, onClose }: { product: Product; isNew: boolean; onClose: () => void }) {
  const [d, setD] = useState(product);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Product>) => setD({ ...d, ...patch });

  const save = async () => {
    if (!d.name.trim()) return toast("Ge produkten ett namn");
    await put<Product>("products", { ...d, name: d.name.trim(), brand: d.brand.trim(), inTreatment: d.medication && d.ownership === "owned" ? d.inTreatment : false });
    onClose();
  };

  const pick = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setBusy(true);
    try {
      set({ image: (await resizeImage(file, 640, 0.82)).data });
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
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
            <Button
              variant="danger"
              aria-label="Ta bort produkten"
              onClick={async () => {
                if (await confirmAction({ title: `Ta bort ${product.name}?`, body: "Steg som använder den visas utan produkt. Historiken finns kvar.", confirmLabel: "Ta bort", danger: true })) {
                  await remove("products", product.id);
                  onClose();
                }
              }}
            >
              <Icon name="trash" size={16} />
            </Button>
          )}
          <Button variant="primary" block onClick={save}>
            Spara
          </Button>
        </>
      }
    >
      <div className="mb-5 flex items-center gap-4">
        <ProductThumb product={d} size={72} />
        <div className="flex flex-col gap-1">
          <label role="button" className={buttonClass("secondary", "sm")}>
            <Icon name="camera" size={15} />
            {busy ? "Bearbetar" : d.image ? "Byt bild" : "Lägg till bild"}
            <input type="file" accept="image/*" className="sr-only" aria-label="Produktbild" onChange={(e) => pick(e.target)} />
          </label>
          {d.image && (
            <Button size="sm" variant="ghost" onClick={() => set({ image: undefined })}>
              Ta bort bild
            </Button>
          )}
        </div>
      </div>
      <Field label="Namn">
        <TextInput value={d.name} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <Field label="Märke">
        <TextInput value={d.brand} onChange={(e) => set({ brand: e.target.value })} />
      </Field>
      <div className="mb-4">
        <span className="mb-1.5 block text-[13px] font-medium text-muted">Kategori</span>
        <Segmented value={d.category} onChange={(category) => set({ category })} options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))} />
      </div>
      <div className="mb-4">
        <span className="mb-1.5 block text-[13px] font-medium text-muted">Har du den?</span>
        <Segmented value={d.ownership} onChange={(ownership) => set({ ownership })} options={(["owned", "confirm", "missing"] as Ownership[]).map((o) => ({ value: o, label: OWNERSHIP_LABEL[o] }))} />
      </div>
      <Field label="Mängd">
        <TextInput value={d.quantity} onChange={(e) => set({ quantity: e.target.value })} />
      </Field>
      <Field label="Så använder du den">
        <TextArea rows={4} value={d.instructions} onChange={(e) => set({ instructions: e.target.value })} />
      </Field>
      <Field label="Anteckningar">
        <TextArea value={d.notes} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      <details className="rounded-xl border border-line">
        <summary className="flex h-[52px] cursor-pointer list-none items-center justify-between px-4 text-[15px] text-muted [&::-webkit-details-marker]:hidden">
          Fler val
          <Icon name="chevronDown" size={18} className="text-faint" />
        </summary>
        <div className="border-t border-line px-4 pt-4">
          <Field label="Syfte">
            <TextInput value={d.purpose} onChange={(e) => set({ purpose: e.target.value })} />
          </Field>
          <Field label="Varningar">
            <TextArea rows={3} value={d.warnings} onChange={(e) => set({ warnings: e.target.value })} />
          </Field>
          <Field label="Började använda" hint="Används för att jämföra huden före och efter.">
            <TextInput type="date" value={d.startedOn ?? ""} onChange={(e) => set({ startedOn: e.target.value || undefined })} />
          </Field>
          <label className="flex min-h-[48px] items-center justify-between">
            <span className="text-[15px]">Verktyg</span>
            <Toggle label="Verktyg" checked={!!d.tool} onChange={(tool) => set({ tool })} />
          </label>
          <label className="flex min-h-[48px] items-center justify-between">
            <span className="text-[15px]">Läkemedel</span>
            <Toggle label="Läkemedel" checked={!!d.medication} onChange={(medication) => set({ medication })} />
          </label>
        </div>
      </details>
    </Sheet>
  );
}
