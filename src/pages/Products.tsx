import { useMemo, useState } from "react";
import { ProductThumb } from "@/components/Art";
import { Icon } from "@/components/Icon";
import { HeaderActions } from "@/components/Shell";
import { AddButton, Badge, Button, Chips, EmptyState, Field, Group, Loading, Note, PageHeader, Section, Segmented, Sheet, TextArea, TextInput, Toggle, buttonClass, confirmAction, inputClass, toast } from "@/components/ui";
import { fmt, fmtTime, relDay, stockholm } from "@/lib/dates";
import { put, remove, uid } from "@/lib/db";
import { resizeImage } from "@/lib/files";
import { useCollection, useToday } from "@/lib/hooks";
import { CATEGORIES, CATEGORY_LABEL, OWNERSHIP_LABEL, ROUTINE_LABEL, type Category, type HairLog, type Ownership, type Product, type TaskEvent } from "@/lib/types";

type Filter = "all" | Ownership | "today";
const FILTER_LABEL: Record<Filter, string> = { all: "Alla", owned: "Äger", confirm: "Bekräfta", missing: "Saknas", today: "Använt i dag" };

interface Use {
  date: string;
  at: number;
  label: string;
}

function usesOf(id: string, events: TaskEvent[], hairLogs: HairLog[]): Use[] {
  const out: Use[] = events.filter((e) => e.status === "done" && e.productIds.includes(id)).map((e) => ({ date: e.date, at: e.at, label: `${ROUTINE_LABEL[e.routine]} · ${e.title}` }));
  for (const h of hairLogs) if (h.products.some((p) => p.productId === id)) out.push({ date: h.date, at: h.startedAt, label: `Hårtest · ${h.presetName}` });
  return out.sort((a, b) => b.at - a.at);
}

export function blankProduct(category: Category): Product {
  return { id: uid(), name: "", brand: "", category, ownership: "owned", purpose: "", quantity: "", instructions: "", frequency: "", warnings: "", notes: "", createdAt: Date.now() };
}

export function Products() {
  const products = useCollection<Product>("products");
  const events = useCollection<TaskEvent>("events") ?? [];
  const hairLogs = useCollection<HairLog>("hairLogs") ?? [];
  const today = useToday();
  const [cat, setCat] = useState<"all" | Category>("all");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Product | null>(null);

  const lastUse = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of events) if (e.status === "done") for (const id of e.productIds) m.set(id, Math.max(m.get(id) ?? 0, e.at));
    return m;
  }, [events]);
  const usedToday = useMemo(() => new Set(events.filter((e) => e.date === today && e.status === "done").flatMap((e) => e.productIds)), [events, today]);

  if (!products) return <Loading />;

  const q = query.trim().toLowerCase();
  const list = products
    .filter((p) => cat === "all" || p.category === cat)
    .filter((p) => (filter === "all" ? true : filter === "today" ? usedToday.has(p.id) : p.ownership === filter))
    .filter((p) => !q || `${p.name} ${p.brand} ${p.purpose} ${p.notes}`.toLowerCase().includes(q))
    .sort((a, b) => Number(!!a.tool) - Number(!!b.tool) || a.name.localeCompare(b.name, "sv"));
  const recent = [...products].filter((p) => lastUse.has(p.id)).sort((a, b) => lastUse.get(b.id)! - lastUse.get(a.id)!).slice(0, 8);
  const toConfirm = products.filter((p) => p.ownership === "confirm").length;
  const current = products.find((p) => p.id === open) ?? null;

  return (
    <>
      <PageHeader title="Produkter" eyebrow={`${products.filter((p) => p.ownership === "owned").length} som du äger`} action={<HeaderActions />} />

      <div className="relative mb-3">
        <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Sök produkt" aria-label="Sök produkt" className={`${inputClass} pl-10`} />
      </div>
      <Segmented
        value={cat}
        onChange={setCat}
        options={[{ value: "all", label: "Alla" }, ...CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))] as { value: "all" | Category; label: string }[]}
        className="mb-3"
      />
      <div className="mb-5">
        <Chips value={filter} onChange={setFilter} options={["all", "owned", "confirm", "missing", "today"] as Filter[]} label={(f) => (f === "confirm" && toConfirm ? `Bekräfta ${toConfirm}` : FILTER_LABEL[f])} />
      </div>

      {recent.length > 0 && filter === "all" && !q && cat === "all" && (
        <Section title="Senast använda">
          <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5">
            {recent.map((p) => (
              <button key={p.id} type="button" onClick={() => setOpen(p.id)} className="w-[76px] shrink-0 text-left">
                <ProductThumb product={p} size={76} />
                <div className="mt-1.5 line-clamp-2 text-[12px] leading-tight">{p.name}</div>
                <div className={`text-[11px] ${usedToday.has(p.id) ? "text-accent" : "text-muted"}`}>{usedToday.has(p.id) ? "I dag" : relDay(stockholm(lastUse.get(p.id)!).date, today)}</div>
              </button>
            ))}
          </div>
        </Section>
      )}

      {list.length === 0 ? (
        <EmptyState
          art="jar"
          title={products.length ? "Inga produkter här" : "Inga produkter än"}
          body={products.length ? "Ändra sökningen eller filtret." : "Lägg till dina produkter, eller importera din privata produktfil under Inställningar."}
          action={<AddButton label="Lägg till" onClick={() => setEditing(blankProduct(cat === "all" ? "har" : cat))} />}
        />
      ) : (
        (cat === "all" ? CATEGORIES : [cat]).map((c) => {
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
                      <div className="truncate text-[13px] text-muted">{[p.brand, p.tool ? "Verktyg" : p.quantity].filter(Boolean).join(" · ")}</div>
                    </div>
                    {usedToday.has(p.id) && <Badge tone="accent">I dag</Badge>}
                    {p.ownership !== "owned" && <Badge tone={p.ownership === "confirm" ? "warn" : "muted"}>{OWNERSHIP_LABEL[p.ownership]}</Badge>}
                    {p.inTreatment && <Badge tone="accent">Behandling</Badge>}
                  </button>
                ))}
              </Group>
            </Section>
          );
        })
      )}

      <Button block onClick={() => setEditing(blankProduct(cat === "all" ? "har" : cat))} className="mt-2">
        <Icon name="plus" size={16} />
        Lägg till produkt
      </Button>

      {current && !editing && (
        <ProductSheet product={current} uses={usesOf(current.id, events, hairLogs)} today={today} onEdit={() => setEditing(current)} onClose={() => setOpen(null)} />
      )}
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

