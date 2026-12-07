"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Bar, Button, CheckBox, EmptyState, Group, IconButton, Loading, PageHeader, Ring, Section, buttonClass, toast } from "@/components/ui";
import { addDays, diffDays, fmt, fmtLong, fromISO, startOfWeek, WEEKDAYS } from "@/lib/dates";
import { put } from "@/lib/db";
import { useCollection, useSettings, useToday } from "@/lib/hooks";
import { completionId, currentStreak, dayProgress, groomingLabel, groomingStatus, isDue, routineDone, routinesOn } from "@/lib/logic";
import type { Plan } from "@/lib/intelligence/review";
import type { Completion, GroomingTask, Product, Routine } from "@/lib/types";

export default function TodayPage() {
  const { dayStartHour } = useSettings();
  const today = useToday();
  const routines = useCollection<Routine>("routines");
  const completions = useCollection<Completion>("completions");
  const products = useCollection<Product>("products");
  const tasks = useCollection<GroomingTask>("groomingTasks");
  const plans = useCollection<Plan>("plans");

  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? today;
  const [weekStartState, setWeekStart] = useState<string | null>(null);
  const weekStart = weekStartState ?? startOfWeek(date);
  const [openRoutine, setOpenRoutine] = useState<Record<string, boolean>>({});
  const [openStep, setOpenStep] = useState<string | null>(null);

  const comps = useMemo(() => new Map((completions ?? []).map((c) => [c.id, c])), [completions]);
  const productName = useMemo(() => new Map((products ?? []).map((p) => [p.id, [p.brand, p.name].filter(Boolean).join(" ")])), [products]);

  if (!routines || !completions || !products || !tasks) {
    return (
      <>
        <PageHeader title="Today" />
        <Loading />
      </>
    );
  }

  const isFuture = diffDays(date, today) > 0;
  const dayRoutines = routinesOn(routines, date, dayStartHour);
  const firstIncomplete = dayRoutines.find((r) => routineDone(r, comps.get(completionId(date, r.id))) < r.steps.length);
  const dueTasks = tasks.filter((t) => isDue(groomingStatus(t, today)));
  const plan = plans?.find((p) => p.days.some((d) => d.date === date));
  const planned = plan?.days.find((d) => d.date === date)?.items ?? [];

  const togglePlanned = (id: string) => {
    if (!plan) return;
    void put<Plan>("plans", { ...plan, days: plan.days.map((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) })) });
  };

  const select = (d: string) => {
    setPicked(d === today ? null : d);
    setWeekStart(startOfWeek(d));
    setOpenStep(null);
  };

  const setDone = (r: Routine, done: string[]) => {
    const id = completionId(date, r.id);
    void put<Completion>("completions", { id, date, routineId: r.id, done, stepIds: r.steps.map((s) => s.id), updatedAt: Date.now() });
  };

  const toggleStep = (r: Routine, stepId: string) => {
    const cur = comps.get(completionId(date, r.id))?.done ?? [];
    setDone(r, cur.includes(stepId) ? cur.filter((x) => x !== stepId) : [...cur, stepId]);
  };

  const markGroomed = (t: GroomingTask) => {
    if (t.history.includes(today)) return;
    void put<GroomingTask>("groomingTasks", { ...t, history: [...t.history, today].sort() });
    toast(`${t.name} logged`);
  };

  const p7 = rangeRatio(routines, comps, today, 7, dayStartHour);
  const p30 = rangeRatio(routines, comps, today, 30, dayStartHour);
  const streak = currentStreak(routines, comps, today, dayStartHour);
  const gridStart = addDays(startOfWeek(today), -28);

  return (
    <>
      <PageHeader
        eyebrow={fmtLong(date)}
        title={date === today ? "Today" : fmt(date, { day: "numeric", month: "long" })}
        action={
          <Link href="/routines" className={buttonClass("secondary", "sm")}>
            Edit routines
          </Link>
        }
      />

      {/* Week */}
      <div className="mb-8">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[13px] text-muted">
            {fmt(weekStart)} – {fmt(addDays(weekStart, 6))}
          </span>
          <div className="flex items-center">
            {date !== today && (
              <Button variant="ghost" size="sm" onClick={() => select(today)}>
                Today
              </Button>
            )}
            <IconButton icon="chevronLeft" label="Previous week" onClick={() => setWeekStart(addDays(weekStart, -7))} />
            <IconButton
              icon="chevronRight"
              label="Next week"
              disabled={diffDays(addDays(weekStart, 7), today) > 0}
              onClick={() => setWeekStart(addDays(weekStart, 7))}
            />
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((wd, i) => {
            const d = addDays(weekStart, i);
            const p = dayProgress(routines, comps, d, dayStartHour);
            const selected = d === date;
            const future = diffDays(d, today) > 0;
            return (
              <button
                key={d}
                type="button"
                onClick={() => select(d)}
                aria-pressed={selected}
                aria-label={`${fmtLong(d)}, ${p.done} of ${p.total} steps`}
                className={`flex flex-col items-center gap-1.5 rounded-lg border py-2.5 transition-colors ${
                  selected ? "border-line bg-surface" : "border-transparent"
                } ${future ? "opacity-40" : ""}`}
              >
                <span className={`text-[11px] font-medium ${d === today ? "text-accent" : "text-muted"}`}>{wd}</span>
                <span className="num text-[15px] font-medium">{fromISO(d).getDate()}</span>
                <Ring value={p.total ? p.done / p.total : 0} size={22} />
              </button>
            );
          })}
        </div>
      </div>

      {planned.length > 0 && (
        <Section title="This week's plan">
          <Group>
            {planned.map((item) => (
              <div key={item.id} className="flex items-start gap-3 px-3.5 py-3">
                <div className="pt-0.5">
                  <CheckBox checked={!!item.done} disabled={isFuture} onChange={() => togglePlanned(item.id)} label={item.text} />
                </div>
                <div className="min-w-0">
                  <div className={`font-medium ${item.done ? "text-muted line-through decoration-faint" : ""}`}>{item.text}</div>
                  <div className="text-[13px] text-muted">{item.reason}</div>
                </div>
              </div>
            ))}
          </Group>
        </Section>
      )}

      {/* Routines */}
      {dayRoutines.length === 0 ? (
        <Section>
          <EmptyState
            title="No routines on this day"
            body="Add a routine, or schedule an existing one for this weekday."
            action={
              <Link href="/routines" className={buttonClass("primary", "sm")}>
                Edit routines
              </Link>
            }
          />
        </Section>
      ) : (
        dayRoutines.map((r) => {
          const c = comps.get(completionId(date, r.id));
          const done = routineDone(r, c);
          const total = r.steps.length;
          const minutes = r.steps.reduce((n, s) => n + s.durationMin, 0);
          const open = openRoutine[r.id] ?? (firstIncomplete ? firstIncomplete.id === r.id : false);
          return (
            <Section key={r.id}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenRoutine((o) => ({ ...o, [r.id]: !open }))}
                className="mb-3 block w-full text-left"
              >
                <div className="flex items-baseline justify-between">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="text-[19px] font-semibold tracking-[-0.02em]">{r.name}</h2>
                    <span className="num text-[13px] text-muted">{r.time}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[13px] text-muted">
                    <span className="num">
                      {done}/{total}
                    </span>
                    <span>·</span>
                    <span>{minutes} min</span>
                    <Icon name="chevronDown" size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} />
                  </div>
                </div>
                <Bar value={total ? done / total : 0} className="mt-2.5" />
              </button>

              {open && (
                <>
                  <Group>
                    {r.steps.map((s, i) => {
                      const checked = !!c?.done.includes(s.id);
                      const key = `${r.id}:${s.id}`;
                      const expanded = openStep === key;
                      const meta = [s.productId ? productName.get(s.productId) : null, s.quantity, `${s.durationMin} min`].filter(Boolean);
                      return (
                        <div key={s.id} className="flex gap-3 px-3.5 py-3">
                          <div className="pt-0.5">
                            <CheckBox checked={checked} disabled={isFuture} onChange={() => toggleStep(r, s.id)} label={`${s.title}, step ${i + 1}`} />
                          </div>
                          <button type="button" aria-expanded={expanded} onClick={() => setOpenStep(expanded ? null : key)} className="min-w-0 flex-1 text-left">
                            <div className={`font-medium transition-colors ${checked ? "text-muted line-through decoration-faint" : ""}`}>{s.title}</div>
                            <div className="mt-0.5 text-[13px] text-muted">{meta.join(" · ")}</div>
                            {expanded && s.detail && <p className="mt-2 text-[14px] leading-relaxed text-fg/85">{s.detail}</p>}
                          </button>
                          <Icon name="chevronDown" size={15} className={`mt-1 text-faint transition-transform ${expanded ? "rotate-180" : ""}`} />
                        </div>
                      );
                    })}
                  </Group>
                  {!isFuture && (
                    <div className="mt-2 flex justify-end gap-1">
                      {done > 0 && (
                        <Button variant="ghost" size="sm" onClick={() => setDone(r, [])}>
                          Reset
                        </Button>
                      )}
                      {done < total && (
                        <Button variant="ghost" size="sm" onClick={() => setDone(r, r.steps.map((s) => s.id))}>
                          Complete all
                        </Button>
                      )}
                    </div>
                  )}
                </>
              )}
            </Section>
          );
        })
      )}

      {/* Grooming due */}
      {date === today && dueTasks.length > 0 && (
        <Section
          title="Grooming due"
          action={
            <Link href="/grooming" className="text-[13px] text-muted">
              Schedule
            </Link>
          }
        >
          <Group>
            {dueTasks.map((t) => {
              const s = groomingStatus(t, today);
              return (
                <div key={t.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                  <div>
                    <div className="font-medium">{t.name}</div>
                    <div className={`text-[13px] ${s.daysLeft! < 0 ? "text-danger" : "text-muted"}`}>{groomingLabel(s)}</div>
                  </div>
                  <Button size="sm" onClick={() => markGroomed(t)}>
                    Done
                  </Button>
                </div>
              );
            })}
          </Group>
        </Section>
      )}

      <Section>
        <Group>
          <Link href="/insights" className="flex items-center gap-3 px-3.5 py-3 active:bg-raised">
            <Icon name="insights" size={20} className="text-accent" />
            <div className="min-w-0 flex-1">
              <div className="font-medium">Intelligence</div>
              <div className="text-[13px] text-muted">Weekly review, findings and experiments</div>
            </div>
            <Icon name="chevronRight" size={16} className="text-faint" />
          </Link>
        </Group>
      </Section>

      {/* History */}
      <Section title="History">
        <div className="mb-4 grid grid-cols-3 gap-2">
          <Stat label="Streak" value={String(streak)} unit={streak === 1 ? "day" : "days"} />
          <Stat label="7 days" value={p7 === null ? "–" : String(Math.round(p7 * 100))} unit={p7 === null ? "" : "%"} />
          <Stat label="30 days" value={p30 === null ? "–" : String(Math.round(p30 * 100))} unit={p30 === null ? "" : "%"} />
        </div>
        <div className="rounded-lg border border-line bg-surface p-3.5">
          <div className="mb-2 grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((w) => (
              <span key={w} className="text-center text-[10px] font-medium uppercase tracking-wider text-faint">
                {w[0]}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: 35 }, (_, i) => {
              const d = addDays(gridStart, i);
              const future = diffDays(d, today) > 0;
              const p = dayProgress(routines, comps, d, dayStartHour);
              const ratio = p.total ? p.done / p.total : 0;
              return (
                <button
                  key={d}
                  type="button"
                  disabled={future}
                  onClick={() => {
                    select(d);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  aria-label={`${fmtLong(d)}: ${Math.round(ratio * 100)}% complete`}
                  className={`relative h-8 overflow-hidden rounded-[5px] border ${d === date ? "border-fg" : "border-transparent"} ${future ? "opacity-30" : ""} bg-raised`}
                >
                  <span className="absolute inset-0 bg-accent" style={{ opacity: future ? 0 : ratio }} />
                  <span className={`num relative text-[11px] ${ratio > 0.6 ? "text-bg" : "text-muted"}`}>{fromISO(d).getDate()}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[12px] text-faint">Last five weeks. Darker means more of the day&apos;s steps were completed. Tap a day to review it.</p>
        </div>
      </Section>
    </>
  );
}

/** Completion over the last `days` days, not counting days before the first recorded activity. */
function rangeRatio(routines: Routine[], comps: Map<string, Completion>, today: string, days: number, dayStartHour: number): number | null {
  let first = today;
  for (const c of comps.values()) if (c.done.length && c.date < first) first = c.date;
  let done = 0;
  let total = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(today, -i);
    if (d < first) break;
    const p = dayProgress(routines, comps, d, dayStartHour);
    done += p.done;
    total += p.total;
  }
  return total ? done / total : null;
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3.5 py-3">
      <div className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="num text-[24px] font-medium leading-none">{value}</span>
        {unit && <span className="text-[12px] text-muted">{unit}</span>}
      </div>
    </div>
  );
}
