// The private inventory file: a person's own products and routines, kept
// outside the public repository and imported on the device in one step.

import { CATEGORIES, ROUTINES, type HairPreset, type Product, type SelfTanConfig, type Settings, type Task } from "./types";

export interface Inventory {
  app: "FORM";
  kind: "inventory";
  version: 1;
  products: Product[];
  tasks: Task[];
  presets?: HairPreset[];
  selftan?: Partial<SelfTanConfig>;
  settings?: Partial<Pick<Settings, "defaultPreset" | "times">>;
}

export function isInventory(data: unknown): data is Inventory {
  const d = data as Inventory;
  return !!d && d.app === "FORM" && d.kind === "inventory";
}

export function validateInventory(data: unknown): Inventory {
  if (!isInventory(data)) throw new Error("Filen är ingen produkt- och rutinfil för FORM.");
  if (data.version !== 1) throw new Error("Filen kommer från en nyare version av FORM.");
  if (!Array.isArray(data.products) || !Array.isArray(data.tasks)) throw new Error("Filen saknar produkter eller rutiner.");
  for (const p of data.products) {
    if (!p || typeof p.id !== "string" || typeof p.name !== "string" || !CATEGORIES.includes(p.category)) throw new Error(`Ogiltig produkt: ${p?.name ?? "utan namn"}`);
  }
  for (const t of data.tasks) {
    if (!t || typeof t.id !== "string" || !ROUTINES.includes(t.routine) || !CATEGORIES.includes(t.category)) throw new Error(`Ogiltigt steg: ${t?.title ?? "utan namn"}`);
  }
  return data;
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9åäö]/g, "");

function keys(p: Pick<Product, "name" | "brand"> & { aliases?: string[] }): string[] {
  return [p.name, `${p.brand} ${p.name}`, ...(p.aliases ?? [])].map(norm).filter(Boolean);
}

export interface Merged {
  products: Product[];
  tasks: Task[];
  presets?: HairPreset[];
  selftan: SelfTanConfig;
  /** How many imported products matched one already on the device. */
  matched: number;
}

/**
 * Products already on the device are recognised by name or alias and keep their
 * id, photo, start date and treatment status, so history stays attached.
 * Products not in the file are kept. Tasks and presets are replaced.
 */
export function mergeInventory(existing: Product[], currentTan: SelfTanConfig, inv: Inventory): Merged {
  const idMap = new Map<string, string>();
  const used = new Set<string>();
  const merged: Product[] = [];
  let matched = 0;

  for (const p of inv.products) {
    const k = keys(p);
    const hit = existing.find((e) => !used.has(e.id) && (e.id === p.id || keys(e).some((x) => k.includes(x))));
    if (hit) {
      matched++;
      used.add(hit.id);
      idMap.set(p.id, hit.id);
      merged.push({
        ...p,
        id: hit.id,
        image: p.image ?? hit.image,
        startedOn: hit.startedOn ?? p.startedOn,
        notes: hit.notes && hit.notes !== p.notes ? [p.notes, hit.notes].filter(Boolean).join("\n") : p.notes,
        inTreatment: hit.inTreatment ?? p.inTreatment,
        createdAt: hit.createdAt,
      });
    } else {
      idMap.set(p.id, p.id);
      merged.push(p);
    }
  }

  const map = (id?: string | null) => (id ? (idMap.get(id) ?? id) : id);
  const tasks = inv.tasks.map((t) => ({
    ...t,
    productId: map(t.productId) ?? undefined,
    withProductIds: t.withProductIds?.map((id) => map(id)!),
    onTreatment: t.onTreatment ? { ...t.onTreatment, productId: t.onTreatment.productId === undefined ? undefined : map(t.onTreatment.productId) } : undefined,
  }));

  const selftan: SelfTanConfig = {
    ...currentTan,
    ...inv.selftan,
    // What the person has already done on this device wins over the file.
    phase: currentTan.phase,
    paused: currentTan.paused,
    patchTestDone: currentTan.patchTestDone,
    productId: map(inv.selftan?.productId ?? currentTan.productId) ?? undefined,
    mixProductId: map(inv.selftan?.mixProductId ?? currentTan.mixProductId) ?? undefined,
  };

  return { products: [...existing.filter((e) => !used.has(e.id)), ...merged], tasks, presets: inv.presets, selftan, matched };
}
