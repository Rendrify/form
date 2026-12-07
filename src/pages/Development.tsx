import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { HeaderActions } from "@/components/Shell";
import { AddButton, Badge, Button, Chips, EmptyState, Field, Group, Loading, Note, PageHeader, Scale, Section, Segmented, Select, Sheet, TextArea, TextInput, buttonClass, confirmAction, toast } from "@/components/ui";
import { capitalize, decimal, diffDays, fmt, fmtTime } from "@/lib/dates";
import { put, remove, uid } from "@/lib/db";
import { resizeImage } from "@/lib/files";
import { saveSettings, useCollection, usePhotoData, usePresets, useSettings, useToday } from "@/lib/hooks";
import { insights, lateRating, mean } from "@/lib/insights";
import { navigate } from "@/lib/router";
import {
  CHECKPOINT_LABEL,
  CHECKPOINTS,
  HAIR_METRIC_LABEL,
  HAIR_METRICS,
  PHOTO_AREA_LABEL,
  PHOTO_AREAS,
  type CheckpointKey,
  type HairLog,
  type HairRatings,
  type Photo,
  type PhotoArea,
  type Product,
  type SkinLog,
} from "@/lib/types";

type Tab = "har" | "hud" | "foton" | "insikter";
const TABS: { value: Tab; label: string }[] = [
  { value: "har", label: "Hår" },
  { value: "hud", label: "Hud" },
  { value: "foton", label: "Foton" },
  { value: "insikter", label: "Insikter" },
];

export function Development({ tab }: { tab?: string }) {
  const active = (TABS.some((t) => t.value === tab) ? tab : "har") as Tab;
  return (
    <>
      <PageHeader title="Utveckling" eyebrow="Vad som faktiskt fungerar" action={<HeaderActions />} />
      <Segmented value={active} onChange={(t) => navigate(`/utveckling/${t}`, true)} options={TABS} className="mb-6" />
      {active === "har" && <HairTab />}
      {active === "hud" && <SkinTab />}
      {active === "foton" && <PhotosTab />}
      {active === "insikter" && <InsightsTab />}
    </>
  );
}

// ---------------------------------------------------------------------------
// Hår
// ---------------------------------------------------------------------------

function ratingLine(r?: HairRatings) {
  if (!r) return "";
  return HAIR_METRICS.filter((m) => typeof r[m] === "number")
    .map((m) => `${HAIR_METRIC_LABEL[m]} ${r[m]}`)
    .join(" · ");
}

