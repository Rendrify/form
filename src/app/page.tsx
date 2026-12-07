"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Art, ArtTile, ProductThumb, groomingArt, type ArtName } from "@/components/Art";
import { Icon } from "@/components/Icon";
import { Bar, Button, CheckBox, EmptyState, Group, IconButton, Loading, PageHeader, Ring, RingLabel, Section, buttonClass, toast } from "@/components/ui";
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

  const day = dayProgress(routines, comps, date, dayStartHour);
  const dayRatio = day.total ? day.done / day.total : 0;
  const productById = new Map(products.map((p) => [p.id, p]));

  return (
    <>
      <PageHeader
        eyebrow={fmtLong(date)}
        title={date === today ? "Today" : fmt(date, { day: "numeric", month: "long" })}
        action={
          <Link href="/routines" aria-label="Edit routines" title="Edit routines" className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-muted active:bg-raised">
            <Icon name="edit" size={18} />
          </Link>
        }
      />

      {/* The day at a glance */}
      <div className="mb-5 flex items-center gap-5 rounded-xl border border-line bg-surface p-5">
        <RingLabel value={dayRatio} size={128} stroke={10}>
          <span className="num text-[32px] font-medium leading-none">
            {Math.round(dayRatio * 100)}
            <span className="text-[15px] text-muted">%</span>
          </span>
          <span className="num mt-1.5 text-[12px] text-muted">
            {day.done}/{day.total} steps
          </span>
        </RingLabel>
        <div className="min-w-0 flex-1 space-y-3.5">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="num text-[26px] font-medium leading-none">{streak}</span>
              <span className="text-[13px] text-muted">day streak</span>
            </div>
          </div>
          <Trend label="7 days" value={p7} />
          <Trend label="30 days" value={p30} />
        </div>
      </div>

      {/* Week */}
      <div className="mb-6">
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
        <div className="mt-1 flex items-center justify-between">
          <IconButton icon="chevronLeft" label="Previous week" onClick={() => setWeekStart(addDays(weekStart, -7))} />
          {date !== today || weekStart !== startOfWeek(today) ? (
            <Button variant="ghost" size="sm" onClick={() => select(today)}>
              Back to today
            </Button>
          ) : (
            <span className="text-[12px] text-faint">
              {fmt(weekStart)} – {fmt(addDays(weekStart, 6))}
            </span>
          )}
          <IconButton icon="chevronRight" label="Next week" disabled={diffDays(addDays(weekStart, 7), today) > 0} onClick={() => setWeekStart(addDays(weekStart, 7))} />
        </div>
      </div>

      {/* Routines */}
      {dayRoutines.length === 0 ? (
        <Section>
          <EmptyState
            art="checklist"
            title="No routines on this day"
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
          const hour = Number(r.time.slice(0, 2));
          return (
            <section key={r.id} className="mb-3 overflow-hidden rounded-xl border border-line bg-surface">
              <button type="button" aria-expanded={open} onClick={() => setOpenRoutine((o) => ({ ...o, [r.id]: !open }))} className="flex w-full items-center gap-3.5 p-3.5 text-left">
                <ArtTile name={hour >= 18 || hour < 5 ? "moon" : "sun"} size={52} />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[18px] font-semibold tracking-[-0.02em]">{r.name}</h2>
                  <div className="num mt-0.5 text-[13px] text-muted">
                    {r.time} · {minutes} min
                  </div>
                </div>
                <RingLabel value={total ? done / total : 0} size={46} stroke={4}>
                  {done === total && total > 0 ? (
                    <Icon name="check" size={18} className="text-accent [stroke-width:2.2]" />
                  ) : (
                    <span className="num text-[12px] text-muted">
                      {done}/{total}
                    </span>
                  )}
                </RingLabel>
              </button>

              {open && (
                <>
                  <div className="divide-y divide-line border-t border-line">
                    {r.steps.map((s, i) => {
                      const checked = !!c?.done.includes(s.id);
                      const key = `${r.id}:${s.id}`;
                      const expanded = openStep === key;
                      const product = s.productId ? productById.get(s.productId) : undefined;
                      const meta = [product ? productName.get(product.id) : null, s.quantity].filter(Boolean);
                      return (
                        <div key={s.id} className="px-3.5 py-2.5">
                          <div className="flex items-center gap-3">
                            <button type="button" aria-expanded={expanded} onClick={() => setOpenStep(expanded ? null : key)} className={`flex min-w-0 flex-1 items-center gap-3 text-left transition-opacity ${checked ? "opacity-50" : ""}`}>
                              {product ? (
                                <ProductThumb product={product} size={44} />
                              ) : (
                                <span className="num flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-raised text-[15px] text-muted">{i + 1}</span>
                              )}
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium">{s.title}</span>
                                <span className="block truncate text-[13px] text-muted">{meta.length ? meta.join(" · ") : `${s.durationMin} min`}</span>
                              </span>
                            </button>
                            <CheckBox round checked={checked} disabled={isFuture} onChange={() => toggleStep(r, s.id)} label={`${s.title}, step ${i + 1}`} />
                          </div>
                          {expanded && (
                            <p className="mt-2 pl-14 text-[14px] leading-relaxed text-fg/85">
                              {s.detail} <span className="num whitespace-nowrap text-[13px] text-muted">{s.durationMin} min</span>
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {!isFuture && (
                    <div className="flex justify-end gap-1 border-t border-line px-2 py-1.5">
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
            </section>
          );
        })
      )}

      {/* Grooming due */}
      {date === today && dueTasks.length > 0 && (
        <Section title="Due" className="mt-6">
          <Group className="rounded-xl">
            {dueTasks.map((t) => {
              const s = groomingStatus(t, today);
              return (
                <div key={t.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <ArtTile name={groomingArt(t.name)} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{t.name}</div>
                    <div className={`text-[13px] ${s.daysLeft! < 0 ? "text-danger" : "text-muted"}`}>{groomingLabel(s)}</div>
                  </div>
                  <CheckBox round checked={false} onChange={() => markGroomed(t)} label={`${t.name} done`} />
                </div>
              );
            })}
          </Group>
        </Section>
      )}

      {planned.length > 0 && (
        <Section title="This week's plan" className="mt-6">
          <Group className="rounded-xl">
            {planned.map((item) => (
              <div key={item.id} className="flex items-center gap-3 px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <div className={`font-medium ${item.done ? "text-muted line-through decoration-faint" : ""}`}>{item.text}</div>
                  <div className="text-[13px] text-muted">{item.reason}</div>
                </div>
                <CheckBox round checked={!!item.done} disabled={isFuture} onChange={() => togglePlanned(item.id)} label={item.text} />
              </div>
            ))}
          </Group>
        </Section>
      )}

      {/* Shortcuts to everything that is not on the tab bar */}
      <nav aria-label="Shortcuts" className="mt-6 mb-8 grid grid-cols-4 gap-2">
        {SHORTCUTS.map((s) => (
          <Link key={s.href} href={s.href} className="flex flex-col items-center gap-2 rounded-xl border border-line bg-surface px-1 pt-3.5 pb-3 active:bg-raised">
            <Art name={s.art} size={36} className="text-fg/80" />
            <span className="text-[12px] font-medium">{s.label}</span>
          </Link>
        ))}
      </nav>

      {/* History */}
      <Section title="Last five weeks">
        <div className="rounded-xl border border-line bg-surface p-3.5">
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
          <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-faint">
            0%
            {[0.15, 0.4, 0.7, 1].map((o) => (
              <span key={o} className="h-3 w-3 rounded-[3px] bg-accent" style={{ opacity: o }} />
            ))}
            100%
          </div>
        </div>
      </Section>
    </>
  );
}

const SHORTCUTS: { href: string; label: string; art: ArtName }[] = [
  { href: "/skin", label: "Skin", art: "skin" },
  { href: "/grooming", label: "Grooming", art: "scissors" },
  { href: "/goals", label: "Goals", art: "goals" },
  { href: "/insights", label: "Insights", art: "insights" },
];

function Trend({ label, value }: { label: string; value: number | null }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-[12px]">
        <span className="text-muted">{label}</span>
        <span className="num">{value === null ? "–" : `${Math.round(value * 100)}%`}</span>
      </div>
      <Bar value={value ?? 0} className="h-1.5" />
    </div>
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
