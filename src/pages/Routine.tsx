import { useState } from "react";
import { Icon } from "@/components/Icon";
import { TaskEditSheet, TaskSheet, newTask, viaLabel } from "@/components/TaskParts";
import { Bar, Button, Loading, confirmAction } from "@/components/ui";
import { setFixaPreset, setStatus, startNewFixaRound, undo } from "@/lib/actions";
import { saveSettings, useDay, usePresets, useSettings } from "@/lib/hooks";
import { href, navigate } from "@/lib/router";
import { allViews, progressOf, viewRoutine, type Day, type TaskView } from "@/lib/schedule";
import { CATEGORIES, CATEGORY_LABEL, ROUTINE_LABEL, type RoutineKey, type Task } from "@/lib/types";

/** The one line under a step's name: what happened to it, or what to use. */
function subline(view: TaskView, day: Day): { text: string; tone: string } {
  const done = view.status === "done";
  const via = viaLabel(view);
  if (via) return { text: via, tone: "text-accent" };
  if (view.status === "skipped" || view.status === "notNeeded") return { text: "Hoppade över", tone: "text-muted" };
  if (view.unavailable && !done) return { text: view.product?.ownership === "confirm" ? "Bekräfta produkt" : "Saknas", tone: "text-warn" };
  if (view.note && !done) return { text: view.note, tone: "text-muted" };
  if (view.earlier && !done) return { text: "Gjort tidigare i dag", tone: "text-muted" };

  // The product name only when the title does not already say it.
  const pn = view.product?.name;
  const same = !!pn && (view.title.toLowerCase().includes(pn.toLowerCase()) || pn.toLowerCase().includes(view.title.toLowerCase()));
  const quantity = view.quantity || (view.task.special === "selftan" ? `${day.selftan.drops} droppar` : "");
  return { text: [same ? "" : pn, quantity, view.optional && !done ? "Valfritt" : ""].filter(Boolean).join(" · "), tone: "text-muted" };
}

function TaskRow({ view, routine, day, onOpen }: { view: TaskView; routine: RoutineKey; day: Day; onOpen: () => void }) {
  const done = view.status === "done";
  const settled = view.status === "skipped" || view.status === "notNeeded";
  const assess = view.tan?.kind === "due" && view.tan.assessFirst;
  const sub = subline(view, day);

  const toggle = async () => {
    if (done || settled) return undo(view, day);
    if (assess || view.unavailable) return onOpen();
    await setStatus(view, routine, day, "done");
  };

  return (
    <li className="flex items-center">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`${view.title}: ${done ? "klar" : "markera som klar"}`}
        onClick={toggle}
        className="flex h-[60px] w-[56px] shrink-0 items-center justify-center"
      >
        <span
          className={`flex h-[30px] w-[30px] items-center justify-center rounded-full border-[1.5px] transition-colors ${
            done ? "border-accent bg-accent text-bg" : settled ? "border-faint text-faint" : view.optional || view.unavailable ? "border-dashed border-faint" : "border-faint"
          }`}
        >
          {done ? <Icon name="check" size={17} className="[stroke-width:2.4]" /> : settled ? <Icon name="skip" size={13} /> : null}
        </span>
      </button>
      <button type="button" onClick={onOpen} className="min-h-[60px] min-w-0 flex-1 py-2.5 pr-4 text-left">
        <div className={`text-[16px] leading-snug ${done || settled ? "text-muted" : ""}`}>{view.title}</div>
        {sub.text && <div className={`truncate text-[13px] ${sub.tone}`}>{sub.text}</div>}
      </button>
    </li>
  );
}

function PresetPicker({ day }: { day: Day }) {
  const presets = usePresets();
  const settings = useSettings();
  if (!presets.length) return null;
  return (
    <div className="no-scrollbar -mx-5 mb-2 flex gap-1.5 overflow-x-auto px-5">
      {presets.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={p.id === day.preset}
          onClick={async () => {
            // The chosen style is remembered until another one is picked.
            await setFixaPreset(day, p.id);
            await saveSettings(settings, { defaultPreset: p.id });
          }}
          className={`h-9 shrink-0 rounded-full border px-3.5 text-[14px] font-medium transition-colors ${p.id === day.preset ? "border-fg bg-fg text-bg" : "border-line text-muted"}`}
        >
          {p.name}
        </button>
      ))}
    </div>
  );
}

export function Routine({ routine }: { routine: RoutineKey }) {
  const day = useDay();
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<Task | null>(null);
  if (!day) return <Loading />;

  const view = viewRoutine(routine, day);
  const views = allViews(view);
  const p = progressOf(views);
  const openView = views.find((v) => v.task.id === open) ?? null;
  const run = day.runs[routine] ?? 1;
  const started = day.events.some((e) => e.date === day.date && e.routine === routine && e.run === run);

  return (
    <>
      <a href={href("/")} className="-ml-1 mb-3 inline-flex h-9 items-center gap-0.5 text-[15px] text-muted">
        <Icon name="chevronLeft" size={20} />
        Rutiner
      </a>
      <header className="mb-5">
        <div className="flex items-end justify-between gap-3">
          <h1 className="text-[32px] font-bold leading-none tracking-[-0.035em]">{ROUTINE_LABEL[routine]}</h1>
          <span className="num text-[15px] text-muted">{p.total ? `${p.done} av ${p.total}` : ""}</span>
        </div>
        <Bar value={p.ratio ?? 0} className="mt-4" />
      </header>

      <Button variant="primary" block onClick={() => navigate(`/rutin/${routine}/guide`)} className="mb-7 h-12">
        <Icon name="play" size={16} />
        {started ? "Fortsätt" : "Starta rutin"}
      </Button>

      {CATEGORIES.map((c) => (
        <section key={c} className="mb-6">
          <h2 className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">{CATEGORY_LABEL[c]}</h2>
          {routine === "fixa" && c === "har" && <PresetPicker day={day} />}
          {view[c].length === 0 ? (
            <p className="text-[14px] text-faint">Inget i dag.</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {view[c].map((v) => (
                <TaskRow key={v.task.id} view={v} routine={routine} day={day} onOpen={() => setOpen(v.task.id)} />
              ))}
            </ul>
          )}
        </section>
      ))}

      <div className="flex gap-2">
        <Button block onClick={() => setAdding(newTask(routine, "hud", Math.max(0, ...day.tasks.filter((t) => t.routine === routine).map((t) => t.order)) + 1))}>
          <Icon name="plus" size={16} />
          Lägg till steg
        </Button>
        {routine === "fixa" && started && (
          <Button
            block
            onClick={async () => {
              if (await confirmAction({ title: "Börja om Fixa mig?", body: "Stegen blir omarkerade. Sådant som bara görs en gång om dagen, som Self Tan och rakning, är fortfarande klart.", confirmLabel: "Börja om" })) {
                await startNewFixaRound(day);
              }
            }}
          >
            Börja om
          </Button>
        )}
      </div>

      {openView && <TaskSheet key={openView.task.id} view={openView} routine={routine} day={day} onClose={() => setOpen(null)} />}
      {adding && <TaskEditSheet isNew task={adding} onClose={() => setAdding(null)} />}
    </>
  );
}