function HairTab() {
  const logs = useCollection<HairLog>("hairLogs");
  const presets = usePresets();
  const today = useToday();
  const [editing, setEditing] = useState<HairLog | null>(null);
  if (!logs) return <Loading />;
  const sorted = [...logs].sort((a, b) => b.startedAt - a.startedAt);

  // Averages per preset, from the latest checkpoint of each test.
  const table = presets
    .map((p) => {
      const ls = logs.filter((l) => l.preset === p.id);
      const avg = (m: (typeof HAIR_METRICS)[number]) => {
        const xs = ls.map((l) => lateRating(l, m, ["h8", "h4", "h0"])).filter((x): x is number => x !== undefined);
        return xs.length ? mean(xs) : null;
      };
      return { p, n: ls.length, avg: Object.fromEntries(HAIR_METRICS.map((m) => [m, avg(m)])) as Record<string, number | null> };
    })
    .filter((r) => r.n > 0);

  const start = () =>
    setEditing({ id: uid(), date: today, startedAt: Date.now(), preset: presets[0]?.id ?? "", presetName: presets[0]?.name ?? "", products: [], technique: "", checkpoints: {}, notes: "" });

  return (
    <>
      <Button variant="primary" block className="mb-3 h-12" onClick={start}>
        <Icon name="plus" size={16} />
        Nytt hårtest
      </Button>
      <p className="mb-6 text-[13px] leading-snug text-muted">Betygsätt direkt, och gärna igen efter 4 och 8 timmar. Ändra helst en sak i taget mellan testen, så går det att se vad som gjorde skillnaden.</p>

      {table.length > 0 && (
        <Section title="Jämförelse">
          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-muted">
                  <th className="px-3 py-2.5 font-medium">Variant</th>
                  {HAIR_METRICS.map((m) => (
                    <th key={m} className="px-1.5 py-2.5 text-center font-medium">
                      {HAIR_METRIC_LABEL[m].split(" ")[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {table.map((r) => (
                  <tr key={r.p.id}>
                    <td className="px-3 py-2.5">
                      {r.p.name}
                      <span className="num block text-[11px] text-muted">{r.n} test</span>
                    </td>
                    {HAIR_METRICS.map((m) => (
                      <td key={m} className="num px-1.5 text-center">
                        {r.avg[m] === null ? "–" : decimal(r.avg[m]!)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[12px] text-muted">Snitt av det senaste betyget i varje test, 1–5. Flottighet: lägre är bättre. Med färre än 3 test per variant säger snittet lite.</p>
        </Section>
      )}

      {sorted.length === 0 ? (
        <EmptyState art="hair" title="Inga hårtest än" body="Logga variant, produkter och betyg för att se vad som håller bäst." />
      ) : (
        <Section title="Test">
          <Group>
            {sorted.map((l) => {
              const latest = CHECKPOINTS.filter((k) => l.checkpoints[k]).pop();
              return (
                <button key={l.id} type="button" onClick={() => setEditing(l)} className="flex min-h-[64px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-raised">
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px]">
                      {l.presetName || "Fritt"} <span className="text-muted">· {fmt(l.date)}</span>
                    </div>
                    <div className="truncate text-[13px] text-muted">{latest ? `${CHECKPOINT_LABEL[latest]}: ${ratingLine(l.checkpoints[latest])}` : "Inte betygsatt"}</div>
                  </div>
                  {!l.checkpoints.h8 && diffDays(today, l.date) <= 1 && <Badge tone="accent">{l.checkpoints.h4 ? "8 h kvar" : "4 h kvar"}</Badge>}
                  <Icon name="chevronRight" size={16} className="text-faint" />
                </button>
              );
            })}
          </Group>
        </Section>
      )}
      {editing && <HairLogSheet key={editing.id} log={editing} isNew={!logs.some((l) => l.id === editing.id)} onClose={() => setEditing(null)} />}
    </>
  );
}

function HairLogSheet({ log, isNew, onClose }: { log: HairLog; isNew: boolean; onClose: () => void }) {
  const presets = usePresets();
  const products = (useCollection<Product>("products") ?? []).filter((p) => p.category === "har" && !p.tool && p.ownership === "owned");
  const [d, setD] = useState(log);
  const firstOpen = CHECKPOINTS.find((k) => !log.checkpoints[k]) ?? "h8";
  const [cp, setCp] = useState<CheckpointKey>(isNew ? "h0" : firstOpen);
  const set = (patch: Partial<HairLog>) => setD({ ...d, ...patch });
  const ratings = d.checkpoints[cp] ?? { at: Date.now() };
  const rate = (m: (typeof HAIR_METRICS)[number], v: number) => set({ checkpoints: { ...d.checkpoints, [cp]: { ...ratings, [m]: v, at: ratings.at || Date.now() } } });
  const toggleProduct = (id: string) =>
    set({ products: d.products.some((p) => p.productId === id) ? d.products.filter((p) => p.productId !== id) : [...d.products, { productId: id, quantity: products.find((p) => p.id === id)?.quantity ?? "" }] });

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? "Nytt hårtest" : `Hårtest ${fmt(log.date)}`}
      footer={
        <>
          {!isNew && (
            <Button
              variant="danger"
              aria-label="Ta bort testet"
              onClick={async () => {
                if (await confirmAction({ title: "Ta bort testet?", confirmLabel: "Ta bort", danger: true })) {
                  await remove("hairLogs", log.id);
                  onClose();
                }
              }}
            >
              <Icon name="trash" size={16} />
            </Button>
          )}
          <Button
            variant="primary"
            block
            onClick={async () => {
              await put<HairLog>("hairLogs", d);
              onClose();
            }}
          >
            Spara
          </Button>
        </>
      }
    >
      <Field label="Variant">
        <Select
          value={d.preset}
          onChange={(e) => {
            const p = presets.find((x) => x.id === e.target.value);
            set({ preset: e.target.value, presetName: p?.name ?? "Fritt" });
          }}
        >
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.id} · {p.name}
            </option>
          ))}
          <option value="">Fritt</option>
        </Select>
      </Field>

      <div className="mb-4">
        <span className="mb-1.5 block text-[13px] font-medium text-muted">Produkter</span>
        <div className="flex flex-wrap gap-1.5">
          {products.map((p) => {
            const on = d.products.some((x) => x.productId === p.id);
            return (
              <button key={p.id} type="button" aria-pressed={on} onClick={() => toggleProduct(p.id)} className={`h-9 rounded-full border px-3 text-[13px] ${on ? "border-fg bg-fg text-bg" : "border-line text-muted"}`}>
                {p.name}
              </button>
            );
          })}
        </div>
        {d.products.map((u) => (
          <div key={u.productId} className="mt-2 grid grid-cols-[1fr_140px] items-center gap-2">
            <span className="truncate text-[14px]">{products.find((p) => p.id === u.productId)?.name ?? "Produkt"}</span>
            <TextInput aria-label="Mängd" placeholder="Mängd" value={u.quantity} onChange={(e) => set({ products: d.products.map((x) => (x.productId === u.productId ? { ...x, quantity: e.target.value } : x)) })} />
          </div>
        ))}
      </div>

      <Field label="Teknik">
        <TextInput value={d.technique} onChange={(e) => set({ technique: e.target.value })} placeholder="T.ex. rundborste i fronten, medelvärme" />
      </Field>

      <Segmented value={cp} onChange={setCp} options={CHECKPOINTS.map((k) => ({ value: k, label: CHECKPOINT_LABEL[k] }))} className="mb-4" />
      {HAIR_METRICS.map((m) => (
        <Scale key={m} label={HAIR_METRIC_LABEL[m]} value={ratings[m] ?? 0} low={m === "greasiness" ? "inte alls" : "lite"} high={m === "greasiness" ? "mycket" : "mycket"} onChange={(v) => rate(m, v)} />
      ))}
      {d.checkpoints[cp] && <p className="-mt-2 mb-4 text-[12px] text-muted">Betygsatt {fmtTime(d.checkpoints[cp]!.at)}</p>}

      <Field label="Anteckning">
        <TextArea value={d.notes} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Hud
// ---------------------------------------------------------------------------

const SKIN_FIELDS = [
  { key: "redness", label: "Rodnad" },
  { key: "dryness", label: "Torrhet" },
  { key: "irritation", label: "Irritation" },
  { key: "acne", label: "Akne" },
] as const;

function SkinTab() {
  const logs = useCollection<SkinLog>("skinLogs");
  const today = useToday();
  const [editing, setEditing] = useState<SkinLog | null>(null);
  if (!logs) return <Loading />;
  const sorted = [...logs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const existing = logs.find((l) => l.date === today);

  return (
    <>
      <Button variant="primary" block className="mb-3 h-12" onClick={() => setEditing(existing ?? { id: uid(), date: today, productIds: [], notes: "", createdAt: Date.now() })}>
        <Icon name={existing ? "edit" : "plus"} size={16} />
        {existing ? "Ändra dagens anteckning" : "Logga huden i dag"}
      </Button>
      <p className="mb-6 text-[13px] leading-snug text-muted">Allt är valfritt, fyll bara i det du vill följa. FORM ställer inga diagnoser. Kontakta apotek eller vården om något håller i sig eller oroar dig.</p>

      {sorted.length === 0 ? (
        <EmptyState art="skin" title="Inga hudanteckningar än" body="Rodnad, torrhet, irritation, akne och Self Tan-nyans, från 0 till 5." />
      ) : (
        <Group>
          {sorted.map((l) => (
            <button key={l.id} type="button" onClick={() => setEditing(l)} className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2 text-left active:bg-raised">
              <span className="num w-16 shrink-0 text-[14px] text-muted">{fmt(l.date)}</span>
              <span className="min-w-0 flex-1 truncate text-[14px]">
                {SKIN_FIELDS.filter((f) => l[f.key] !== undefined)
                  .map((f) => `${f.label} ${l[f.key]}`)
                  .join(" · ") || l.notes || "Anteckning"}
              </span>
              <Icon name="chevronRight" size={16} className="text-faint" />
            </button>
          ))}
        </Group>
      )}
      {editing && <SkinLogSheet key={editing.id} log={editing} isNew={!logs.some((l) => l.id === editing.id)} onClose={() => setEditing(null)} />}
    </>
  );
}

function SkinLogSheet({ log, isNew, onClose }: { log: SkinLog; isNew: boolean; onClose: () => void }) {
  const products = (useCollection<Product>("products") ?? []).filter((p) => p.category === "hud" && p.ownership === "owned");
  const [d, setD] = useState(log);
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Hud ${fmt(log.date)}`}
      footer={
        <>
          {!isNew && (
            <Button
              variant="danger"
              aria-label="Ta bort anteckningen"
              onClick={async () => {
                if (await confirmAction({ title: "Ta bort anteckningen?", confirmLabel: "Ta bort", danger: true })) {
                  await remove("skinLogs", log.id);
                  onClose();
                }
              }}
            >
              <Icon name="trash" size={16} />
            </Button>
          )}
          <Button
            variant="primary"
            block
            onClick={async () => {
              await put<SkinLog>("skinLogs", d);
              onClose();
            }}
          >
            Spara
          </Button>
        </>
      }
    >
      {SKIN_FIELDS.map((f) => (
        <Scale key={f.key} label={f.label} min={0} max={5} value={d[f.key] ?? -1} low="ingen" high="mycket" onChange={(v) => setD({ ...d, [f.key]: v })} />
      ))}
      <Scale label="Self Tan-nyans" value={d.shade ?? 0} low="för ljus" high="för mörk" onChange={(shade) => setD({ ...d, shade })} />
      {products.length > 0 && (
        <div className="mb-4">
          <span className="mb-1.5 block text-[13px] font-medium text-muted">Produkter i dag</span>
          <div className="flex flex-wrap gap-1.5">
            {products.map((p) => {
              const on = d.productIds.includes(p.id);
              return (
                <button key={p.id} type="button" aria-pressed={on} onClick={() => setD({ ...d, productIds: on ? d.productIds.filter((x) => x !== p.id) : [...d.productIds, p.id] })} className={`h-9 rounded-full border px-3 text-[13px] ${on ? "border-fg bg-fg text-bg" : "border-line text-muted"}`}>
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <Field label="Anteckning">
        <TextArea value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} />
      </Field>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Foton
// ---------------------------------------------------------------------------

type PhotoView = "tidslinje" | "jamfor" | "forebilder";

function PhotosTab() {
  const photos = useCollection<Photo>("photos");
  const today = useToday();
  const [view, setView] = useState<PhotoView>("tidslinje");
  const [area, setArea] = useState<"alla" | PhotoArea>("alla");
  const [adding, setAdding] = useState<Photo["kind"] | null>(null);
  const [viewing, setViewing] = useState<Photo | null>(null);
  const [left, setLeft] = useState<string | null>(null);
  const [right, setRight] = useState<string | null>(null);
  const [picking, setPicking] = useState<"left" | "right" | null>(null);
  const sorted = useMemo(() => [...(photos ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [photos]);
  if (!photos) return <Loading />;

  const progress = sorted.filter((p) => p.kind === "progress");
  const list = (view === "forebilder" ? sorted.filter((p) => p.kind === "reference") : progress).filter((p) => area === "alla" || p.area === area);
  const lastProgress = progress[0];
  const weekly = !lastProgress || diffDays(today, lastProgress.date) >= 7;
  const byId = (id: string | null) => photos.find((p) => p.id === id) ?? null;
  const leftPhoto = byId(left) ?? (progress.length > 1 ? progress[progress.length - 1] : null);
  const rightPhoto = byId(right) ?? progress[0] ?? null;

  const months: { key: string; label: string; items: Photo[] }[] = [];
  for (const p of list) {
    const key = p.date.slice(0, 7);
    let g = months.find((m) => m.key === key);
    if (!g) months.push((g = { key, label: capitalize(fmt(p.date, { month: "long", year: "numeric" })), items: [] }));
    g.items.push(p);
  }

  return (
    <>
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: "tidslinje", label: "Tidslinje" },
          { value: "jamfor", label: "Jämför" },
          { value: "forebilder", label: "Förebilder" },
        ]}
        className="mb-4"
      />

      {view !== "jamfor" && (
        <>
          <div className="mb-4">
            <Chips value={area} onChange={setArea} options={["alla", ...PHOTO_AREAS] as ("alla" | PhotoArea)[]} label={(a) => (a === "alla" ? "Alla" : PHOTO_AREA_LABEL[a])} />
          </div>
          {view === "tidslinje" && weekly && (
            <div className="mb-4">
              <Note icon="camera">
                {lastProgress ? `Senaste fotot är från ${fmt(lastProgress.date)}. Dags för veckans foto?` : "Ta ett första foto att jämföra med."} Samma ljus, samma avstånd och samma vinkel varje gång, gärna vid ett fönster med kameran i ögonhöjd.
              </Note>
            </div>
          )}
          <Button variant="primary" block className="mb-5 h-12" onClick={() => setAdding(view === "forebilder" ? "reference" : "progress")}>
            <Icon name="camera" size={17} />
            {view === "forebilder" ? "Lägg till förebild" : "Lägg till foto"}
          </Button>
          {list.length === 0 ? (
            <EmptyState art="photos" title={view === "forebilder" ? "Inga förebilder" : "Inga foton"} body="Foton sparas bara på den här enheten och laddas aldrig upp." />
          ) : (
            months.map((m) => (
              <section key={m.key} className="mb-6">
                <h2 className="mb-2 text-[11px] font-medium uppercase tracking-[0.09em] text-muted">{m.label}</h2>
                <div className="grid grid-cols-3 gap-1">
                  {m.items.map((p) => (
                    <button key={p.id} type="button" onClick={() => setViewing(p)} className="relative aspect-[3/4] overflow-hidden rounded-md bg-raised" aria-label={`${PHOTO_AREA_LABEL[p.area]}, ${fmt(p.date)}`}>
                      <img src={p.thumb} alt="" className="h-full w-full object-cover" />
                      <span className="num absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-1 text-left text-[10px] text-white">{fmt(p.date)}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))
          )}
        </>
      )}

      {view === "jamfor" &&
        (photos.length < 2 ? (
          <EmptyState art="photos" title="Lägg till två foton att jämföra" action={<AddButton label="Lägg till foto" onClick={() => setAdding("progress")} />} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              <Slot photo={leftPhoto} label="Före" onPick={() => setPicking("left")} />
              <Slot photo={rightPhoto} label="Efter" onPick={() => setPicking("right")} />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="num text-[13px] text-muted">{leftPhoto && rightPhoto ? `${Math.abs(diffDays(rightPhoto.date, leftPhoto.date))} dagar emellan` : "Välj ett foto för varje sida"}</span>
              <Button
                size="sm"
                onClick={() => {
                  setLeft(rightPhoto?.id ?? null);
                  setRight(leftPhoto?.id ?? null);
                }}
              >
                <Icon name="swap" size={15} />
                Byt plats
              </Button>
            </div>
          </>
        ))}

      {adding && <AddPhotoSheet kind={adding} today={today} onClose={() => setAdding(null)} />}
      {viewing && <ViewPhotoSheet key={viewing.id} photo={viewing} onClose={() => setViewing(null)} />}
      <Sheet open={picking !== null} onClose={() => setPicking(null)} title="Välj foto">
        <div className="grid grid-cols-3 gap-1">
          {sorted.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                (picking === "left" ? setLeft : setRight)(p.id);
                setPicking(null);
              }}
              className="relative aspect-[3/4] overflow-hidden rounded-md bg-raised"
              aria-label={`${PHOTO_AREA_LABEL[p.area]}, ${fmt(p.date)}`}
            >
              <img src={p.thumb} alt="" className="h-full w-full object-cover" />
              <span className="num absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-1 text-left text-[10px] text-white">{p.kind === "reference" ? "Förebild" : fmt(p.date)}</span>
            </button>
          ))}
        </div>
      </Sheet>
    </>
  );
}

function Slot({ photo, label, onPick }: { photo: Photo | null; label: string; onPick: () => void }) {
  const full = usePhotoData(photo?.id);
  return (
    <button type="button" onClick={onPick} className="block text-left" aria-label={`${label}: välj foto`}>
      <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-md border border-line bg-surface">
        {photo ? <img src={full ?? photo.thumb} alt="" className="h-full w-full object-cover" /> : <Icon name="plus" size={22} className="text-faint" />}
      </div>
      <div className="mt-2 text-[11px] font-medium uppercase tracking-[0.09em] text-muted">{label}</div>
      <div className="num text-[13px]">{photo ? (photo.kind === "reference" ? "Förebild" : fmt(photo.date, { day: "numeric", month: "short", year: "numeric" })) : "Välj"}</div>
    </button>
  );
}

function AddPhotoSheet({ kind, today, onClose }: { kind: Photo["kind"]; today: string; onClose: () => void }) {
  const [meta, setMeta] = useState({ kind, area: "har" as PhotoArea, date: today, note: "" });
  const [busy, setBusy] = useState(false);

  const pick = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const full = await resizeImage(file, 1600, 0.85);
      const thumb = await resizeImage(file, 360, 0.75);
      const id = uid();
      await put("photoData", { id, data: full.data });
      await put<Photo>("photos", { id, ...meta, thumb: thumb.data, width: full.width, height: full.height, createdAt: Date.now() });
      toast("Fotot är sparat på enheten");
      onClose();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title={kind === "reference" ? "Ny förebild" : "Nytt foto"}>
      <Segmented
        value={meta.kind}
        onChange={(k) => setMeta({ ...meta, kind: k })}
        options={[
          { value: "progress", label: "Framsteg" },
          { value: "reference", label: "Förebild" },
        ]}
        className="mb-4"
      />
      <div className="grid grid-cols-2 gap-2">
        <Field label="Område">
          <Select value={meta.area} onChange={(e) => setMeta({ ...meta, area: e.target.value as PhotoArea })}>
            {PHOTO_AREAS.map((a) => (
              <option key={a} value={a}>
                {PHOTO_AREA_LABEL[a]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Datum">
          <TextInput type="date" value={meta.date} max={today} onChange={(e) => setMeta({ ...meta, date: e.target.value || today })} />
        </Field>
      </div>
      <Field label="Anteckning">
        <TextInput value={meta.note} onChange={(e) => setMeta({ ...meta, note: e.target.value })} />
      </Field>
      <label role="button" className={`${buttonClass("primary", "md", true)} h-12`}>
        <Icon name="camera" size={18} />
        {busy ? "Sparar" : "Välj eller ta foto"}
        <input type="file" accept="image/*" className="sr-only" aria-label="Välj foto" disabled={busy} onChange={(e) => pick(e.target)} />
      </label>
      <p className="mt-3 text-[12px] text-muted">Bilden förminskas och platsdata tas bort innan den sparas. Den lämnar aldrig enheten.</p>
    </Sheet>
  );
}

function ViewPhotoSheet({ photo, onClose }: { photo: Photo; onClose: () => void }) {
  const full = usePhotoData(photo.id);
  return (
    <Sheet
      open
      onClose={onClose}
      title={`${PHOTO_AREA_LABEL[photo.area]} · ${fmt(photo.date, { day: "numeric", month: "long", year: "numeric" })}`}
      footer={
        <Button
          variant="danger"
          block
          onClick={async () => {
            if (await confirmAction({ title: "Radera fotot?", body: "Det går inte att ångra.", confirmLabel: "Radera", danger: true })) {
              await remove("photos", photo.id);
              await remove("photoData", photo.id);
              onClose();
            }
          }}
        >
          <Icon name="trash" size={16} />
          Radera foto
        </Button>
      }
    >
      <img src={full ?? photo.thumb} alt="" className="w-full rounded-md" />
      {photo.note && <p className="mt-3 text-[14px]">{photo.note}</p>}
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Insikter
// ---------------------------------------------------------------------------

function InsightsTab() {
  const hairLogs = useCollection<HairLog>("hairLogs");
  const skinLogs = useCollection<SkinLog>("skinLogs");
  const products = useCollection<Product>("products");
  const presets = usePresets();
  const settings = useSettings();
  if (!hairLogs || !skinLogs || !products) return <Loading />;
  const list = insights({ hairLogs, skinLogs, products, presets, defaultPreset: settings.defaultPreset });

  return (
    <>
      <p className="mb-5 text-[13px] leading-snug text-muted">Räknas ut på enheten från dina egna loggar. FORM visar bara något när det finns tillräckligt med data, och ändrar aldrig en rutin utan att du godkänner det.</p>
      {(["har", "hud"] as const).map((area) => (
        <Section key={area} title={area === "har" ? "Hår" : "Hud"}>
          <div className="space-y-2">
            {list
              .filter((i) => i.area === area)
              .map((i) => (
                <div key={i.id} className="rounded-xl border border-line bg-surface p-4">
                  <div className="mb-1.5 flex items-start justify-between gap-3">
                    <h3 className="text-[15px] font-semibold leading-snug">{i.title}</h3>
                    <Badge tone={i.status === "finding" ? "accent" : "muted"}>{i.status === "finding" ? "Samband" : i.status === "no-difference" ? "Ingen skillnad" : "För lite data"}</Badge>
                  </div>
                  <p className="text-[14px] leading-relaxed text-muted">{i.text}</p>
                  {i.suggestion && (
                    <Button
                      size="sm"
                      className="mt-3"
                      onClick={async () => {
                        if (await confirmAction({ title: i.suggestion!.label + "?", body: "Fixa mig börjar med den varianten. Du kan byta tillbaka när som helst.", confirmLabel: "Godkänn" })) {
                          await saveSettings(settings, { defaultPreset: i.suggestion!.preset });
                          toast("Ändrat");
                        }
                      }}
                    >
                      {i.suggestion.label}
                    </Button>
                  )}
                </div>
              ))}
          </div>
        </Section>
      ))}
    </>
  );
}
