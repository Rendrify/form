"use client";

/* eslint-disable @next/next/no-img-element */
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { AddButton, Button, Chips, EmptyState, Field, IconButton, Loading, PageHeader, Segmented, Select, Sheet, TextInput, buttonClass, confirmAction, inputClass, toast } from "@/components/ui";
import { capitalize, diffDays, fmt } from "@/lib/dates";
import { put, remove, uid } from "@/lib/db";
import { resizeImage } from "@/lib/files";
import { PHOTO_AREA_LABEL } from "@/lib/labels";
import { useCollection, usePhotoData, useToday } from "@/lib/hooks";
import { PHOTO_AREAS, type Photo, type PhotoArea, type PhotoData } from "@/lib/types";

type Tab = "timeline" | "compare" | "references";
const TABS = [
  { value: "timeline", label: "Tidslinje" },
  { value: "compare", label: "Jämför" },
  { value: "references", label: "Förebilder" },
] as const;

type Draft = { kind: Photo["kind"] };

export default function ProgressPage() {
  const photos = useCollection<Photo>("photos");
  const today = useToday();
  const [tab, setTab] = useState<Tab>("timeline");
  const [area, setArea] = useState<string>("All");
  const [adding, setAdding] = useState<Draft | null>(null);
  const [viewing, setViewing] = useState<Photo | null>(null);
  const [left, setLeft] = useState<string | null>(null);
  const [right, setRight] = useState<string | null>(null);
  const [picking, setPicking] = useState<"left" | "right" | null>(null);

  const sorted = useMemo(() => [...(photos ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [photos]);

  if (!photos) {
    return (
      <>
        <PageHeader title="Framsteg" />
        <Loading />
      </>
    );
  }

  const progress = sorted.filter((p) => p.kind === "progress");
  const references = sorted.filter((p) => p.kind === "reference");
  const list = tab === "references" ? references : progress;
  const areas = PHOTO_AREAS.filter((a) => list.some((p) => p.area === a));
  const activeArea = area !== "All" && !areas.includes(area as PhotoArea) ? "All" : area;
  const filtered = list.filter((p) => activeArea === "All" || p.area === activeArea);

  // Group the timeline by month.
  const months: { key: string; label: string; items: Photo[] }[] = [];
  for (const p of filtered) {
    const key = p.date.slice(0, 7);
    let g = months.find((m) => m.key === key);
    if (!g) months.push((g = { key, label: capitalize(fmt(p.date, { month: "long", year: "numeric" })), items: [] }));
    g.items.push(p);
  }

  const byId = (id: string | null) => photos.find((p) => p.id === id) ?? null;
  // Default comparison: the earliest and latest progress photos.
  const leftPhoto = byId(left) ?? (progress.length > 1 ? progress[progress.length - 1] : null);
  const rightPhoto = byId(right) ?? (progress.length > 0 ? progress[0] : null);

  const addKind: Photo["kind"] = tab === "references" ? "reference" : "progress";

  return (
    <>
      <PageHeader title="Framsteg" eyebrow="Bara på den här enheten" action={<AddButton label="Foto" onClick={() => setAdding({ kind: addKind })} />} />
      <Segmented value={tab} onChange={setTab} options={TABS} className="mb-5" />

      {tab !== "compare" && (
        <>
          {areas.length > 1 && (
            <div className="mb-5">
              <Chips value={activeArea} onChange={setArea} options={["All", ...areas]} label={(a) => (a === "All" ? "Alla" : PHOTO_AREA_LABEL[a as PhotoArea])} />
            </div>
          )}
          {list.length === 0 ? (
            tab === "timeline" ? (
              <EmptyState
                title="Inga framstegsfoton"
                art="photos"
                body="Samma ljus, samma vinkel. Laddas aldrig upp."
                action={<AddButton label="Lägg till foto" onClick={() => setAdding({ kind: "progress" })} />}
              />
            ) : (
              <EmptyState
                title="Inga förebilder"
                art="photos"
                body="Frisyrer att visa din frisör."
                action={<AddButton label="Lägg till förebild" onClick={() => setAdding({ kind: "reference" })} />}
              />
            )
          ) : (
            months.map((m) => (
              <section key={m.key} className="mb-6">
                <h2 className="mb-2 text-[11px] font-medium uppercase tracking-[0.09em] text-muted">{m.label}</h2>
                <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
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

      {tab === "compare" &&
        (photos.length < 2 ? (
          <EmptyState art="photos" title="Lägg till två foton att jämföra" action={<AddButton label="Lägg till foto" onClick={() => setAdding({ kind: "progress" })} />} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              <Slot photo={leftPhoto} label="Före" onPick={() => setPicking("left")} />
              <Slot photo={rightPhoto} label="Efter" onPick={() => setPicking("right")} />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[13px] text-muted">
                {leftPhoto && rightPhoto ? (
                  <>
                    <span className="num">{Math.abs(diffDays(rightPhoto.date, leftPhoto.date))}</span> dagar emellan
                  </>
                ) : (
                  "Välj ett foto för varje sida"
                )}
              </span>
              <Button
                size="sm"
                disabled={!leftPhoto || !rightPhoto}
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

      {adding && <AddPhotoSheet kind={adding.kind} today={today} onClose={() => setAdding(null)} />}
      {viewing && <ViewSheet key={viewing.id} photo={viewing} today={today} onClose={() => setViewing(null)} />}

      <Sheet open={picking !== null} onClose={() => setPicking(null)} title={picking === "left" ? "Välj det första fotot" : "Välj det andra fotot"}>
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
              aria-label={`${p.kind === "reference" ? "Förebild" : PHOTO_AREA_LABEL[p.area]}, ${fmt(p.date)}`}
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
      <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-md border border-line bg-surface">
        {photo ? <img src={full ?? photo.thumb} alt="" className="h-full w-full object-cover" /> : <Icon name="plus" size={22} className="text-faint" />}
      </div>
      <div className="mt-2 text-[11px] font-medium uppercase tracking-[0.09em] text-muted">{label}</div>
      <div className="num text-[13px]">{photo ? (photo.kind === "reference" ? "Förebild" : fmt(photo.date, { day: "numeric", month: "short", year: "numeric" })) : "Välj"}</div>
    </button>
  );
}

function MetaFields({ value, onChange, today }: { value: Pick<Photo, "kind" | "area" | "date" | "note">; onChange: (p: Partial<Photo>) => void; today: string }) {
  return (
    <>
      <div className="mb-4">
        <Segmented
          value={value.kind}
          onChange={(kind) => onChange({ kind })}
          options={[
            { value: "progress", label: "Framsteg" },
            { value: "reference", label: "Förebild" },
          ]}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Område">
          <Select value={value.area} onChange={(e) => onChange({ area: e.target.value as PhotoArea })}>
            {PHOTO_AREAS.map((a) => (
              <option key={a} value={a}>
                {PHOTO_AREA_LABEL[a]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Datum">
          <input type="date" max={today} value={value.date} onChange={(e) => e.target.value && onChange({ date: e.target.value })} className={`${inputClass} num`} />
        </Field>
      </div>
      <Field label="Anteckning">
        <TextInput value={value.note} onChange={(e) => onChange({ note: e.target.value })} placeholder="Valfritt" />
      </Field>
    </>
  );
}

function AddPhotoSheet({ kind, today, onClose }: { kind: Photo["kind"]; today: string; onClose: () => void }) {
  const [meta, setMeta] = useState<Pick<Photo, "kind" | "area" | "date" | "note">>({ kind, area: "Hair", date: today, note: "" });
  const [img, setImg] = useState<{ full: string; thumb: string; width: number; height: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const full = await resizeImage(file, 1600, 0.86);
      const thumb = await resizeImage(file, 360, 0.72);
      setImg({ full: full.data, thumb: thumb.data, width: full.width, height: full.height });
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!img) return;
    const id = uid();
    try {
      // Ask the browser not to evict this origin's storage under pressure.
      void navigator.storage?.persist?.();
      await put<PhotoData>("photoData", { id, data: img.full });
      await put<Photo>("photos", { id, ...meta, thumb: img.thumb, width: img.width, height: img.height, createdAt: Date.now() });
      toast("Fotot är sparat på den här enheten");
      onClose();
    } catch {
      toast("Kunde inte spara. Lagringen kan vara full.");
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Lägg till foto"
      footer={
        <Button variant="primary" block disabled={!img} onClick={save}>
          Spara
        </Button>
      }
    >
      {img ? (
        <div className="mb-4">
          <img src={img.thumb} alt="Valt foto" className="mx-auto max-h-64 rounded-md border border-line" />
          <div className="mt-2 text-center">
            <Button variant="ghost" size="sm" onClick={() => setImg(null)}>
              Välj ett annat foto
            </Button>
          </div>
        </div>
      ) : (
        <div className="mb-5 grid grid-cols-2 gap-2">
          <label role="button" className={buttonClass("secondary", "md")}>
            <Icon name="camera" size={17} />
            {busy ? "Bearbetar" : "Ta foto"}
            <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          <label role="button" className={buttonClass("secondary", "md")}>
            <Icon name="image" size={17} />
            {busy ? "Bearbetar" : "Från biblioteket"}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        </div>
      )}
      <MetaFields value={meta} onChange={(p) => setMeta((m) => ({ ...m, ...p }))} today={today} />
      <p className="text-[12px] leading-relaxed text-faint">Fotot förminskas och sparas bara i webbläsarens lagring. Plats- och kamerauppgifter tas bort.</p>
    </Sheet>
  );
}

function ViewSheet({ photo, today, onClose }: { photo: Photo; today: string; onClose: () => void }) {
  const full = usePhotoData(photo.id);
  const [meta, setMeta] = useState<Pick<Photo, "kind" | "area" | "date" | "note">>({ kind: photo.kind, area: photo.area, date: photo.date, note: photo.note });
  const dirty = meta.kind !== photo.kind || meta.area !== photo.area || meta.date !== photo.date || meta.note !== photo.note;

  const save = async () => {
    await put<Photo>("photos", { ...photo, ...meta });
    toast("Sparat");
    onClose();
  };
  const del = async () => {
    if (await confirmAction({ title: "Ta bort fotot?", body: "Det raderas permanent från den här enheten.", confirmLabel: "Ta bort", danger: true })) {
      await remove("photos", photo.id);
      await remove("photoData", photo.id);
      onClose();
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={fmt(photo.date, { day: "numeric", month: "long", year: "numeric" })}
      footer={
        <>
          <IconButton icon="trash" label="Ta bort foto" className="h-11 w-11 border border-danger/40 text-danger" onClick={del} />
          <Button variant="primary" block disabled={!dirty} onClick={save}>
            Spara ändringar
          </Button>
        </>
      }
    >
      <img src={full ?? photo.thumb} alt={`Foto: ${PHOTO_AREA_LABEL[photo.area]}`} className="mx-auto mb-5 max-h-[60dvh] rounded-md" />
      <MetaFields value={meta} onChange={(p) => setMeta((m) => ({ ...m, ...p }))} today={today} />
    </Sheet>
  );
}
