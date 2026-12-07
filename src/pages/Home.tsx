import { Icon } from "@/components/Icon";
import { HeaderActions } from "@/components/Shell";
import { Group, Loading, PageHeader, Ring, Section } from "@/components/ui";
import { fmtLong, fmtTime, relDay } from "@/lib/dates";
import { useDay, useSettings } from "@/lib/hooks";
import { href } from "@/lib/router";
import { allViews, progressOf, scheduledOn, viewRoutine, type Day } from "@/lib/schedule";
import { nextPlanned, tanState } from "@/lib/selftan";
import { ROUTINE_LABEL, ROUTINE_MINUTES, ROUTINES, type RoutineKey, type TaskEvent } from "@/lib/types";

function lastFixa(events: TaskEvent[], today: string): TaskEvent | undefined {
  return events.filter((e) => e.routine === "fixa" && e.status === "done" && e.date < today).reduce<TaskEvent | undefined>((a, e) => (!a || e.at > a.at ? e : a), undefined);
}

function RoutineRow({ routine, day }: { routine: RoutineKey; day: Day }) {
  const settings = useSettings();
  const views = allViews(viewRoutine(routine, day));
  const p = progressOf(views);
  const run = day.runs[routine] ?? 1;
  const started = day.events.some((e) => e.date === day.date && e.routine === routine && e.run === run);
  const complete = p.ratio === 1;
  const time = routine === "fixa" ? null : settings.times[routine];

  let status: string;
  if (complete) status = "Klar";
  else if (routine === "fixa" && !started) {
    const last = lastFixa(day.events, day.date);
    status = last ? `Senast ${relDay(last.date, day.date)}` : "Vid behov";
  } else status = `${p.done} av ${p.total}`;

  return (
    <a href={href(`/rutin/${routine}`)} className="flex min-h-[84px] items-center gap-4 px-4 py-3 active:bg-raised">
      <div className="relative">
        <Ring value={p.ratio ?? 0} size={46} stroke={3.5} />
        {complete && (
          <span className="absolute inset-0 flex items-center justify-center text-accent">
            <Icon name="check" size={20} className="[stroke-width:2.2]" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="whitespace-nowrap text-[19px] font-semibold tracking-[-0.02em]">{ROUTINE_LABEL[routine]}</div>
        <div className="num mt-0.5 text-[13px] text-muted">
          {time ? `${time} · ` : ""}
          {ROUTINE_MINUTES[routine]}
        </div>
      </div>
      <div className={`num text-right text-[14px] ${complete ? "font-medium text-accent" : "text-muted"}`}>{status}</div>
      <Icon name="chevronRight" size={18} className="text-faint" />
    </a>
  );
}

export function Home() {
  const day = useDay();
  if (!day) return <Loading />;

  const tan = tanState(day.selftan, day.tanLogs, day.date);
  // Recurring tasks that fall on today, e.g. hair wash or changing the pillowcase.
  const recurring = day.tasks.filter((t) => t.enabled && t.schedule.kind === "days" && scheduledOn(t, day.date));
  const doneIds = new Set(day.events.filter((e) => e.date === day.date && e.status !== "skipped").map((e) => e.taskId));

  return (
    <>
      <PageHeader eyebrow={fmtLong(day.date)} title="Rutiner" action={<HeaderActions />} />

      <Group className="mb-3">
        {ROUTINES.map((r) => (
          <RoutineRow key={r} routine={r} day={day} />
        ))}
      </Group>
      <a href={href("/rutin/fixa/guide")} className="mb-8 flex h-12 items-center justify-center gap-2 rounded-xl bg-fg text-[15px] font-semibold text-bg active:opacity-80">
        <Icon name="play" size={16} />
        Starta Fixa mig
      </a>

      <Section title="I dag">
        <Group>
          {tan.kind !== "off" && (
            <a href={href("/hud")} className="flex min-h-[56px] items-center gap-3 px-4 active:bg-raised">
              <span className="flex-1 text-[15px]">Self Tan</span>
              <span className={`num text-[14px] ${tan.kind === "done" ? "text-accent" : tan.kind === "due" ? "text-fg" : "text-muted"}`}>
                {tan.kind === "done"
                  ? `Klart i dag ${fmtTime(tan.log.at)}`
                  : tan.kind === "due"
                    ? `Planerad i dag · ${ROUTINE_LABEL[day.selftan.preferred]}`
                    : tan.kind === "paused"
                      ? "Pausad"
                      : (() => {
                          const next = nextPlanned(day.selftan, day.tanLogs, day.date);
                          return next ? `Nästa ${relDay(next, day.date)}` : "Ingen planerad";
                        })()}
              </span>
              <Icon name="chevronRight" size={16} className="text-faint" />
            </a>
          )}
          {recurring.map((t) => (
            <a key={t.id} href={href(`/rutin/${t.routine}`)} className="flex min-h-[56px] items-center gap-3 px-4 active:bg-raised">
              <span className="flex-1 text-[15px]">{t.title}</span>
              <span className={`text-[14px] ${doneIds.has(t.id) ? "text-accent" : "text-muted"}`}>{doneIds.has(t.id) ? "Klart" : ROUTINE_LABEL[t.routine]}</span>
              <Icon name="chevronRight" size={16} className="text-faint" />
            </a>
          ))}
          {tan.kind === "off" && recurring.length === 0 && <div className="px-4 py-4 text-[14px] text-muted">Inga veckouppgifter i dag.</div>}
        </Group>
      </Section>
    </>
  );
}
