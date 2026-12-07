"use client";

import { useState } from "react";
import { AddButton, Bar, Button, CheckBox, Chips, EmptyState, Field, IconButton, Loading, PageHeader, Section, Segmented, Select, Sheet, TextArea, TextInput, confirmAction, inputClass, toast } from "@/components/ui";
import { diffDays, fmt } from "@/lib/dates";
import { put, remove, uid } from "@/lib/db";
import { useCollection, useToday } from "@/lib/hooks";
import { GOAL_AREAS, type Goal, type GoalArea } from "@/lib/types";

// Starting points only. They describe habits and experiments you control,
// not promised changes to how you look.
const SUGGESTIONS: Record<GoalArea, string[]> = {
  Hair: ["Find a styling routine that still holds after 8 hours", "Test three routines in Hair Lab and choose a default"],
  Skin: ["Log my skin three times a week for a month", "Keep a consistent evening skincare step"],
  Eyebrows: ["Keep eyebrows tidy on a two-week schedule"],
  Grooming: ["Stay on top of every grooming schedule for a month", "Get a haircut every four weeks"],
  General: ["Complete the morning routine six days a week", "Take a progress photo every two weeks"],
};

const STATUS_LABEL: Record<Goal["status"], string> = { active: "Active", paused: "Paused", achieved: "Achieved" };

const blank = (area: GoalArea): Goal => ({ id: uid(), area, title: "", detail: "", targetDate: "", status: "active", milestones: [], createdAt: Date.now() });

