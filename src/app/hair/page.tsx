"use client";

import { useMemo, useState } from "react";
import { ProductThumb } from "@/components/Art";
import { AddButton, Button, EmptyState, Field, Group, IconButton, Loading, PageHeader, Scale, Section, Segmented, Select, Sheet, TextArea, TextInput, confirmAction, inputClass, toast } from "@/components/ui";
import { decimal, fmtTime, relDay } from "@/lib/dates";
import { put, remove, uid } from "@/lib/db";
import { useCollection, useNow, useToday } from "@/lib/hooks";
import { HAIR_STATE_LABEL } from "@/lib/labels";
import { nextArm, type Experiment } from "@/lib/intelligence/experiments";
import {
  CHECKPOINTS,
  CHECKPOINT_HOURS,
  CHECKPOINT_LABEL,
  HAIR_METRICS,
  HAIR_STATES,
  type CheckpointKey,
  type HairCheckpoint,
  type HairLog,
  type HairMetric,
  type HairProductUse,
  type HairRoutine,
  type HairState,
  type Product,
} from "@/lib/types";

type Tab = "trials" | "routines" | "compare";
const TABS = [
  { value: "trials", label: "Test" },
  { value: "routines", label: "Rutiner" },
  { value: "compare", label: "Jämför" },
] as const;

const METRIC_LABEL: Record<HairMetric, string> = { volume: "Volym", shine: "Glans", hold: "Stadga", oiliness: "Fett" };
const METRIC_ENDS: Record<HairMetric, [string, string]> = {
  volume: ["Platt", "Fyllig"],
  shine: ["Matt", "Blank"],
  hold: ["Rasat", "Sitter fast"],
  oiliness: ["Rent", "Flottigt"],
};

const productLabel = (p: Product) => [p.brand, p.name].filter(Boolean).join(" ");

