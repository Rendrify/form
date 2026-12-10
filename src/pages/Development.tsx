import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { HeaderActions } from "@/components/Shell";
import { Badge, Button, EmptyState, Field, Group, Loading, PageHeader, Scale, Segmented, Select, Sheet, TextArea, buttonClass, confirmAction, toast } from "@/components/ui";
import { capitalize, decimal, fmt } from "@/lib/dates";
import { put, remove, uid } from "@/lib/db";
import { resizeImage } from "@/lib/files";
import { saveSettings, useCollection, usePhotoData, usePresets, useSettings, useToday } from "@/lib/hooks";
import { insights, lateRating, mean } from "@/lib/insights";
import { navigate } from "@/lib/router";
import { CHECKPOINT_LABEL, CHECKPOINTS, HAIR_METRIC_LABEL, type CheckpointKey, type HairLog, type HairRatings, type Photo, type Product, type SkinLog, type Task } from "@/lib/types";

type Tab = "har" | "hud" | "foton";
const TABS: { value: Tab; label: string }[] = [
  { value: "har", label: "Hår" },
  { value: "hud", label: "Hud" },
  { value: "foton", label: "Foton" },
];

export function Development({ tab }: { tab?: string }) {
  const active = (TABS.some((t) => t.value === tab) ? tab : "har") as Tab;
  return (
    <>
      <PageHeader title="Utveckling" action={<HeaderActions />} />
      <Segmented value={active} onChange={(t) => navigate(`/utveckling/${t}`, true)} options={TABS} className="mb-6" />
      {active === "har" && <HairTab />}
      {active === "hud" && <SkinTab />}
      {active === "foton" && <PhotosTab />}
    </>
  );
}

