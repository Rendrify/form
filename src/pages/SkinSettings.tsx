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
  const last = lastApplication(logs);
  const next = nextPlanned(cfg, logs, today);
  const hud = products.filter((p) => p.category === "hud");
  const recentSkin = skin.filter((s) => s.date >= (last?.date ?? today)).reduce((m, s) => Math.max(m, s.irritation ?? 0), 0);
  const irritated = irritationReported(logs, recentSkin);
  const meds = products.filter((p) => p.medication);
  const sorted = [...logs].sort((a, b) => b.at - a.at);

  return (
    <>
      <a href={href("/")} className="-ml-1 mb-3 inline-flex h-9 items-center gap-0.5 text-[15px] text-muted">
        <Icon name="chevronLeft" size={20} />
        Rutiner
      </a>
      <h1 className="mb-1 text-[32px] font-bold leading-none tracking-[-0.035em]">Hud</h1>
      <p className="mb-6 text-[14px] text-muted">Self Tan och behandling</p>

      <Section title="Self Tan">
        <div className="mb-3 grid grid-cols-3 gap-2">
          {[
            { k: "Senast", v: last ? relDay(last.date, today) : "Aldrig", s: last ? `${last.drops} droppar` : "" },
            { k: "Fas", v: cfg.phase === "build" ? "Uppbyggnad" : "Underhåll", s: cfg.paused ? "Pausad" : "" },
            { k: "Nästa", v: state.kind === "done" ? "Klart i dag" : next ? relDay(next, today) : "–", s: state.kind === "done" ? fmtTime(state.log.at) : next ? ROUTINE_LABEL[cfg.preferred] : "" },
          ].map((x) => (
            <div key={x.k} className="rounded-xl border border-line bg-surface px-3 py-3">
              <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted">{x.k}</div>
              <div className="mt-1 text-[16px] font-semibold">{x.v.charAt(0).toUpperCase() + x.v.slice(1)}</div>
              <div className="num text-[12px] text-muted">{x.s}</div>
            </div>
          ))}
        </div>

        {irritated && !cfg.paused && (
          <div className="mb-3">
            <Note tone="warn" icon="alert">
              Du har noterat irritation. Pausa Self Tan tills huden har lugnat sig, och använd det inte på irriterad eller skadad hud.
              <div className="mt-2">
                <Button size="sm" onClick={() => set({ paused: true })}>
                  Pausa Self Tan
                </Button>
              </div>
            </Note>
          </div>
        )}

        <Group>
          <Row label="Använd Self Tan">
            <Toggle label="Använd Self Tan" checked={cfg.enabled} onChange={(enabled) => set({ enabled })} />
          </Row>
          <Row label="Pausad" hint="Pausa vid irritation. Inget planeras medan det är pausat.">
            <Toggle label="Pausad" checked={cfg.paused} onChange={(paused) => set({ paused })} />
          </Row>
          <div className="px-4 py-3">
            <div className="mb-2 text-[15px]">Fas</div>
            <Segmented
              value={cfg.phase}
              onChange={(phase) => set({ phase })}
              options={[
                { value: "build", label: "Uppbyggnad" },
                { value: "maintain", label: "Underhåll" },
              ]}
            />
            <p className="mt-2 text-[13px] leading-snug text-muted">
              {cfg.phase === "build"
                ? "Bygg nyansen gradvis. Dagligen går bra om huden tål det och förpackningen tillåter, men bedöm färgen innan du lägger på mer. Mängden ökas aldrig automatiskt."
                : "Håll nyansen med appliceringar på de dagar du väljer nedan."}
            </p>
          </div>
          {cfg.phase === "maintain" && (
            <div className="px-4 py-3">
              <div className="mb-2 text-[15px]">Underhållsdagar</div>
              <Weekdays value={cfg.days} onChange={(days) => set({ days })} />
            </div>
          )}
          <Row label="Mängd">
            <Stepper value={cfg.drops} unit="droppar" onChange={(drops) => set({ drops })} />
          </Row>
          <div className="px-4 py-3">
            <div className="mb-2 text-[15px]">Helst i</div>
            <Segmented
              value={cfg.preferred}
              onChange={(preferred) => set({ preferred })}
              options={[
                { value: "morgon", label: "Morgon" },
                { value: "fixa", label: "Fixa mig" },
              ]}
            />
            <p className="mt-2 text-[13px] text-muted">Finns också i den andra rutinen om det inte är gjort, men aldrig två gånger samma dag.</p>
          </div>
          <div className="px-4 py-3">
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
          </div>
          <Row label="Testat på en liten yta">
            <Toggle label="Testat på en liten yta" checked={cfg.patchTestDone} onChange={(patchTestDone) => set({ patchTestDone })} />
          </Row>
        </Group>

        <div className="mt-3 space-y-2">
          <Note>Blanda dropparna med lotion, aldrig direkt på huden. Undvik ögonbryn, hårfäste, läppar och området runt ögonen. Tvätta händerna efteråt.</Note>
          <Note>Blanda aldrig dropparna med bensoylperoxid eller andra starka aktiva ingredienser, och lägg dem inte i samma applicering. Använd inte på skadad eller irriterad hud.</Note>
          <Note>Self Tan ger inget solskydd. FORM uppmuntrar inte till solning. Följ förpackningen om den säger något annat än FORM.</Note>
        </div>
      </Section>

      {sorted.length > 0 && (
        <Section title="Appliceringar">
          <Group>
            {sorted.slice(0, 30).map((l) => (
              <button key={l.id} type="button" onClick={() => setEditing(l)} className="flex min-h-[54px] w-full items-center gap-3 px-4 text-left active:bg-raised">
                <span className="num w-20 text-[14px] text-muted">{fmt(l.date)}</span>
                <span className="flex-1 text-[15px]">{l.drops} droppar</span>
                {l.shade !== undefined && <Badge>{["", "För ljus", "Lite ljus", "Lagom", "Lite mörk", "För mörk"][l.shade]}</Badge>}
                {(l.irritation ?? 0) >= 2 && <Badge tone="warn">Irritation</Badge>}
                <Icon name="chevronRight" size={16} className="text-faint" />
              </button>
            ))}
          </Group>
        </Section>
      )}

      <Section title="Behandling">
        {meds.length === 0 ? (
          <p className="text-[14px] text-muted">Inga läkemedel i produktlistan. Markera en produkt som läkemedel för att kunna följa en behandling.</p>
        ) : (
          <>
            <Group>
              {meds.map((m) => (
                <Row key={m.id} label={m.name} hint={m.ownership !== "owned" ? "Markera produkten som ägd först." : "Slå på bara om du använder den mot akne, enligt bipacksedeln eller vårdens instruktioner."}>
                  <Toggle label={`Behandling med ${m.name}`} checked={!!m.inTreatment} onChange={(inTreatment) => put<Product>("products", { ...m, inTreatment })} />
                </Row>
              ))}
            </Group>
            <div className="mt-3 space-y-2">
              <Note tone="warn" icon="alert">
                FORM ändrar aldrig hur ofta du behandlar. Vid tydlig irritation, kontakta apotek eller vården. Vid kraftig reaktion som svullnad eller blåsor: sluta använda produkten och sök vård.
              </Note>
              <Note>När en behandling är aktiv föreslår kvällsrutinen en mild rengöring utan exfolierande syror i stället för produkter som kan irritera.</Note>
            </div>
          </>
        )}
      </Section>

      {editing && <TanLogSheet key={editing.id} log={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
