"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AddButton, Button, EmptyState, Field, Group, Loading, PageHeader, Scale, Section, Sheet, TextArea, confirmAction, inputClass, toast } from "@/components/ui";
import { addDays, decimal, diffDays, fmt, relDay } from "@/lib/dates";
import { put, remove, uid } from "@/lib/db";
import { useCollection, useToday } from "@/lib/hooks";
import type { Product, SkinLog } from "@/lib/types";

const METRICS = [
  { key: "redness", label: "Rodnad", stroke: "var(--fg)", dash: undefined },
  { key: "acne", label: "Akne", stroke: "var(--accent)", dash: undefined },
  { key: "dryness", label: "Torrhet", stroke: "var(--muted)", dash: "3 3" },
] as const;

const WINDOW = 30;

export default function SkinPage() {
  const logs = useCollection<SkinLog>("skinLogs");
  const products = useCollection<Product>("products");
  const today = useToday();
  const [editing, setEditing] = useState<{ log: SkinLog; isNew: boolean } | null>(null);

  const names = useMemo(() => new Map((products ?? []).map((p) => [p.id, p.name])), [products]);

  if (!logs || !products) {
    return (
      <>
        <PageHeader title="Hud" />
        <Loading />
      </>
    );
  }

  const sorted = [...logs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const add = () => {
    const last = sorted[0];
    setEditing({
      isNew: true,
      log: { id: uid(), date: today, redness: 0, acne: 0, dryness: 0, productIds: last?.productIds.filter((id) => names.has(id)) ?? [], notes: "", createdAt: Date.now() },
    });
  };

  const avg = (from: number, to: number, key: "redness" | "acne" | "dryness") => {
    const rows = logs.filter((l) => {
      const age = diffDays(today, l.date);
      return age >= from && age < to;
    });
    return rows.length ? rows.reduce((n, l) => n + l[key], 0) / rows.length : null;
  };

  return (
    <>
      <PageHeader title="Hud" action={<AddButton label="Logga" onClick={add} />} />

      {sorted.length === 0 ? (
        <EmptyState
          title="Inga anteckningar än"
          art="skin"
          body="Betygsätt rodnad, akne och torrhet från 0 till 5."
          action={<AddButton label="Logga i dag" onClick={add} />}
        />
      ) : (
        <>
          <Section title="Senaste 30 dagarna">
            <div className="rounded-lg border border-line bg-surface p-3.5">
              <Chart logs={logs} today={today} />
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                {METRICS.map((m) => (
                  <span key={m.key} className="flex items-center gap-1.5 text-[12px] text-muted">
                    <svg width="16" height="6" aria-hidden="true">
                      <line x1="0" y1="3" x2="16" y2="3" stroke={m.stroke} strokeWidth="2" strokeDasharray={m.dash} />
                    </svg>
                    {m.label}
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {METRICS.map((m) => {
                const cur = avg(0, 7, m.key);
                const prev = avg(7, 14, m.key);
                const d = cur !== null && prev !== null ? cur - prev : null;
                return (
                  <div key={m.key} className="rounded-lg border border-line bg-surface px-3.5 py-3">
                    <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted">{m.label}</div>
                    <div className="num mt-1.5 text-[22px] font-medium leading-none">{cur === null ? "–" : decimal(cur)}</div>
                    <div className="num mt-1.5 text-[11px] text-faint">{d === null ? "snitt 7 dagar" : `${d > 0 ? "+" : ""}${decimal(d)} mot förra veckan`}</div>
                  </div>
                );
              })}
            </div>
          </Section>

          <Section title="Anteckningar">
            <Group>
              {sorted.map((l) => (
                <button key={l.id} type="button" onClick={() => setEditing({ log: l, isNew: false })} className="block w-full px-3.5 py-3 text-left active:bg-raised">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{relDay(l.date, today)}</span>
                    <span className="num text-[13px] text-muted">
                      R {l.redness} · A {l.acne} · T {l.dryness}
                    </span>
                  </div>
                  {(l.productIds.length > 0 || l.notes) && (
                    <div className="mt-0.5 truncate text-[13px] text-muted">
                      {[l.productIds.map((id) => names.get(id)).filter(Boolean).join(", "), l.notes].filter(Boolean).join(" · ")}
                    </div>
                  )}
                </button>
              ))}
            </Group>
          </Section>
        </>
      )}

      <p className="text-[12px] leading-relaxed text-faint">
        Det här är dina egna iakttagelser, sparade för att se mönster. FORM ställer inga diagnoser och behandlar inga hudbesvär. Kontakta läkare eller hudläkare om något håller i sig eller oroar dig.
      </p>

      {editing && <SkinSheet key={editing.log.id} initial={editing.log} isNew={editing.isNew} products={products} today={today} onClose={() => setEditing(null)} />}
    </>
  );
}

function Chart({ logs, today }: { logs: SkinLog[]; today: string }) {
  const W = 320;
  const H = 120;
  const start = addDays(today, -(WINDOW - 1));
  // One point per day; several entries on a day are averaged.
  const byDay = new Map<string, SkinLog[]>();
  for (const l of logs) {
    if (diffDays(l.date, start) < 0 || diffDays(l.date, today) > 0) continue;
    byDay.set(l.date, [...(byDay.get(l.date) ?? []), l]);
  }
  const days = [...byDay.keys()].sort();
  const x = (d: string) => 6 + (diffDays(d, start) / (WINDOW - 1)) * (W - 12);
  const y = (v: number) => H - 6 - (v / 5) * (H - 12);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Hudbetyg de senaste 30 dagarna">
      {[0, 1, 2, 3, 4, 5].map((v) => (
        <line key={v} x1="0" x2={W} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      ))}
      {days.length === 0 && (
        <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="11" fill="var(--faint)">
          Inga anteckningar under perioden
        </text>
      )}
      {METRICS.map((m) => {
        const pts = days.map((d) => {
          const rows = byDay.get(d)!;
          return { x: x(d), y: y(rows.reduce((n, r) => n + r[m.key], 0) / rows.length) };
        });
        return (
          <g key={m.key}>
            {pts.length > 1 && (
              <polyline
                points={pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}
                fill="none"
                stroke={m.stroke}
                strokeWidth="1.75"
                strokeDasharray={m.dash}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
            {pts.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r="2.2" fill={m.stroke} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function SkinSheet({ initial, isNew, products, today, onClose }: { initial: SkinLog; isNew: boolean; products: Product[]; today: string; onClose: () => void }) {
  const [l, setL] = useState(initial);
  const set = (patch: Partial<SkinLog>) => setL((c) => ({ ...c, ...patch }));
  const skincare = products.filter((p) => p.category === "Skincare" || p.category === "Shaving");
  const toggle = (id: string) => set({ productIds: l.productIds.includes(id) ? l.productIds.filter((x) => x !== id) : [...l.productIds, id] });

  const save = async () => {
    if (!l.date || l.date > today) return toast("Välj i dag eller ett tidigare datum");
    await put<SkinLog>("skinLogs", l);
    toast(isNew ? "Anteckningen är sparad" : "Sparat");
    onClose();
  };
  const del = async () => {
    if (await confirmAction({ title: "Ta bort anteckningen?", confirmLabel: "Ta bort", danger: true })) {
      await remove("skinLogs", l.id);
      onClose();
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? "Ny hudanteckning" : fmt(l.date, { day: "numeric", month: "long" })}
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
      <Field label="Datum">
        <input type="date" max={today} value={l.date} onChange={(e) => set({ date: e.target.value })} className={`${inputClass} num`} />
      </Field>
      <Scale label="Rodnad" min={0} max={5} low="Ingen" high="Kraftig" value={l.redness} onChange={(v) => set({ redness: v })} />
      <Scale label="Akne" min={0} max={5} low="Ren hud" high="Mycket" value={l.acne} onChange={(v) => set({ acne: v })} />
      <Scale label="Torrhet" min={0} max={5} low="Ingen" high="Mycket torr" value={l.dryness} onChange={(v) => set({ dryness: v })} />

      <div className="mb-4">
        <div className="mb-1.5 text-[13px] font-medium text-muted">Använda produkter</div>
        {skincare.length === 0 ? (
          <p className="text-[13px] text-faint">
            Du har inte lagt till några hudvårds- eller rakprodukter.{" "}
            <Link href="/products" className="text-fg underline decoration-faint underline-offset-2">
              Lägg till dem under Produkter
            </Link>{" "}
            för att kunna notera vad du använt.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {skincare.map((p) => {
              const on = l.productIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(p.id)}
                  className={`h-9 rounded-full border px-3.5 text-[14px] transition-colors ${on ? "border-accent bg-accent text-bg" : "border-line text-muted"}`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <Field label="Anteckningar">
        <TextArea value={l.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Sömn, mat, väder, rakning, annat relevant" />
      </Field>
    </Sheet>
  );
}