export default function HairLabPage() {
  const routines = useCollection<HairRoutine>("hairRoutines");
  const logs = useCollection<HairLog>("hairLogs");
  const products = useCollection<Product>("products");
  const experiments = useCollection<Experiment>("experiments");
  const today = useToday();
  const now = useNow();
  const [tab, setTab] = useState<Tab>("trials");
  const [editRoutine, setEditRoutine] = useState<{ routine: HairRoutine; isNew: boolean } | null>(null);
  const [editLog, setEditLog] = useState<{ log: HairLog; isNew: boolean } | null>(null);
  const [starting, setStarting] = useState(false);

  const names = useMemo(() => new Map((products ?? []).map((p) => [p.id, productLabel(p)])), [products]);

  if (!routines || !logs || !products) {
    return (
      <>
        <PageHeader title="Hårlabb" />
        <Loading />
      </>
    );
  }

  const sortedLogs = [...logs].sort((a, b) => b.startedAt - a.startedAt);
  const sortedRoutines = [...routines].sort((a, b) => a.createdAt - b.createdAt);

  const startTrial = (r: HairRoutine | null) => {
    setStarting(false);
    setEditLog({
      isNew: true,
      log: {
        id: uid(),
        routineId: r?.id ?? null,
        routineName: r?.name ?? "Fritt",
        date: today,
        startedAt: Date.now(),
        products: r ? r.products.map((p) => ({ ...p })) : [],
        checkpoints: {},
        rating: 0,
        notes: "",
      },
    });
  };

  const experiment = experiments?.find((e) => e.status === "active" && e.hair);
  const startArm = (e: Experiment, arm: "A" | "B") => {
    const r = routines.find((x) => x.id === e.hair!.baseRoutineId);
    setStarting(false);
    setEditLog({
      isNew: true,
      log: {
        id: uid(),
        routineId: e.hair!.baseRoutineId,
        routineName: `${r?.name ?? "Experiment"} (${arm})`,
        date: today,
        startedAt: Date.now(),
        products: e.hair!.arms[arm].map((p) => ({ ...p })),
        checkpoints: {},
        rating: 0,
        notes: "",
        experimentId: e.id,
        arm,
      },
    });
  };

  const newRoutine = () =>
    setEditRoutine({ isNew: true, routine: { id: uid(), name: "", hairState: "Towel-dried", products: [], technique: "", createdAt: Date.now() } });

  /** The next checkpoint a recent trial is waiting on, if its time has come. */
  const pending = (l: HairLog): CheckpointKey | null => {
    if (now - l.startedAt > 20 * 3600_000) return null;
    for (const k of CHECKPOINTS) {
      if (!l.checkpoints[k] && now >= l.startedAt + CHECKPOINT_HOURS[k] * 3600_000) return k;
    }
    return null;
  };

  return (
    <>
      <PageHeader
        title="Hårlabb"
        action={tab === "routines" ? <AddButton label="Rutin" onClick={newRoutine} /> : <AddButton label="Test" onClick={() => setStarting(true)} />}
      />
      <Segmented value={tab} onChange={setTab} options={TABS} className="mb-6" />

      {tab === "trials" &&
        (sortedLogs.length === 0 ? (
          <EmptyState
            title="Inga test än"
            art="hair"
            body="Styla och betygsätt efter 0, 4 och 8 timmar."
            action={<AddButton label="Starta ett test" onClick={() => setStarting(true)} />}
          />
        ) : (
          <Group>
            {sortedLogs.map((l) => {
              const due = pending(l);
              return (
                <button key={l.id} type="button" onClick={() => setEditLog({ log: l, isNew: false })} className="flex w-full items-center gap-3 px-3.5 py-3 text-left active:bg-raised">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{l.routineName}</div>
                    <div className="text-[13px] text-muted">
                      {relDay(l.date, today)} · <span className="num">{fmtTime(l.startedAt)}</span>
                      {due && <span className="text-accent"> · dags för {CHECKPOINT_LABEL[due]}</span>}
                    </div>
                  </div>
                  <div className="flex gap-1" aria-label="Registrerade kontroller">
                    {CHECKPOINTS.map((k) => (
                      <span
                        key={k}
                        className={`num flex h-6 w-8 items-center justify-center rounded-[5px] border text-[10px] ${
                          l.checkpoints[k] ? "border-accent bg-accent text-bg" : "border-line text-faint"
                        }`}
                      >
                        {CHECKPOINT_HOURS[k]}h
                      </span>
                    ))}
                  </div>
                  <span className="num w-7 text-right text-[14px] text-muted">{l.rating ? `${l.rating}/5` : "–"}</span>
                </button>
              );
            })}
          </Group>
        ))}

      {tab === "routines" &&
        (sortedRoutines.length === 0 ? (
          <EmptyState art="jar" title="Inga stylingrutiner" action={<AddButton label="Ny rutin" onClick={newRoutine} />} />
        ) : (
          <Group>
            {sortedRoutines.map((r) => {
              const n = logs.filter((l) => l.routineId === r.id).length;
              return (
                <button key={r.id} type="button" onClick={() => setEditRoutine({ routine: r, isNew: false })} className="block w-full px-3.5 py-3 text-left active:bg-raised">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{r.name}</span>
                    <span className="shrink-0 text-[13px] text-muted">
                      {n} test
                    </span>
                  </div>
                  <div className="mt-0.5 text-[13px] text-muted">{HAIR_STATE_LABEL[r.hairState]}</div>
                  {r.products.length > 0 && (
                    <div className="mt-2.5 flex gap-1.5" aria-label={r.products.map((p) => names.get(p.productId) ?? "Borttagen produkt").join(", ")}>
                      {r.products.map((u) => {
                        const product = products?.find((x) => x.id === u.productId);
                        return product ? <ProductThumb key={u.productId} product={product} size={40} /> : null;
                      })}
                    </div>
                  )}
                </button>
              );
            })}
          </Group>
        ))}

      {tab === "compare" && <Compare routines={sortedRoutines} logs={logs} />}

      <Sheet open={starting} onClose={() => setStarting(false)} title="Starta ett test">
        {experiment && (
          <div className="mb-5">
            <p className="mb-2 text-[14px] text-muted">Experiment: {experiment.title}</p>
            <div className="grid grid-cols-2 gap-2">
              {(["A", "B"] as const).map((arm) => (
                <Button key={arm} variant={nextArm(experiment, logs) === arm ? "primary" : "secondary"} onClick={() => startArm(experiment, arm)}>
                  Version {arm}
                  {nextArm(experiment, logs) === arm ? " (nästa)" : ""}
                </Button>
              ))}
            </div>
          </div>
        )}
        <p className="mb-3 text-[14px] text-muted">Vilken rutin stylar du med?</p>
        <Group>
          {sortedRoutines.map((r) => (
            <button key={r.id} type="button" onClick={() => startTrial(r)} className="block w-full px-3.5 py-3 text-left active:bg-raised">
              <div className="font-medium">{r.name}</div>
              <div className="text-[13px] text-muted">{r.products.map((p) => names.get(p.productId) ?? "Borttagen produkt").join(", ") || "Inga produkter"}</div>
            </button>
          ))}
          <button type="button" onClick={() => startTrial(null)} className="block w-full px-3.5 py-3 text-left active:bg-raised">
            <div className="font-medium">Fritt</div>
            <div className="text-[13px] text-muted">Logga produkter efter hand, utan sparad rutin</div>
          </button>
        </Group>
      </Sheet>

      {editRoutine && <RoutineSheet key={editRoutine.routine.id} initial={editRoutine.routine} isNew={editRoutine.isNew} products={products} onClose={() => setEditRoutine(null)} />}
      {editLog && <TrialSheet key={editLog.log.id} initial={editLog.log} isNew={editLog.isNew} products={products} onClose={() => setEditLog(null)} />}
    </>
  );
}