function ProductSheet({ product: p, uses, today, onEdit, onClose }: { product: Product; uses: Use[]; today: string; onEdit: () => void; onClose: () => void }) {
  const setOwnership = (ownership: Ownership) => put<Product>("products", { ...p, ownership, inTreatment: ownership === "owned" ? p.inTreatment : false });
  return (
    <Sheet open onClose={onClose} title={p.name} footer={<Button variant="primary" block onClick={onEdit}><Icon name="edit" size={16} />Redigera</Button>}>
      <div className="mb-5 flex items-center gap-4">
        <ProductThumb product={p} size={88} />
        <div className="min-w-0">
          <div className="text-[13px] text-muted">{[p.brand, CATEGORY_LABEL[p.category], p.tool ? "Verktyg" : ""].filter(Boolean).join(" · ")}</div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <Badge tone={p.ownership === "owned" ? "accent" : "warn"}>{OWNERSHIP_LABEL[p.ownership]}</Badge>
            {p.medication && <Badge>Läkemedel</Badge>}
          </div>
        </div>
      </div>

      {p.ownership !== "owned" && (
        <div className="mb-5">
          <Note tone="warn" icon="alert">
            {p.ownership === "confirm" ? "Har du den här? Tills du bekräftar visas den aldrig som ett krav i rutinerna." : "Du har inte den här. Den visas som förslag, aldrig som krav."}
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

      <Block label="Syfte" text={p.purpose} />
      <Block label="Mängd" text={p.quantity} />
      <Block label="Så använder du den" text={p.instructions} />
      <Block label="Hur ofta" text={p.frequency} />
      {p.warnings && (
        <div className="mb-5">
          <Note tone="warn" icon="alert">
            <span className="prose-form">{p.warnings}</span>
          </Note>
        </div>
      )}
      <Block label="Anteckningar" text={p.notes} />

      <div className="mb-1 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Historik</div>
      {uses.length === 0 ? (
        <p className="text-[14px] text-muted">Inte använd än i FORM.</p>
      ) : (
        <ul className="divide-y divide-line">
          {uses.slice(0, 20).map((u, i) => (
            <li key={i} className="flex min-h-[44px] items-center gap-3 text-[14px]">
              <span className="num w-24 shrink-0 text-muted">{u.date === today ? `I dag ${fmtTime(u.at)}` : fmt(u.date)}</span>
              <span className="truncate">{u.label}</span>
            </li>
          ))}
        </ul>
      )}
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
      <Field label="Syfte">
        <TextInput value={d.purpose} onChange={(e) => set({ purpose: e.target.value })} placeholder="Vad den används till" />
      </Field>
      <Field label="Rekommenderad mängd">
        <TextInput value={d.quantity} onChange={(e) => set({ quantity: e.target.value })} />
      </Field>
      <Field label="Så använder du den">
        <TextArea rows={4} value={d.instructions} onChange={(e) => set({ instructions: e.target.value })} />
      </Field>
      <Field label="Hur ofta">
        <TextInput value={d.frequency} onChange={(e) => set({ frequency: e.target.value })} />
      </Field>
      <Field label="Varningar">
        <TextArea rows={3} value={d.warnings} onChange={(e) => set({ warnings: e.target.value })} />
      </Field>
      <Field label="Började använda" hint="Valfritt. Används för att jämföra huden före och efter.">
        <TextInput type="date" value={d.startedOn ?? ""} onChange={(e) => set({ startedOn: e.target.value || undefined })} />
      </Field>
      <Field label="Egna anteckningar">
        <TextArea value={d.notes} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      <div className="divide-y divide-line rounded-xl border border-line">
        <label className="flex min-h-[52px] items-center justify-between px-4">
          <span className="text-[15px]">Verktyg</span>
          <Toggle label="Verktyg" checked={!!d.tool} onChange={(tool) => set({ tool })} />
        </label>
        <label className="flex min-h-[52px] items-center justify-between px-4">
          <span className="text-[15px]">Läkemedel</span>
          <Toggle label="Läkemedel" checked={!!d.medication} onChange={(medication) => set({ medication })} />
        </label>
      </div>
    </Sheet>
  );
}