export default function GoalsPage() {
  const goals = useCollection<Goal>("goals");
  const today = useToday();
  const [filter, setFilter] = useState<string>("All");
  const [editing, setEditing] = useState<{ goal: Goal; isNew: boolean } | null>(null);

  if (!goals) {
    return (
      <>
        <PageHeader title="Goals" />
        <Loading />
      </>
    );
  }

  const add = () => setEditing({ goal: blank(filter === "All" ? "Hair" : (filter as GoalArea)), isNew: true });
  const order = { active: 0, paused: 1, achieved: 2 };
  const visible = goals.filter((g) => filter === "All" || g.area === filter).sort((a, b) => order[a.status] - order[b.status] || a.createdAt - b.createdAt);
  const groups = GOAL_AREAS.map((area) => ({ area, items: visible.filter((g) => g.area === area) })).filter((g) => g.items.length);

  const toggleMilestone = (g: Goal, id: string) => void put<Goal>("goals", { ...g, milestones: g.milestones.map((m) => (m.id === id ? { ...m, done: !m.done, doneOn: m.done ? undefined : today } : m)) });

  return (
    <>
      <PageHeader title="Goals" eyebrow="What you are working towards" action={<AddButton label="Goal" onClick={add} />} />
      <div className="mb-6">
        <Chips value={filter} onChange={setFilter} options={["All", ...GOAL_AREAS]} />
      </div>

      {groups.length === 0 ? (
        <EmptyState
          title={filter === "All" ? "No goals yet" : `No ${filter.toLowerCase()} goals`}
          body="Set goals around habits and experiments you control, then break them into milestones."
          action={<AddButton label="Add goal" onClick={add} />}
        />
      ) : (
        groups.map((grp) => (
          <Section key={grp.area} title={grp.area}>
            <div className="space-y-2">
              {grp.items.map((g) => {
                const done = g.milestones.filter((m) => m.done).length;
                const days = g.targetDate ? diffDays(g.targetDate, today) : null;
                return (
                  <article key={g.id} className={`rounded-lg border border-line bg-surface ${g.status !== "active" ? "opacity-70" : ""}`}>
                    <button type="button" onClick={() => setEditing({ goal: g, isNew: false })} className="block w-full px-3.5 pt-3 pb-2.5 text-left">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-medium leading-snug">{g.title}</h3>
                        {g.status !== "active" && (
                          <span className={`shrink-0 rounded-[4px] border px-1.5 py-0.5 text-[11px] font-medium ${g.status === "achieved" ? "border-accent text-accent" : "border-line text-muted"}`}>{STATUS_LABEL[g.status]}</span>
                        )}
                      </div>
                      {g.detail && <p className="mt-1 text-[13px] text-muted">{g.detail}</p>}
                      <div className="mt-2 flex items-center gap-3 text-[12px] text-faint">
                        {g.milestones.length > 0 && (
                          <>
                            <Bar value={done / g.milestones.length} className="w-16" />
                            <span className="num">
                              {done}/{g.milestones.length}
                            </span>
                          </>
                        )}
                        {days !== null && g.status === "active" && (
                          <span className={days < 0 ? "text-danger" : ""}>
                            {days < 0 ? `Target passed ${fmt(g.targetDate)}` : days === 0 ? "Target today" : `${days} ${days === 1 ? "day" : "days"} to ${fmt(g.targetDate)}`}
                          </span>
                        )}
                      </div>
                    </button>
                    {g.milestones.length > 0 && (
                      <ul className="border-t border-line px-3.5 py-1.5">
                        {g.milestones.map((m) => (
                          <li key={m.id} className="flex items-center gap-3 py-1.5">
                            <CheckBox checked={m.done} onChange={() => toggleMilestone(g, m.id)} label={m.text} />
                            <span className={`text-[14px] ${m.done ? "text-muted line-through decoration-faint" : ""}`}>{m.text}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                );
              })}
            </div>
          </Section>
        ))
      )}

      {editing && <GoalSheet key={editing.goal.id} initial={editing.goal} isNew={editing.isNew} onClose={() => setEditing(null)} />}
    </>
  );
}

function GoalSheet({ initial, isNew, onClose }: { initial: Goal; isNew: boolean; onClose: () => void }) {
  const [g, setG] = useState(initial);
  const [draft, setDraft] = useState("");
  const set = (patch: Partial<Goal>) => setG((c) => ({ ...c, ...patch }));

  const addMilestone = () => {
    const text = draft.trim();
    if (!text) return;
    set({ milestones: [...g.milestones, { id: uid(), text, done: false }] });
    setDraft("");
  };

  const save = async () => {
    if (!g.title.trim()) return toast("Give the goal a title");
    const pending = draft.trim() ? [...g.milestones, { id: uid(), text: draft.trim(), done: false }] : g.milestones;
    await put<Goal>("goals", { ...g, title: g.title.trim(), milestones: pending });
    toast(isNew ? "Goal added" : "Saved");
    onClose();
  };
  const del = async () => {
    if (await confirmAction({ title: "Delete this goal?", confirmLabel: "Delete", danger: true })) {
      await remove("goals", g.id);
      onClose();
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? "New goal" : "Edit goal"}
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
      <Field label="Area">
        <Select value={g.area} onChange={(e) => set({ area: e.target.value as GoalArea })}>
          {GOAL_AREAS.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </Select>
      </Field>
      <Field label="Goal">
        <TextInput value={g.title} onChange={(e) => set({ title: e.target.value })} placeholder="What do you want to achieve?" />
      </Field>
      {isNew && !g.title && (
        <div className="-mt-2 mb-4">
          <div className="mb-1.5 text-[12px] text-faint">Ideas</div>
          <div className="flex flex-col items-start gap-1.5">
            {SUGGESTIONS[g.area].map((s) => (
              <button key={s} type="button" onClick={() => set({ title: s })} className="rounded-md border border-line px-3 py-2 text-left text-[14px] text-muted active:bg-raised">
                {s}
              </button>
            ))}
          </div>
        </div>
      )}
      <Field label="Why it matters">
        <TextArea value={g.detail} onChange={(e) => set({ detail: e.target.value })} placeholder="Optional" />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Target date">
          <input type="date" value={g.targetDate} onChange={(e) => set({ targetDate: e.target.value })} className={`${inputClass} num`} />
        </Field>
        <Field label="Status">
          <Segmented
            value={g.status}
            onChange={(status) => set({ status })}
            options={[
              { value: "active", label: "Active" },
              { value: "paused", label: "Paused" },
              { value: "achieved", label: "Done" },
            ]}
            className="h-11 items-center"
          />
        </Field>
      </div>

      <div className="mb-1.5 text-[13px] font-medium text-muted">Milestones</div>
      {g.milestones.map((m) => (
        <div key={m.id} className="mb-2 flex gap-2">
          <TextInput aria-label="Milestone" value={m.text} onChange={(e) => set({ milestones: g.milestones.map((x) => (x.id === m.id ? { ...x, text: e.target.value } : x)) })} />
          <IconButton icon="close" label="Remove milestone" className="h-11" onClick={() => set({ milestones: g.milestones.filter((x) => x.id !== m.id) })} />
        </div>
      ))}
      <div className="flex gap-2">
        <TextInput
          aria-label="New milestone"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addMilestone();
            }
          }}
          placeholder="Add a milestone"
        />
        <Button onClick={addMilestone}>Add</Button>
      </div>
    </Sheet>
  );
}