// ---------------------------------------------------------------------------

function ProductUses({ value, onChange, products }: { value: HairProductUse[]; onChange: (v: HairProductUse[]) => void; products: Product[] }) {
  const hair = products.filter((p) => p.category === "Hair styling" || p.category === "Hair care" || p.category === "Tools");
  const options = hair.length ? hair : products;
  const known = new Set(products.map((p) => p.id));
  return (
    <div className="mb-4">
      <div className="mb-1.5 text-[13px] font-medium text-muted">Produkter och mängder</div>
      {value.map((u, i) => (
        <div key={i} className="mb-2 grid grid-cols-[1fr_1fr_auto] gap-2">
          <Select aria-label={`Produkt ${i + 1}`} value={u.productId} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, productId: e.target.value } : x)))}>
            {!known.has(u.productId) && <option value={u.productId}>Borttagen produkt</option>}
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {productLabel(p)}
              </option>
            ))}
          </Select>
          <TextInput aria-label={`Mängd ${i + 1}`} placeholder="Mängd" value={u.quantity} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))} />
          <IconButton icon="close" label="Ta bort produkt" className="h-11" onClick={() => onChange(value.filter((_, j) => j !== i))} />
        </div>
      ))}
      {options.length === 0 ? (
        <p className="text-[13px] text-faint">Lägg till produkter under Produkter först.</p>
      ) : (
        <Button size="sm" onClick={() => onChange([...value, { productId: options[0].id, quantity: options[0].amountPerUse }])}>
          Lägg till produkt
        </Button>
      )}
    </div>
  );
}

function RoutineSheet({ initial, isNew, products, onClose }: { initial: HairRoutine; isNew: boolean; products: Product[]; onClose: () => void }) {
  const [r, setR] = useState(initial);
  const set = (patch: Partial<HairRoutine>) => setR((c) => ({ ...c, ...patch }));

  const save = async () => {
    if (!r.name.trim()) return toast("Ge rutinen ett namn");
    await put<HairRoutine>("hairRoutines", { ...r, name: r.name.trim() });
    toast(isNew ? "Rutinen är tillagd" : "Sparat");
    onClose();
  };
  const del = async () => {
    if (await confirmAction({ title: `Ta bort ${r.name}?`, body: "Test som redan loggats med rutinen finns kvar.", confirmLabel: "Ta bort", danger: true })) {
      await remove("hairRoutines", r.id);
      onClose();
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? "Ny stylingrutin" : "Redigera stylingrutin"}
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
      <Field label="Namn">
        <TextInput value={r.name} onChange={(e) => set({ name: e.target.value })} placeholder="t.ex. matt textur" />
      </Field>
      <Field label="Används i">
        <Select value={r.hairState} onChange={(e) => set({ hairState: e.target.value as HairState })}>
          {HAIR_STATES.map((s) => (
            <option key={s} value={s}>
              {HAIR_STATE_LABEL[s]}
            </option>
          ))}
        </Select>
      </Field>
      <ProductUses value={r.products} onChange={(products) => set({ products })} products={products} />
      <Field label="Teknik">
        <TextArea rows={4} value={r.technique} onChange={(e) => set({ technique: e.target.value })} placeholder="Ordning, fönriktning, värme" />
      </Field>
    </Sheet>
  );
}

