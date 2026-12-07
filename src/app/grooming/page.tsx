"use client";

import { useState } from "react";
import { AddButton, Bar, Button, EmptyState, Field, Group, IconButton, Loading, PageHeader, Section, Sheet, TextArea, TextInput, confirmAction, inputClass, toast } from "@/components/ui";
import { addDays, diffDays, fmt, relDay } from "@/lib/dates";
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
        <PageHeader title="Grooming" />
        <Loading />
      </>
    );
  }

  const rows = tasks
    .map((t) => ({ t, s: groomingStatus(t, today) }))
    .sort((a, b) => (a.s.daysLeft ?? 9999) - (b.s.daysLeft ?? 9999) || a.t.createdAt - b.t.createdAt);

  const markDone = (t: GroomingTask) => {
    if (t.history.includes(today)) return toast("Already logged today");
    void put<GroomingTask>("groomingTasks", { ...t, history: [...t.history, today].sort() });
    toast(`${t.name} logged`);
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
      <PageHeader title="Grooming" eyebrow="Recurring schedules" action={<AddButton label="Add" onClick={() => setEditing({ task: blank(), isNew: true })} />} />

      {rows.length === 0 ? (
        <EmptyState title="No schedules" body="Add recurring tasks such as shaving or haircuts and FORM tracks when each is next due." action={<AddButton label="Add schedule" onClick={() => setEditing({ task: blank(), isNew: true })} />} />
      ) : (
        <Section>
          <Group>
            {rows.map(({ t, s }) => {
              const overdue = s.daysLeft !== null && s.daysLeft < 0;
              const due = s.daysLeft !== null && s.daysLeft <= 0;
              return (
                <div key={t.id} className="flex items-center gap-3 px-3.5 py-3.5">
                  <button type="button" onClick={() => setEditing({ task: t, isNew: false })} className="min-w-0 flex-1 text-left">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium">{t.name}</span>
                      <span className={`shrink-0 text-[13px] ${overdue ? "text-danger" : due ? "text-accent" : "text-muted"}`}>{groomingLabel(s)}</span>
                    </div>
                    <Bar value={s.daysLeft === null ? 0 : overdue ? 1 : s.elapsed} tone={overdue ? "danger" : "accent"} className="my-2" />
                    <div className="text-[12px] text-faint">
                      {intervalLabel(t.intervalDays)}
                      {s.last ? ` · Last ${relDay(s.last, today).toLowerCase()}` : ""}
                    </div>
                  </button>
                  <Button size="sm" variant={due || s.daysLeft === null ? "primary" : "secondary"} onClick={() => markDone(t)}>
                    Done
                  </Button>
                </div>
              );
            })}
          </Group>
        </Section>
      )}

      {upcoming.length > 0 && (
        <Section title="Next 14 days">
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
    if (!t.name.trim()) return toast("Give the schedule a name");
    await put<GroomingTask>("groomingTasks", { ...t, name: t.name.trim(), intervalDays: Math.max(1, t.intervalDays) });
    toast(isNew ? "Schedule added" : "Saved");
    onClose();
  };

  const del = async () => {
    if (await confirmAction({ title: `Delete ${t.name}?`, body: "The schedule and its history are removed.", confirmLabel: "Delete", danger: true })) {
      await remove("groomingTasks", t.id);
      onClose();
    }
  };

  const addPast = () => {
    if (!pastDate || pastDate > today) return toast("Pick today or an earlier date");
    if (!t.history.includes(pastDate)) set({ history: [...t.history, pastDate].sort() });
    setPastDate("");
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? "New schedule" : t.name}
      footer={
        <>
          {!isNew && (
            <Button variant="danger" onClick={del}>
              Delete
            </Button>
          )}
          <Button variant="primary" block onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <Field label="Name">
        <TextInput value={t.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Beard trim" />
      </Field>
      <Field label="Repeat every" hint={intervalLabel(Math.max(1, t.intervalDays))}>
        <div className="flex items-center gap-2">
          <TextInput type="number" inputMode="numeric" min={1} max={365} value={t.intervalDays || ""} onChange={(e) => set({ intervalDays: Math.min(365, Number(e.target.value) || 0) })} className="num w-24" />
          <span className="text-muted">days</span>
          <div className="ml-auto flex gap-1">
            {[1, 2, 7, 14, 28].map((n) => (
              <Button key={n} size="sm" variant={t.intervalDays === n ? "primary" : "secondary"} onClick={() => set({ intervalDays: n })}>
                {n}
              </Button>
            ))}
          </div>
        </div>
      </Field>
      <Field label="Notes">
        <TextArea value={t.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Barber, settings, technique" />
      </Field>

      <div className="mb-1.5 text-[13px] font-medium text-muted">History</div>
      <div className="mb-3 flex gap-2">
        <input type="date" aria-label="Past date" max={today} value={pastDate} onChange={(e) => setPastDate(e.target.value)} className={`${inputClass} num`} />
        <Button onClick={addPast}>Log date</Button>
      </div>
      {t.history.length === 0 ? (
        <p className="text-[13px] text-faint">Nothing logged yet.</p>
      ) : (
        <Group>
          {[...t.history].reverse().slice(0, 30).map((d) => (
            <div key={d} className="flex items-center justify-between py-1 pl-3.5 pr-1.5">
              <span className="text-[14px]">{fmt(d, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}</span>
              <IconButton icon="close" label={`Remove ${d}`} onClick={() => set({ history: t.history.filter((x) => x !== d) })} />
            </div>
          ))}
        </Group>
      )}
    </Sheet>
  );
}
