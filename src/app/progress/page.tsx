"use client";

/* eslint-disable @next/next/no-img-element */
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { AddButton, Button, Chips, EmptyState, Field, IconButton, Loading, PageHeader, Segmented, Select, Sheet, TextInput, buttonClass, confirmAction, inputClass, toast } from "@/components/ui";
import { diffDays, fmt } from "@/lib/dates";
import { put, remove, uid } from "@/lib/db";
import { resizeImage } from "@/lib/files";
import { useCollection, usePhotoData, useToday } from "@/lib/hooks";
import { PHOTO_AREAS, type Photo, type PhotoArea, type PhotoData } from "@/lib/types";

type Tab = "timeline" | "compare" | "references";
const TABS = [
  { value: "timeline", label: "Timeline" },
  { value: "compare", label: "Compare" },
  { value: "references", label: "References" },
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
        <PageHeader title="Progress" />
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
    if (!g) months.push((g = { key, label: fmt(p.date, { month: "long", year: "numeric" }), items: [] }));
    g.items.push(p);
  }

  const byId = (id: string | null) => photos.find((p) => p.id === id) ?? null;
  // Default comparison: the earliest and latest progress photos.
  const leftPhoto = byId(left) ?? (progress.length > 1 ? progress[progress.length - 1] : null);
  const rightPhoto = byId(right) ?? (progress.length > 0 ? progress[0] : null);

  const addKind: Photo["kind"] = tab === "references" ? "reference" : "progress";

  return (
    <>
      <PageHeader title="Progress" eyebrow="Private photos, stored on this device" action={<AddButton label="Photo" onClick={() => setAdding({ kind: addKind })} />} />
      <Segmented value={tab} onChange={setTab} options={TABS} className="mb-5" />

      {tab !== "compare" && (
        <>
          {areas.length > 1 && (
            <div className="mb-5">
              <Chips value={activeArea} onChange={setArea} options={["All", ...areas]} />
            </div>
          )}
          {list.length === 0 ? (
            tab === "timeline" ? (
              <EmptyState
                title="No progress photos"
                body="Take photos in the same light and from the same angle each time. They stay on this device and are never uploaded."
                action={<AddButton label="Add photo" onClick={() => setAdding({ kind: "progress" })} />}
              />
            ) : (
              <EmptyState
                title="No reference photos"
                body="Save haircuts or styles you want to show your barber or work towards. You can compare them against your own photos."
                action={<AddButton label="Add reference" onClick={() => setAdding({ kind: "reference" })} />}
              />
            )
          ) : (
            months.map((m) => (
              <section key={m.key} className="mb-6">
                <h2 className="mb-2 text-[11px] font-medium uppercase tracking-[0.09em] text-muted">{m.label}</h2>
                <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
                  {m.items.map((p) => (
                    <button key={p.id} type="button" onClick={() => setViewing(p)} className="relative aspect-[3/4] overflow-hidden rounded-md bg-raised" aria-label={`${p.area}, ${fmt(p.date)}`}>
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
          <EmptyState title="Add two photos to compare" body="Pick any two photos, including references, and view them side by side." action={<AddButton label="Add photo" onClick={() => setAdding({ kind: "progress" })} />} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              <Slot photo={leftPhoto} label="Before" onPick={() => setPicking("left")} />
              <Slot photo={rightPhoto} label="After" onPick={() => setPicking("right")} />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[13px] text-muted">
                {leftPhoto && rightPhoto ? (
                  <>
                    <span className="num">{Math.abs(diffDays(rightPhoto.date, leftPhoto.date))}</span> days apart
                  </>
                ) : (
                  "Choose a photo for each side"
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
                Swap
              </Button>
            </div>
          </>
        ))}

      {adding && <AddPhotoSheet kind={adding.kind} today={today} onClose={() => setAdding(null)} />}
      {viewing && <ViewSheet key={viewing.id} photo={viewing} today={today} onClose={() => setViewing(null)} />}

      <Sheet open={picking !== null} onClose={() => setPicking(null)} title={picking === "left" ? "Choose the first photo" : "Choose the second photo"}>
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
              aria-label={`${p.kind === "reference" ? "Reference" : p.area}, ${fmt(p.date)}`}
            >
              <img src={p.thumb} alt="" className="h-full w-full object-cover" />
              <span className="num absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-1 text-left text-[10px] text-white">{p.kind === "reference" ? "Reference" : fmt(p.date)}</span>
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
    <button type="button" onClick={onPick} className="block text-left" aria-label={`${label}: choose photo`}>
      <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-md border border-line bg-surface">
        {photo ? <img src={full ?? photo.thumb} alt="" className="h-full w-full object-cover" /> : <Icon name="plus" size={22} className="text-faint" />}
      </div>
      <div className="mt-2 text-[11px] font-medium uppercase tracking-[0.09em] text-muted">{label}</div>
      <div className="num text-[13px]">{photo ? (photo.kind === "reference" ? "Reference" : fmt(photo.date, { day: "numeric", month: "short", year: "numeric" })) : "Choose"}</div>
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
            { value: "progress", label: "Progress" },
            { value: "reference", label: "Reference" },
          ]}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Area">
          <Select value={value.area} onChange={(e) => onChange({ area: e.target.value as PhotoArea })}>
            {PHOTO_AREAS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </Select>
        </Field>
        <Field label="Date">
          <input type="date" max={today} value={value.date} onChange={(e) => e.target.value && onChange({ date: e.target.value })} className={`${inputClass} num`} />
        </Field>
      </div>
      <Field label="Note">
        <TextInput value={value.note} onChange={(e) => onChange({ note: e.target.value })} placeholder="Optional" />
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
      toast("Photo saved on this device");
      onClose();
    } catch {
      toast("Could not save. Storage may be full.");
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Add photo"
      footer={
        <Button variant="primary" block disabled={!img} onClick={save}>
          Save
        </Button>
      }
    >
      {img ? (
        <div className="mb-4">
          <img src={img.thumb} alt="Selected photo" className="mx-auto max-h-64 rounded-md border border-line" />
          <div className="mt-2 text-center">
            <Button variant="ghost" size="sm" onClick={() => setImg(null)}>
              Choose a different photo
            </Button>
          </div>
        </div>
      ) : (
        <div className="mb-5 grid grid-cols-2 gap-2">
          <label role="button" className={buttonClass("secondary", "md")}>
            <Icon name="camera" size={17} />
            {busy ? "Processing" : "Take photo"}
            <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          <label role="button" className={buttonClass("secondary", "md")}>
            <Icon name="image" size={17} />
            {busy ? "Processing" : "From library"}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        </div>
      )}
      <MetaFields value={meta} onChange={(p) => setMeta((m) => ({ ...m, ...p }))} today={today} />
      <p className="text-[12px] leading-relaxed text-faint">The photo is resized and saved in this browser&apos;s storage only. Location and camera metadata are removed.</p>
    </Sheet>
  );
}

function ViewSheet({ photo, today, onClose }: { photo: Photo; today: string; onClose: () => void }) {
  const full = usePhotoData(photo.id);
  const [meta, setMeta] = useState<Pick<Photo, "kind" | "area" | "date" | "note">>({ kind: photo.kind, area: photo.area, date: photo.date, note: photo.note });
  const dirty = meta.kind !== photo.kind || meta.area !== photo.area || meta.date !== photo.date || meta.note !== photo.note;

  const save = async () => {
    await put<Photo>("photos", { ...photo, ...meta });
    toast("Saved");
    onClose();
  };
  const del = async () => {
    if (await confirmAction({ title: "Delete this photo?", body: "It is permanently removed from this device.", confirmLabel: "Delete", danger: true })) {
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
          <IconButton icon="trash" label="Delete photo" className="h-11 w-11 border border-danger/40 text-danger" onClick={del} />
          <Button variant="primary" block disabled={!dirty} onClick={save}>
            Save changes
          </Button>
        </>
      }
    >
      <img src={full ?? photo.thumb} alt={`${photo.area} photo`} className="mx-auto mb-5 max-h-[60dvh] rounded-md" />
      <MetaFields value={meta} onChange={(p) => setMeta((m) => ({ ...m, ...p }))} today={today} />
    </Sheet>
  );
}