/** What the logs show so far. Only real findings, and only as correlations. */
function Findings({ area }: { area: "har" | "hud" }) {
  const hairLogs = useCollection<HairLog>("hairLogs");
  const skinLogs = useCollection<SkinLog>("skinLogs");
  const products = useCollection<Product>("products");
  const presets = usePresets();
  const settings = useSettings();
  if (!hairLogs || !skinLogs || !products) return null;
  const list = insights({ hairLogs, skinLogs, products, presets, defaultPreset: settings.defaultPreset }).filter((i) => i.area === area && i.status === "finding");
  if (!list.length) return null;
  return (
    <div className="mb-6 space-y-2">
      {list.map((i) => (
        <div key={i.id} className="rounded-xl border border-line bg-surface p-4">
          <h3 className="mb-1 text-[15px] font-semibold leading-snug">{i.title}</h3>
          <p className="text-[14px] leading-relaxed text-muted">{i.text}</p>
          {i.suggestion && (
            <Button
              size="sm"
              className="mt-3"
              onClick={async () => {
                if (await confirmAction({ title: i.suggestion!.label + "?", body: "Du kan byta tillbaka när som helst.", confirmLabel: "Godkänn" })) {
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
  );
}

// ---------------------------------------------------------------------------
// Hår
// ---------------------------------------------------------------------------

/** The three ratings asked for. Older logs may hold more; they are kept. */
const SHOWN = ["volume", "hold", "greasiness"] as const;

function ratingLine(r?: HairRatings) {
  if (!r) return "";
  return SHOWN.filter((m) => typeof r[m] === "number")
    .map((m) => `${HAIR_METRIC_LABEL[m]} ${r[m]}`)
    .join(" · ");
}

function HairTab() {
  const logs = useCollection<HairLog>("hairLogs");
  const presets = usePresets();
  const today = useToday();
  const settings = useSettings();
  const [editing, setEditing] = useState<HairLog | null>(null);
  if (!logs) return <Loading />;
  const sorted = [...logs].sort((a, b) => b.startedAt - a.startedAt);

  // Averages per style, from the latest rating of each test.
  const table = presets
    .map((p) => {
      const ls = logs.filter((l) => l.preset === p.id);
      const avg = (m: (typeof SHOWN)[number]) => {
        const xs = ls.map((l) => lateRating(l, m, ["h8", "h4", "h0"])).filter((x): x is number => x !== undefined);
        return xs.length ? mean(xs) : null;
      };
      return { p, n: ls.length, avg: Object.fromEntries(SHOWN.map((m) => [m, avg(m)])) as Record<string, number | null> };
    })
    .filter((r) => r.n > 0);

  const start = () =>
    setEditing({ id: uid(), date: today, startedAt: Date.now(), preset: settings.defaultPreset || presets[0]?.id || "", presetName: presets.find((p) => p.id === settings.defaultPreset)?.name ?? presets[0]?.name ?? "", products: [], technique: "", checkpoints: {}, notes: "" });

  return (
    <>
      <Findings area="har" />
      <Button variant="primary" block className="mb-6 h-12" onClick={start}>
        <Icon name="plus" size={16} />
        Betygsätt håret
      </Button>

      {table.length > 0 && (
        <div className="mb-6 overflow-hidden rounded-xl border border-line bg-surface">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="text-left text-[12px] text-muted">
                <th className="px-4 py-2.5 font-medium">Snitt</th>
                {SHOWN.map((m) => (
                  <th key={m} className="px-1.5 py-2.5 text-center font-medium">
                    {HAIR_METRIC_LABEL[m]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {table.map((r) => (
                <tr key={r.p.id}>
                  <td className="px-4 py-3">{r.p.name}</td>
                  {SHOWN.map((m) => (
                    <td key={m} className="num px-1.5 text-center">
                      {r.avg[m] === null ? "–" : decimal(r.avg[m]!)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sorted.length === 0 ? (
        <EmptyState art="hair" title="Inga betyg än" body="Betygsätt håret när du har fixat det, och igen senare på dagen. Då ser du vilken stil som håller bäst." />
      ) : (
        <Group>
          {sorted.map((l) => {
            const latest = CHECKPOINTS.filter((k) => l.checkpoints[k]).pop();
            return (
              <button key={l.id} type="button" onClick={() => setEditing(l)} className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-raised">
                <div className="min-w-0 flex-1">
                  <div className="text-[15px]">
                    {l.presetName || "Fritt"} <span className="text-muted">· {fmt(l.date)}</span>
                  </div>
                  <div className="truncate text-[13px] text-muted">{latest ? ratingLine(l.checkpoints[latest]) : "Inte betygsatt"}</div>
                </div>
                {!l.checkpoints.h8 && l.date === today && <Badge tone="accent">Betygsätt igen</Badge>}
              </button>
            );
          })}
        </Group>
      )}
      {editing && <HairLogSheet key={editing.id} log={editing} isNew={!logs.some((l) => l.id === editing.id)} onClose={() => setEditing(null)} />}
    </>
  );
}

function HairLogSheet({ log, isNew, onClose }: { log: HairLog; isNew: boolean; onClose: () => void }) {
  const presets = usePresets();
  const tasks = useCollection<Task>("tasks") ?? [];
  const [d, setD] = useState(log);
  const firstOpen = CHECKPOINTS.find((k) => !log.checkpoints[k]) ?? "h8";
  const [cp, setCp] = useState<CheckpointKey>(isNew ? "h0" : firstOpen);
  const set = (patch: Partial<HairLog>) => setD({ ...d, ...patch });
  const ratings = d.checkpoints[cp] ?? { at: Date.now() };
  const rate = (m: (typeof SHOWN)[number], v: number) => set({ checkpoints: { ...d.checkpoints, [cp]: { ...ratings, [m]: v, at: ratings.at || Date.now() } } });

  // The products come from the style's steps in Fixa mig, so they need not be picked by hand.
  const productsOf = (preset: string) => {
    const seen = new Set<string>();
    return tasks
      .filter((t) => t.routine === "fixa" && t.category === "har" && t.enabled && t.productId && (!t.presets || t.presets.includes(preset)))
      .filter((t) => !seen.has(t.productId!) && seen.add(t.productId!))
      .map((t) => ({ productId: t.productId!, quantity: t.presetQuantity?.[preset] ?? t.quantity }));
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? "Betygsätt håret" : `Håret ${fmt(log.date)}`}
      footer={
        <>
          {!isNew && (
            <Button
              variant="danger"
              aria-label="Ta bort"
              onClick={async () => {
                if (await confirmAction({ title: "Ta bort betyget?", confirmLabel: "Ta bort", danger: true })) {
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
              await put<HairLog>("hairLogs", isNew && d.preset ? { ...d, products: productsOf(d.preset) } : d);
              onClose();
            }}
          >
            Spara
          </Button>
        </>
      }
    >
      {presets.length > 0 && (
        <Field label="Stil">
          <Select
            value={d.preset}
            onChange={(e) => {
              const p = presets.find((x) => x.id === e.target.value);
              set({ preset: e.target.value, presetName: p?.name ?? "Fritt" });
            }}
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            <option value="">Annan</option>
          </Select>
        </Field>
      )}

      <Segmented value={cp} onChange={setCp} options={CHECKPOINTS.map((k) => ({ value: k, label: CHECKPOINT_LABEL[k] }))} className="mb-5" />
      {SHOWN.map((m) => (
        <Scale key={m} label={HAIR_METRIC_LABEL[m]} value={ratings[m] ?? 0} low={m === "greasiness" ? "inte alls" : "lite"} high="mycket" onChange={(v) => rate(m, v)} />
      ))}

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
      <Findings area="hud" />
      <Button variant="primary" block className="mb-6 h-12" onClick={() => setEditing(existing ?? { id: uid(), date: today, productIds: [], notes: "", createdAt: Date.now() })}>
        <Icon name={existing ? "edit" : "plus"} size={16} />
        {existing ? "Ändra dagens logg" : "Logga huden i dag"}
      </Button>

      {sorted.length === 0 ? (
        <EmptyState art="skin" title="Ingen logg än" body="Följ rodnad, torrhet, irritation och akne över tid. FORM ställer inga diagnoser." />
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
      <Field label="Anteckning">
        <TextArea value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} />
      </Field>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Foton
// ---------------------------------------------------------------------------

function PhotosTab() {
  const photos = useCollection<Photo>("photos");
  const today = useToday();
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<Photo | null>(null);
  const [left, setLeft] = useState<string | null>(null);
  const [right, setRight] = useState<string | null>(null);
  const [picking, setPicking] = useState<"left" | "right" | null>(null);
  const sorted = useMemo(() => [...(photos ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [photos]);
  if (!photos) return <Loading />;

  const byId = (id: string | null) => photos.find((p) => p.id === id) ?? null;
  const leftPhoto = byId(left) ?? sorted[sorted.length - 1] ?? null;
  const rightPhoto = byId(right) ?? sorted[0] ?? null;

  const add = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const full = await resizeImage(file, 1600, 0.85);
      const thumb = await resizeImage(file, 360, 0.75);
      const id = uid();
      await put("photoData", { id, data: full.data });
      await put<Photo>("photos", { id, kind: "progress", area: "helhet", date: today, note: "", thumb: thumb.data, width: full.width, height: full.height, createdAt: Date.now() });
      toast("Fotot är sparat på enheten");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const months: { key: string; label: string; items: Photo[] }[] = [];
  for (const p of sorted) {
    const key = p.date.slice(0, 7);
    let g = months.find((m) => m.key === key);
    if (!g) months.push((g = { key, label: capitalize(fmt(p.date, { month: "long", year: "numeric" })), items: [] }));
    g.items.push(p);
  }

  return (
    <>
      <label role="button" className={`${buttonClass("primary", "md", true)} mb-6 h-12`}>
        <Icon name="camera" size={18} />
        {busy ? "Sparar" : "Lägg till foto"}
        <input type="file" accept="image/*" className="sr-only" aria-label="Lägg till foto" disabled={busy} onChange={(e) => add(e.target)} />
      </label>

      {sorted.length === 0 && <EmptyState art="photos" title="Inga foton än" body="Ta ett foto i veckan i samma ljus och vinkel. Fotona sparas bara på den här enheten." />}

      {sorted.length >= 2 && (
        <div className="mb-7 grid grid-cols-2 gap-1.5">
          <Slot photo={leftPhoto} label="Före" onPick={() => setPicking("left")} />
          <Slot photo={rightPhoto} label="Efter" onPick={() => setPicking("right")} />
        </div>
      )}

      {months.map((m) => (
        <section key={m.key} className="mb-6">
          <h2 className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">{m.label}</h2>
          <div className="grid grid-cols-3 gap-1">
            {m.items.map((p) => (
              <button key={p.id} type="button" onClick={() => setViewing(p)} className="relative aspect-[3/4] overflow-hidden rounded-md bg-raised" aria-label={`Foto ${fmt(p.date)}`}>
                <img src={p.thumb} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </section>
      ))}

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
              aria-label={`Foto ${fmt(p.date)}`}
            >
              <img src={p.thumb} alt="" className="h-full w-full object-cover" />
              <span className="num absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-1 text-left text-[10px] text-white">{fmt(p.date)}</span>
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
      <div className="aspect-[3/4] overflow-hidden rounded-md border border-line bg-surface">{photo && <img src={full ?? photo.thumb} alt="" className="h-full w-full object-cover" />}</div>
      <div className="mt-1.5 text-[13px] text-muted">
        {label} <span className="num text-fg">{photo ? fmt(photo.date) : ""}</span>
      </div>
    </button>
  );
}

function ViewPhotoSheet({ photo, onClose }: { photo: Photo; onClose: () => void }) {
  const full = usePhotoData(photo.id);
  return (
    <Sheet
      open
      onClose={onClose}
      title={fmt(photo.date, { day: "numeric", month: "long", year: "numeric" })}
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
