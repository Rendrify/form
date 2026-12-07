"use client";

import { useState } from "react";
import { ArtTile, groomingArt } from "@/components/Art";
import { AddButton, Bar, Button, CheckBox, EmptyState, Field, Group, IconButton, Loading, PageHeader, Section, Sheet, TextArea, TextInput, confirmAction, inputClass, toast } from "@/components/ui";
import { addDays, diffDays, fmt } from "@/lib/dates";
import { put, remove, uid } from "@/lib/db";
import { useCollection, useToday } from "@/lib/hooks";
import { groomingLabel, groomingStatus, intervalLabel } from "@/lib/logic";
import type { GroomingTask } from "@/lib/types";

const blank = (): GroomingTask => ({ id: uid(), name: "", intervalDays: 7, history: [], notes: "", createdAt: Date.now() });

export default function GroomingPage() {
  const tasks = useCollection<GroomingTask>("groomingTasks");
  const today = useToday();
  const [editing, setEditing] = useState<{ task: GroomingTask; isNew: boolean } | null>(null);

  if (!tasks) {
    return (
      <>
        <PageHeader title="Skötsel" />
        <Loading />
      </>
    );
  }

  const rows = tasks
    .map((t) => ({ t, s: groomingStatus(t, today) }))
    .sort((a, b) => (a.s.daysLeft ?? 9999) - (b.s.daysLeft ?? 9999) || a.t.createdAt - b.t.createdAt);

  const markDone = (t: GroomingTask) => {
    if (t.history.includes(today)) return toast("Redan loggad i dag");
    void put<GroomingTask>("groomingTasks", { ...t, history: [...t.history, today].sort() });
    toast(`${t.name} loggad`);
  };

  // Project each started task forward to list what falls due in the next two weeks.
  const upcoming: { date: string; names: string[] }[] = [];
  for (let i = 1; i <= 14; i++) {
    const d = addDays(today, i);
    const names = rows
      .filter(({ t, s }) => s.next && diffDays(d, s.next) >= 0 && diffDays(d, s.next) % t.intervalDays === 0)
      .map(({ t }) => t.name);
    if (names.length) upcoming.push({ date: d, names });
  }

  return (
    <>
      <PageHeader title="Skötsel" action={<AddButton label="Lägg till" onClick={() => setEditing({ task: blank(), isNew: true })} />} />

      {rows.length === 0 ? (
        <EmptyState art="scissors" title="Inga scheman" action={<AddButton label="Lägg till schema" onClick={() => setEditing({ task: blank(), isNew: true })} />} />
      ) : (
        <Section>
          <Group>
            {rows.map(({ t, s }) => {
              const overdue = s.daysLeft !== null && s.daysLeft < 0;
              const due = s.daysLeft !== null && s.daysLeft <= 0;
              return (
                <div key={t.id} className="flex items-center gap-3 px-3.5 py-3.5">
                  <button type="button" onClick={() => setEditing({ task: t, isNew: false })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <ArtTile name={groomingArt(t.name)} size={48} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-medium">{t.name}</span>
                        <span className={`shrink-0 text-[13px] ${overdue ? "text-danger" : due ? "text-accent" : "text-muted"}`}>{groomingLabel(s)}</span>
                      </span>
                      <Bar value={s.daysLeft === null ? 0 : overdue ? 1 : s.elapsed} tone={overdue ? "danger" : "accent"} className="my-2" />
                      <span className="block text-[12px] text-faint">{intervalLabel(t.intervalDays)}</span>
                    </span>
                  </button>
                  <CheckBox round checked={t.history.includes(today)} onChange={() => markDone(t)} label={`${t.name} klar`} />
                </div>
              );
            })}
          </Group>
        </Section>
      )}

      {upcoming.length > 0 && (
        <Section title="Kommande 14 dagar">
          <Group>
            {upcoming.map((u) => (
              <div key={u.date} className="flex items-baseline gap-4 px-3.5 py-2.5">
                <span className="num w-[5.5rem] shrink-0 text-[13px] text-muted">{fmt(u.date, { weekday: "short", day: "numeric", month: "short" })}</span>
                <span className="text-[14px]">{u.names.join(", ")}</span>
              </div>
            ))}
          </Group>
        </Section>
      )}

      {editing && <TaskSheet key={editing.task.id} initial={editing.task} isNew={editing.isNew} today={today} onClose={() => setEditing(null)} />}
    </>
  );
}

function TaskSheet({ initial, isNew, today, onClose }: { initial: GroomingTask; isNew: boolean; today: string; onClose: () => void }) {
  const [t, setT] = useState(initial);
  const [pastDate, setPastDate] = useState("");
  const set = (patch: Partial<GroomingTask>) => setT((c) => ({ ...c, ...patch }));

  const save = async () => {
    if (!t.name.trim()) return toast("Ge schemat ett namn");
    await put<GroomingTask>("groomingTasks", { ...t, name: t.name.trim(), intervalDays: Math.max(1, t.intervalDays) });
    toast(isNew ? "Schemat är tillagt" : "Sparat");
    onClose();
  };

  const del = async () => {
    if (await confirmAction({ title: `Ta bort ${t.name}?`, body: "Schemat och dess historik tas bort.", confirmLabel: "Ta bort", danger: true })) {
      await remove("groomingTasks", t.id);
      onClose();
    }
  };

  const addPast = () => {
    if (!pastDate || pastDate > today) return toast("Välj i dag eller ett tidigare datum");
    if (!t.history.includes(pastDate)) set({ history: [...t.history, pastDate].sort() });
    setPastDate("");
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? "Nytt schema" : t.name}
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
        <TextInput value={t.name} onChange={(e) => set({ name: e.target.value })} placeholder="t.ex. trimma skägget" />
      </Field>
      <Field label="Upprepa var" hint={intervalLabel(Math.max(1, t.intervalDays))}>
        <div className="flex items-center gap-2">
          <TextInput type="number" inputMode="numeric" min={1} max={365} value={t.intervalDays || ""} onChange={(e) => set({ intervalDays: Math.min(365, Number(e.target.value) || 0) })} className="num w-24" />
          <span className="text-muted">dagar</span>
          <div className="ml-auto flex gap-1">
            {[1, 2, 7, 14, 28].map((n) => (
              <Button key={n} size="sm" variant={t.intervalDays === n ? "primary" : "secondary"} onClick={() => set({ intervalDays: n })}>
                {n}
              </Button>
            ))}
          </div>
        </div>
      </Field>
      <Field label="Anteckningar">
        <TextArea value={t.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Frisör, inställningar, teknik" />
      </Field>

      <div className="mb-1.5 text-[13px] font-medium text-muted">Historik</div>
      <div className="mb-3 flex gap-2">
        <input type="date" aria-label="Tidigare datum" max={today} value={pastDate} onChange={(e) => setPastDate(e.target.value)} className={`${inputClass} num`} />
        <Button onClick={addPast}>Logga datum</Button>
      </div>
      {t.history.length === 0 ? (
        <p className="text-[13px] text-faint">Inget loggat än.</p>
      ) : (
        <Group>
          {[...t.history].reverse().slice(0, 30).map((d) => (
            <div key={d} className="flex items-center justify-between py-1 pl-3.5 pr-1.5">
              <span className="text-[14px]">{fmt(d, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}</span>
              <IconButton icon="close" label={`Ta bort ${d}`} onClick={() => set({ history: t.history.filter((x) => x !== d) })} />
            </div>
          ))}
        </Group>
      )}
    </Sheet>
  );
}
