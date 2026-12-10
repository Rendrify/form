import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Button, Field, Group, Loading, Note, Scale, Section, Segmented, Select, Sheet, TextArea, Toggle, Weekdays, confirmAction } from "@/components/ui";
import { fmt, fmtTime, relDay } from "@/lib/dates";
import { put, remove } from "@/lib/db";
import { saveSelfTan, useCollection, useSelfTan, useToday } from "@/lib/hooks";
import { href } from "@/lib/router";
import { irritationReported, lastApplication, nextPlanned, tanState } from "@/lib/selftan";
import { ROUTINE_LABEL, type Product, type SkinLog, type TanLog } from "@/lib/types";

function Row({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="px-4 py-3">
      <div className="flex min-h-[32px] items-center justify-between gap-3">
        <span className="text-[15px]">{label}</span>
        {children}
      </div>
      {hint && <p className="mt-1 text-[13px] leading-snug text-muted">{hint}</p>}
    </div>
  );
}

function Stepper({ value, onChange, min = 1, max = 10, unit }: { value: number; onChange: (v: number) => void; min?: number; max?: number; unit: string }) {
  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label="Färre" disabled={value <= min} onClick={() => onChange(value - 1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-[20px] disabled:opacity-30">
        −
      </button>
      <span className="num w-20 text-center text-[16px] font-medium">
        {value} {unit}
      </span>
      <button type="button" aria-label="Fler" disabled={value >= max} onClick={() => onChange(value + 1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-[20px] disabled:opacity-30">
        +
      </button>
    </div>
  );
}

function TanLogSheet({ log, onClose }: { log: TanLog; onClose: () => void }) {
  const [d, setD] = useState(log);
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Self Tan ${fmt(log.date)}`}
      footer={
        <>
          <Button
            variant="danger"
            onClick={async () => {
              if (await confirmAction({ title: "Ta bort den här appliceringen?", confirmLabel: "Ta bort", danger: true })) {
                await remove("tanLogs", log.id);
                onClose();
              }
            }}
          >
            <Icon name="trash" size={16} />
          </Button>
          <Button
            variant="primary"
            block
            onClick={async () => {
              await put<TanLog>("tanLogs", d);
              onClose();
            }}
          >
            Spara
          </Button>
        </>
      }
    >
      <Scale label="Antal droppar" value={d.drops} min={1} max={8} onChange={(drops) => setD({ ...d, drops })} />
      <Scale label="Färgen blev" value={d.shade ?? 0} low="för ljus" high="för mörk" onChange={(shade) => setD({ ...d, shade })} />
      <Scale label="Irritation" value={d.irritation ?? -1} min={0} max={5} low="ingen" high="kraftig" onChange={(irritation) => setD({ ...d, irritation })} />
      <Field label="Anteckning">
        <TextArea value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} />
      </Field>
    </Sheet>
  );
}

export function SkinSettings() {
  const cfg = useSelfTan();
  const today = useToday();
  const products = useCollection<Product>("products");
  const logs = useCollection<TanLog>("tanLogs");
  const skin = useCollection<SkinLog>("skinLogs") ?? [];
  const [editing, setEditing] = useState<TanLog | null>(null);
  if (!products || !logs) return <Loading />;

  const set = (patch: Parameters<typeof saveSelfTan>[1]) => saveSelfTan(cfg, patch);
  const state = tanState(cfg, logs, today);
  const on = cfg.enabled && !cfg.paused;
  const last = lastApplication(logs);
  const next = nextPlanned(cfg, logs, today);
  const hud = products.filter((p) => p.category === "hud");
  const recentSkin = skin.filter((s) => s.date >= (last?.date ?? today)).reduce((m, s) => Math.max(m, s.irritation ?? 0), 0);
  const irritated = irritationReported(logs, recentSkin);
  const meds = products.filter((p) => p.medication);
  const sorted = [...logs].sort((a, b) => b.at - a.at);

  return (
    <>
      <a href={href("/installningar")} className="-ml-1 mb-3 inline-flex h-9 items-center gap-0.5 text-[15px] text-muted">
        <Icon name="chevronLeft" size={20} />
        Inställningar
      </a>
      <h1 className="mb-6 text-[32px] font-bold leading-none tracking-[-0.035em]">Self Tan</h1>

      <p className="mb-4 text-[15px] text-muted">
        {state.kind === "done" ? `Klart i dag ${fmtTime(state.log.at)}` : last ? `Senast ${relDay(last.date, today)}` : "Inte använt än"}
        {state.kind !== "done" && on && next ? ` · nästa ${relDay(next, today)}` : ""}
      </p>

      {irritated && on && (
        <div className="mb-3">
          <Note tone="warn" icon="alert">
            Du har noterat irritation. Pausa tills huden har lugnat sig.
            <div className="mt-2">
              <Button size="sm" onClick={() => set({ paused: true })}>
                Pausa Self Tan
              </Button>
            </div>
          </Note>
        </div>
      )}

      <Group className="mb-3">
        <Row label="Använd Self Tan">
          <Toggle label="Använd Self Tan" checked={on} onChange={(v) => set(v ? { enabled: true, paused: false } : { paused: true })} />
        </Row>
        {on && (
          <>
            <div className="px-4 py-3">
              <Segmented
                value={cfg.phase}
                onChange={(phase) => set({ phase })}
                options={[
                  { value: "build", label: "Bygg upp färg" },
                  { value: "maintain", label: "Håll färgen" },
                ]}
              />
              {cfg.phase === "maintain" ? (
                <div className="mt-3">
                  <Weekdays value={cfg.days} onChange={(days) => set({ days })} />
                </div>
              ) : (
                <p className="mt-2 text-[13px] leading-snug text-muted">Varje dag, men bedöm färgen innan du lägger på mer.</p>
              )}
            </div>
            <Row label="Mängd">
              <Stepper value={cfg.drops} unit="droppar" onChange={(drops) => set({ drops })} />
            </Row>
          </>
        )}
      </Group>

      {on && (
        <details className="mb-3 rounded-xl border border-line bg-surface">
          <summary className="flex h-[52px] cursor-pointer list-none items-center justify-between px-4 text-[15px] text-muted [&::-webkit-details-marker]:hidden">
            Fler val
            <Icon name="chevronDown" size={18} className="text-faint" />
          </summary>
          <div className="border-t border-line px-4 pt-4 pb-1">
            <div className="mb-4">
              <span className="mb-1.5 block text-[13px] font-medium text-muted">Helst i</span>
              <Segmented
                value={cfg.preferred}
                onChange={(preferred) => set({ preferred })}
                options={[
                  { value: "morgon", label: "Morgon" },
                  { value: "fixa", label: "Fixa mig" },
                ]}
              />
            </div>
            <Field label="Produkt">
              <Select value={cfg.productId ?? ""} onChange={(e) => set({ productId: e.target.value || undefined })}>
                <option value="">Välj produkt</option>
                {hud.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Blandas med">
              <Select value={cfg.mixProductId ?? ""} onChange={(e) => set({ mixProductId: e.target.value || undefined })}>
                <option value="">Välj produkt</option>
                {hud.filter((p) => !p.medication).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <label className="flex min-h-[48px] items-center justify-between">
              <span className="text-[15px]">Testat på en liten yta</span>
              <Toggle label="Testat på en liten yta" checked={cfg.patchTestDone} onChange={(patchTestDone) => set({ patchTestDone })} />
            </label>
          </div>
        </details>
      )}

      <div className="mb-8">
        <Note>Blanda dropparna i lotion, aldrig direkt på huden och aldrig med bensoylperoxid. Inte på irriterad hud. Self Tan ger inget solskydd.</Note>
      </div>

      {sorted.length > 0 && (
        <Section title="Senaste gångerna">
          <Group>
            {sorted.slice(0, 7).map((l) => (
              <button key={l.id} type="button" onClick={() => setEditing(l)} className="flex min-h-[52px] w-full items-center gap-3 px-4 text-left active:bg-raised">
                <span className="num w-20 text-[14px] text-muted">{fmt(l.date)}</span>
                <span className="flex-1 text-[15px]">{l.drops} droppar</span>
                {(l.irritation ?? 0) >= 2 ? <Badge tone="warn">Irritation</Badge> : l.shade !== undefined ? <span className="text-[13px] text-muted">{["", "För ljus", "Lite ljus", "Lagom", "Lite mörk", "För mörk"][l.shade]}</span> : null}
              </button>
            ))}
          </Group>
        </Section>
      )}

      {meds.length > 0 && (
        <Section title="Behandling">
          <Group>
            {meds.map((m) => (
              <Row key={m.id} label={m.name} hint={m.ownership !== "owned" ? "Markera produkten som ägd först." : undefined}>
                <Toggle label={`Behandling med ${m.name}`} checked={!!m.inTreatment} onChange={(inTreatment) => put<Product>("products", { ...m, inTreatment })} />
              </Row>
            ))}
          </Group>
          <div className="mt-3">
            <Note tone="warn" icon="alert">
              Slå bara på om du behandlar enligt bipacksedeln eller vården. FORM ändrar aldrig hur ofta du behandlar. Sluta och sök vård vid kraftig reaktion.
            </Note>
          </div>
        </Section>
      )}

      {editing && <TanLogSheet key={editing.id} log={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