function TrialSheet({ initial, isNew, products, onClose }: { initial: HairLog; isNew: boolean; products: Product[]; onClose: () => void }) {
  const [l, setL] = useState(initial);
  const now = useNow(30_000);
  const set = (patch: Partial<HairLog>) => setL((c) => ({ ...c, ...patch }));
  // Functional updates, so two quick taps never overwrite each other.
  const setCp = (k: CheckpointKey, patch: Partial<HairCheckpoint> | null) =>
    setL((c) => {
      const next = { ...c.checkpoints };
      if (patch === null) delete next[k];
      else next[k] = { volume: 3, shine: 3, hold: 3, oiliness: 3, note: "", at: Date.now(), ...next[k], ...patch };
      return { ...c, checkpoints: next };
    });

  const save = async () => {
    await put<HairLog>("hairLogs", l);
    toast(isNew ? "Testet har startat" : "Sparat");
    onClose();
  };
  const del = async () => {
    if (await confirmAction({ title: "Ta bort testet?", confirmLabel: "Ta bort", danger: true })) {
      await remove("hairLogs", l.id);
      onClose();
    }
  };

  const startTime = fmtTime(l.startedAt);
  const setStartTime = (v: string) => {
    const [h, m] = v.split(":").map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return;
    const d = new Date(l.startedAt);
    d.setHours(h, m, 0, 0);
    set({ startedAt: d.getTime() });
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={l.routineName}
      footer={
        <>
          {!isNew && (
            <Button variant="danger" onClick={del}>
              Ta bort
            </Button>
          )}
          <Button variant="primary" block onClick={save}>
            {isNew ? "Starta testet" : "Spara"}
          </Button>
        </>
      }
    >
      <Field label="Stylat klockan" hint="Kontrollerna efter 4 h och 8 h räknas härifrån.">
        <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={`${inputClass} num`} />
      </Field>
      <Field label="Tvättade du håret före stylingen?">
        <Segmented
          value={l.washed === undefined ? "unset" : l.washed ? "yes" : "no"}
          onChange={(v) => set({ washed: v === "unset" ? undefined : v === "yes" })}
          options={[
            { value: "yes", label: "Ja" },
            { value: "no", label: "Nej" },
            { value: "unset", label: "Vet inte" },
          ]}
        />
      </Field>
      {l.arm && <p className="-mt-2 mb-4 text-[12px] text-accent">Experiment, version {l.arm}. Behåll produkterna som de står, annars räknas inte testet.</p>}
      <ProductUses value={l.products} onChange={(products) => set({ products })} products={products} />

      {CHECKPOINTS.map((k) => {
        const cp = l.checkpoints[k];
        const dueAt = l.startedAt + CHECKPOINT_HOURS[k] * 3600_000;
        const title = k === "h0" ? "Direkt efter styling" : `Efter ${CHECKPOINT_HOURS[k]} timmar`;
        return (
          <div key={k} className="mb-4 rounded-lg border border-line">
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <div>
                <div className="font-medium">{title}</div>
                <div className="text-[12px] text-faint">
                  {cp ? (
                    <>
                      Registrerat <span className="num">{fmtTime(cp.at)}</span>
                    </>
                  ) : k === "h0" ? (
                    "Inte registrerat"
                  ) : now >= dueAt ? (
                    "Dags nu"
                  ) : (
                    <>
                      Dags <span className="num">{fmtTime(dueAt)}</span>
                    </>
                  )}
                </div>
              </div>
              {cp ? (
                <Button variant="ghost" size="sm" onClick={() => setCp(k, null)}>
                  Rensa
                </Button>
              ) : (
                <Button size="sm" onClick={() => setCp(k, {})}>
                  Registrera
                </Button>
              )}
            </div>
            {cp && (
              <div className="border-t border-line px-3.5 pt-4">
                {HAIR_METRICS.map((m) => (
                  <Scale key={m} label={METRIC_LABEL[m]} low={METRIC_ENDS[m][0]} high={METRIC_ENDS[m][1]} value={cp[m]} onChange={(v) => setCp(k, { [m]: v })} />
                ))}
                <Field label="Iakttagelse">
                  <TextInput value={cp.note} onChange={(e) => setCp(k, { note: e.target.value })} placeholder="Valfritt" />
                </Field>
              </div>
            )}
          </div>
        );
      })}

      <Scale label="Helhetsbetyg" min={1} max={5} low="Dåligt" high="Utmärkt" value={l.rating} onChange={(v) => set({ rating: l.rating === v ? 0 : v })} />
      <Field label="Anteckningar">
        <TextArea value={l.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Väder, aktivitet, vad du skulle ändra" />
      </Field>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------

function average(logs: HairLog[], k: CheckpointKey, m: HairMetric): number | null {
  const vals = logs.map((l) => l.checkpoints[k]?.[m]).filter((v): v is number => typeof v === "number");
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

function Compare({ routines, logs }: { routines: HairRoutine[]; logs: HairLog[] }) {
  const withLogs = routines.filter((r) => logs.some((l) => l.routineId === r.id && Object.keys(l.checkpoints).length));
  const [aSel, setA] = useState<string | null>(null);
  const [bSel, setB] = useState<string | null>(null);
  const a = aSel ?? withLogs[0]?.id ?? "";
  const b = bSel ?? withLogs.find((r) => r.id !== a)?.id ?? "";

  if (withLogs.length === 0) {
    return <EmptyState art="insights" title="Inget att jämföra än" body="Registrera ett test först." />;
  }

  const sides = [a, b].map((id) => {
    const own = logs.filter((l) => l.routineId === id);
    const rated = own.filter((l) => l.rating > 0);
    return {
      id,
      name: routines.find((r) => r.id === id)?.name ?? "",
      logs: own,
      rating: rated.length ? rated.reduce((n, l) => n + l.rating, 0) / rated.length : null,
    };
  });

  const f = (v: number | null) => (v === null ? "–" : decimal(v));

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-2">
        {sides.map((s, i) => (
          <div key={i}>
            <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-wider text-muted">
              <span className={`h-2 w-2 rounded-[2px] ${i === 0 ? "bg-fg" : "bg-accent"}`} />
              {i === 0 ? "A" : "B"}
            </div>
            <Select aria-label={`Rutin ${i === 0 ? "A" : "B"}`} value={s.id} onChange={(e) => (i === 0 ? setA : setB)(e.target.value)}>
              {i === 1 && <option value="">Ingen</option>}
              {routines.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
            <div className="mt-2 text-[13px] text-muted">
              {s.id ? (
                <>
                  <span className="num">{s.logs.length}</span> test · helhet <span className="num">{f(s.rating)}</span>
                </>
              ) : (
                "Välj en rutin till"
              )}
            </div>
          </div>
        ))}
      </div>

      {HAIR_METRICS.map((m) => (
        <Section key={m} title={METRIC_LABEL[m]}>
          <div className="rounded-lg border border-line bg-surface px-3.5 py-3">
            {CHECKPOINTS.map((k) => (
              <div key={k} className="grid grid-cols-[2.25rem_1fr] items-center gap-2 py-1.5">
                <span className="num text-[12px] text-muted">{CHECKPOINT_LABEL[k]}</span>
                <div className="space-y-1">
                  {sides.map((s, i) => {
                    if (!s.id) return null;
                    const v = average(s.logs, k, m);
                    return (
                      <div key={i} className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-[2px] bg-raised">
                          <div className={`h-full ${i === 0 ? "bg-fg" : "bg-accent"}`} style={{ width: `${((v ?? 0) / 5) * 100}%` }} />
                        </div>
                        <span className="num w-7 text-right text-[12px]">{f(v)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="mt-2 border-t border-line pt-2 text-[12px] text-muted">
              Förändring från 0 h till 8 h:{" "}
              {sides
                .filter((s) => s.id)
                .map((s, i) => {
                  const start = average(s.logs, "h0", m);
                  const end = average(s.logs, "h8", m);
                  const d = start !== null && end !== null ? end - start : null;
                  return (
                    <span key={i} className="num mr-3 text-fg">
                      {i === 0 ? "A" : "B"} {d === null ? "–" : `${d > 0 ? "+" : ""}${decimal(d)}`}
                    </span>
                  );
                })}
            </div>
          </div>
        </Section>
      ))}
      <p className="text-[12px] text-faint">Medelvärden av dina egna betyg 1–5 för alla test av respektive rutin. Några få test ger en grov bild, fler gör den stabilare.</p>
    </>
  );
}
