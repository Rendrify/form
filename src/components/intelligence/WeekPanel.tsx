"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useState } from "react";
import { Button, CheckBox, EmptyState, Group, IconButton, Section, toast } from "@/components/ui";
import { addDays, diffDays, fmt, startOfWeek } from "@/lib/dates";
import { put, remove } from "@/lib/db";
import { undoChange, type ChangeRecord } from "@/lib/intelligence/actions";
import { timeProposals } from "@/lib/intelligence/changes";
import type { Dataset, Finding } from "@/lib/intelligence/core";
import { recommend, type Experiment } from "@/lib/intelligence/experiments";
import { buildPlan, planWeek, weekReview, type Plan } from "@/lib/intelligence/review";
import { ProposalCard } from "./cards";
import { experimentProposals } from "./ExperimentPanel";

interface Props {
  data: Dataset;
  findings: Finding[];
  experiments: Experiment[];
  plans: Plan[];
  changes: ChangeRecord[];
  dismissed: string[];
}

export function WeekPanel({ data, findings, experiments, plans, changes, dismissed }: Props) {
  const thisWeek = startOfWeek(data.today);
  const lastWeek = addDays(thisWeek, -7);
  // Open on the last full week, unless it is empty and this week is not.
  const [picked, setPicked] = useState<string | null>(null);
  const weekStart = picked ?? (weekReview(data, lastWeek).empty && !weekReview(data, thisWeek).empty ? thisWeek : lastWeek);
  const review = weekReview(data, weekStart);
  const highlights = findings.filter((f) => f.status === "finding").slice(0, 4);
  const proposals = [...timeProposals(data).filter((p) => !dismissed.includes(p.key)), ...experimentProposals(data, experiments, dismissed)];

  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[14px] font-medium">
          {fmt(weekStart)} – {fmt(review.end)}
          {weekStart === thisWeek && <span className="font-normal text-muted"> · in progress</span>}
        </span>
        <div className="flex">
          <IconButton icon="chevronLeft" label="Earlier week" onClick={() => setPicked(addDays(weekStart, -7))} />
          <IconButton icon="chevronRight" label="Later week" disabled={diffDays(addDays(weekStart, 7), thisWeek) > 0} onClick={() => setPicked(addDays(weekStart, 7))} />
        </div>
      </div>

      <Section title="Compared with the week before">
        {review.empty ? (
          <EmptyState title="Nothing recorded this week" body="A review needs entries to summarise. Tick a routine, log a trial or add a skin entry." />
        ) : (
          <div className="rounded-lg border border-line bg-surface px-3.5 py-1">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-faint">
                  <th className="py-2 text-left font-medium">Measure</th>
                  <th className="py-2 text-right font-medium">Week</th>
                  <th className="py-2 text-right font-medium">Before</th>
                  <th className="py-2 text-right font-medium">Change</th>
                </tr>
              </thead>
              <tbody className="num">
                {review.rows.map((r) => (
                  <tr key={r.label} className="border-t border-line">
                    <td className="py-2 font-sans">{r.label}</td>
                    <td className="py-2 text-right">{r.current}</td>
                    <td className="py-2 text-right text-muted">{r.previous}</td>
                    <td className="py-2 text-right text-muted">{r.change ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {review.milestones.length > 0 && <p className="mt-2 text-[13px] text-muted">Milestones reached: {review.milestones.map((m) => m.text).join(", ")}.</p>}
        {review.photoCount > 0 && (
          <p className="mt-1 text-[13px] text-muted">
            {review.photoCount} progress {review.photoCount === 1 ? "photo" : "photos"} added.
          </p>
        )}
        {review.overdue.length > 0 && <p className="mt-1 text-[13px] text-danger">Due now: {review.overdue.join(", ")}.</p>}
      </Section>

      {review.pairs.length > 0 && (
        <Section title="Photos to compare">
          {review.pairs.map((p) => (
            <Link key={p.later.id} href="/progress" className="mb-3 block">
              <div className="grid grid-cols-2 gap-1.5">
                {[p.earlier, p.later].map((photo) => (
                  <figure key={photo.id}>
                    <img src={photo.thumb} alt={`${photo.area}, ${fmt(photo.date)}`} className="aspect-[3/4] w-full rounded-md object-cover" />
                    <figcaption className="num mt-1 text-[12px] text-muted">{fmt(photo.date)}</figcaption>
                  </figure>
                ))}
              </div>
              <p className="mt-1 text-[12px] text-faint">
                {p.later.area}, {p.days} days apart. You judge the difference; FORM does not analyse photos.
              </p>
            </Link>
          ))}
        </Section>
      )}

      <Section title="Current findings">
        {highlights.length ? (
          <Group>
            {highlights.map((f) => (
              <div key={f.id} className="px-3.5 py-2.5">
                <p className="text-[14px] font-medium">{f.headline}</p>
                <p className="text-[12px] text-faint">
                  {f.evidence?.kind === "correlation" ? "Correlation, not proof of cause" : "From your records"}
                  {f.evidence ? ` · ${f.evidence.basis}` : ""}
                </p>
              </div>
            ))}
          </Group>
        ) : (
          <p className="text-[13px] text-muted">No patterns clear enough to report yet.</p>
        )}
      </Section>

      <PlanSection data={data} experiments={experiments} plans={plans} dismissed={dismissed} />

      {proposals.length > 0 && (
        <Section title="Routine changes awaiting approval">
          <div className="space-y-2">
            {proposals.map((p) => (
              <ProposalCard key={p.key} proposal={p} data={data} dismissed={dismissed} />
            ))}
          </div>
        </Section>
      )}

      {changes.length > 0 && (
        <Section title="Changes you approved">
          <Group>
            {[...changes]
              .sort((a, b) => b.at - a.at)
              .slice(0, 8)
              .map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[14px]">{c.title}</p>
                    <p className="text-[12px] text-faint">{new Date(c.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</p>
                  </div>
                  <Button size="sm" onClick={async () => toast((await undoChange(c.id)) ? "Change undone" : "Edited since, so it cannot be undone here")}>
                    Undo
                  </Button>
                </div>
              ))}
          </Group>
        </Section>
      )}
    </>
  );
}

function PlanSection({ data, experiments, plans, dismissed }: Pick<Props, "data" | "experiments" | "plans" | "dismissed">) {
  const week = planWeek(data.today);
  const approved = plans.find((p) => p.id === week);
  const [skipped, setSkipped] = useState<string[]>([]);
  const days = approved?.days ?? buildPlan(data, week, experiments.find((e) => e.status === "active"), recommend(data, experiments, dismissed));
  const total = days.reduce((n, d) => n + d.items.filter((i) => !skipped.includes(i.id)).length, 0);

  const approve = async () => {
    const chosen = days.map((d) => ({ date: d.date, items: d.items.filter((i) => !skipped.includes(i.id)) }));
    await put<Plan>("plans", { id: week, approvedAt: Date.now(), days: chosen });
    toast("Plan approved. It now shows on Today.");
  };

  return (
    <Section
      title={`${approved ? "Your plan" : "Suggested plan"} · ${fmt(week)} – ${fmt(addDays(week, 6))}`}
      action={
        approved && (
          <Button size="sm" variant="ghost" onClick={() => void remove("plans", week)}>
            Discard
          </Button>
        )
      }
    >
      {days.every((d) => !d.items.length) ? (
        <p className="text-[13px] text-muted">Nothing to schedule yet. Log a grooming task or a hair trial and a plan takes shape.</p>
      ) : (
        <>
          <Group>
            {days
              .filter((d) => d.items.length)
              .map((d) => (
                <div key={d.date} className="px-3.5 py-2.5">
                  <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.09em] text-muted">{fmt(d.date, { weekday: "long", day: "numeric", month: "short" })}</p>
                  {d.items.map((item) => (
                    <div key={item.id} className="flex items-start gap-3 py-1.5">
                      {!approved && (
                        <CheckBox
                          checked={!skipped.includes(item.id)}
                          onChange={(on) => setSkipped((s) => (on ? s.filter((x) => x !== item.id) : [...s, item.id]))}
                          label={`Include ${item.text}, ${fmt(d.date)}`}
                        />
                      )}
                      <div className="min-w-0">
                        <p className={`text-[14px] ${skipped.includes(item.id) || item.done ? "text-faint line-through" : ""}`}>{item.text}</p>
                        <p className="text-[12px] text-faint">{item.reason}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
          </Group>
          {!approved && (
            <div className="mt-3">
              <Button variant="primary" block disabled={!total} onClick={approve}>
                Approve plan ({total} {total === 1 ? "item" : "items"})
              </Button>
              <p className="mt-2 text-[12px] text-faint">Untick anything you do not want. Approving adds these to Today; it does not edit your routines.</p>
            </div>
          )}
        </>
      )}
    </Section>
  );
}
