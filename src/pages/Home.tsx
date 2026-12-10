import { Icon } from "@/components/Icon";
import { HeaderActions } from "@/components/Shell";
import { Group, Loading, PageHeader, Ring } from "@/components/ui";
import { fmtLong } from "@/lib/dates";
import { useDay } from "@/lib/hooks";
import { href } from "@/lib/router";
import { allViews, progressOf, viewRoutine, type Day } from "@/lib/schedule";
import { ROUTINE_LABEL, ROUTINES, type RoutineKey } from "@/lib/types";

function RoutineRow({ routine, day }: { routine: RoutineKey; day: Day }) {
  const p = progressOf(allViews(viewRoutine(routine, day)));
  const run = day.runs[routine] ?? 1;
  const started = day.events.some((e) => e.date === day.date && e.routine === routine && e.run === run);
  const complete = p.ratio === 1;
  const status = complete ? "Klar" : routine === "fixa" && !started ? "Vid behov" : `${p.done} av ${p.total}`;

  return (
    <a href={href(`/rutin/${routine}`)} className="flex min-h-[88px] items-center gap-4 px-4 py-3 active:bg-raised">
      <div className="relative">
        <Ring value={p.ratio ?? 0} size={48} stroke={3.5} />
        {complete && (
          <span className="absolute inset-0 flex items-center justify-center text-accent">
            <Icon name="check" size={20} className="[stroke-width:2.2]" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 whitespace-nowrap text-[20px] font-semibold tracking-[-0.02em]">{ROUTINE_LABEL[routine]}</div>
      <div className={`num text-right text-[15px] ${complete ? "font-medium text-accent" : "text-muted"}`}>{status}</div>
      <Icon name="chevronRight" size={18} className="text-faint" />
    </a>
  );
}

export function Home() {
  const day = useDay();
  if (!day) return <Loading />;
  return (
    <>
      <PageHeader eyebrow={fmtLong(day.date)} title="Rutiner" action={<HeaderActions />} />
      <Group>
        {ROUTINES.map((r) => (
          <RoutineRow key={r} routine={r} day={day} />
        ))}
      </Group>
    </>
  );
}
