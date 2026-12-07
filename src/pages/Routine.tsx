import { useState } from "react";
import { ProductThumb } from "@/components/Art";
import { Icon } from "@/components/Icon";
import { STATUS_LABEL, TaskEditSheet, TaskSheet, newTask, viaLabel } from "@/components/TaskParts";
import { Badge, Bar, Button, Loading, confirmAction, toast } from "@/components/ui";
import { setFixaPreset, setStatus, startNewFixaRound, undo } from "@/lib/actions";
import { saveSettings, useDay, usePresets, useSettings } from "@/lib/hooks";
import { href, navigate } from "@/lib/router";
import { allViews, progressOf, viewRoutine, type Day, type TaskView } from "@/lib/schedule";
import { CATEGORIES, CATEGORY_LABEL, ROUTINE_LABEL, ROUTINE_MINUTES, type Category, type RoutineKey, type Task } from "@/lib/types";

function TaskRow({ view, routine, day, onOpen }: { view: TaskView; routine: RoutineKey; day: Day; onOpen: () => void }) {
  const done = view.status === "done";
  const settled = view.status === "skipped" || view.status === "notNeeded";
  const assess = view.tan?.kind === "due" && view.tan.assessFirst;

  const toggle = async () => {
    if (done || settled) return undo(view, day);
    if (assess || view.unavailable) return onOpen();
    await setStatus(view, routine, day, "done");
  };

  // The product name only when the title does not already say it.
  const pn = view.product?.name;
  const same = !!pn && (view.title.toLowerCase().includes(pn.toLowerCase()) || pn.toLowerCase().includes(view.title.toLowerCase()));
  const sub = [same ? "" : pn, view.quantity || (view.task.special === "selftan" ? `${day.selftan.drops} droppar` : "")].filter(Boolean).join(" · ");
  const via = viaLabel(view);

  return (
    <li className={`flex items-center gap-1 ${view.unavailable && !done ? "opacity-55" : ""}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`${view.title}: ${done ? "klar" : "markera som klar"}`}
        onClick={toggle}
        className="flex h-[60px] w-[52px] shrink-0 items-center justify-center"
      >
        <span
          className={`flex h-[30px] w-[30px] items-center justify-center rounded-full border-[1.5px] transition-colors ${
            done ? "border-accent bg-accent text-bg" : settled ? "border-faint text-faint" : view.optional ? "border-dashed border-faint" : "border-faint"
          }`}
        >
          {done ? <Icon name="check" size={17} className="[stroke-width:2.4]" /> : settled ? <Icon name="skip" size={13} /> : null}
        </span>
      </button>
      <button type="button" onClick={onOpen} className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2 pr-3 text-left">
        <div className="min-w-0 flex-1">
          <div className={`text-[16px] leading-snug ${done || settled ? "text-muted" : ""}`}>{view.title}</div>
          {sub && <div className="truncate text-[13px] text-muted">{sub}</div>}
          {(via || view.note || settled || view.optional || view.unavailable || view.earlier) && (
            <div className="mt-1 flex flex-wrap gap-1">
              {via && <Badge tone="accent">{via}</Badge>}
              {view.note && <Badge tone="accent">{view.note}</Badge>}
              {settled && <Badge>{STATUS_LABEL[view.status as "skipped" | "notNeeded"]}</Badge>}
              {view.unavailable && <Badge tone="warn">{view.product?.ownership === "confirm" ? "Bekräfta produkt" : "Saknas"}</Badge>}
              {view.optional && !done && !settled && <Badge>Valfritt</Badge>}
              {view.earlier && !done && <Badge>Gjort tidigare i dag</Badge>}
            </div>
          )}
        </div>
        {view.product?.image && <ProductThumb product={view.product} size={40} />}
        <Icon name="chevronRight" size={16} className="text-faint" />
      </button>
    </li>
  );
}

function CategorySection({
  category,
  views,
  routine,
  day,
  onOpen,
  extra,
}: {
  category: Category;
  views: TaskView[];
  routine: RoutineKey;
  day: Day;
  onOpen: (v: TaskView) => void;
  extra?: React.ReactNode;
}) {
  const p = progressOf(views);
  const [open, setOpen] = useState(true);
  const [adding, setAdding] = useState<Task | null>(null);
  return (
    <section className="mb-3 overflow-hidden rounded-xl border border-line bg-surface">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex h-14 w-full items-center gap-3 px-4 text-left">
        <span className="flex-1 text-[17px] font-semibold tracking-[-0.01em]">{CATEGORY_LABEL[category]}</span>
        <span className={`num text-[14px] ${p.ratio === 1 ? "text-accent" : "text-muted"}`}>{p.total ? `${p.done}/${p.total}` : views.length ? "Valfritt" : ""}</span>
        <Icon name="chevronDown" size={18} className={`text-faint transition-transform ${open ? "" : "-rotate-90"}`} />
      </button>
      {open && (
        <div className="border-t border-line">
          {extra}
          {views.length === 0 ? (
            <p className="px-4 py-4 text-[14px] text-muted">Inget i dag.</p>
          ) : (
            <ul className="divide-y divide-line">
              {views.map((v) => (
                <TaskRow key={v.task.id} view={v} routine={routine} day={day} onOpen={() => onOpen(v)} />
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => setAdding(newTask(routine, category, Math.max(0, ...day.tasks.filter((t) => t.routine === routine).map((t) => t.order)) + 1))}
            className="flex h-11 w-full items-center gap-2 border-t border-line px-4 text-[14px] text-muted active:bg-raised"
          >
            <Icon name="plus" size={16} />
            Lägg till steg
          </button>
        </div>
      )}
      {adding && <TaskEditSheet isNew task={adding} onClose={() => setAdding(null)} />}
    </section>
  );
}

function PresetPicker({ day }: { day: Day }) {
  const presets = usePresets();
  const settings = useSettings();
  const current = presets.find((p) => p.id === day.preset);
  if (!presets.length) return null;
  return (
    <div className="border-b border-line px-4 py-3">
      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === day.preset}
            onClick={() => setFixaPreset(day, p.id)}
            className={`h-9 shrink-0 rounded-full border px-3.5 text-[14px] font-medium transition-colors ${p.id === day.preset ? "border-fg bg-fg text-bg" : "border-line text-muted"}`}
          >
            {p.id} · {p.name}
          </button>
        ))}
      </div>
      {current && <p className="mt-2 text-[13px] leading-snug text-muted">{current.description}</p>}
      {settings.defaultPreset !== day.preset && (
        <button type="button" onClick={() => saveSettings(settings, { defaultPreset: day.preset }).then(() => toast(`${current?.name} är standard nu`))} className="mt-1 h-9 text-[13px] font-medium text-accent">
          Använd som standard
        </button>
      )}
    </div>
  );
}

export function Routine({ routine }: { routine: RoutineKey }) {
  const day = useDay();
  const settings = useSettings();
  const [open, setOpen] = useState<string | null>(null);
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
          <span className="num text-[14px] text-muted">
            {p.total ? `${p.done} av ${p.total}` : ""}
          </span>
        </div>
        <p className="num mt-2 text-[14px] text-muted">
          {routine === "fixa" ? "När du har duschat eller ska iväg" : settings.times[routine]} · {ROUTINE_MINUTES[routine]}
          {routine === "fixa" && run > 1 ? ` · omgång ${run}` : ""}
        </p>
        <Bar value={p.ratio ?? 0} className="mt-4" />
      </header>

      <div className="mb-5 flex gap-2">
        <Button variant="primary" block onClick={() => navigate(`/rutin/${routine}/guide`)} className="h-12">
          <Icon name="play" size={16} />
          {started ? "Fortsätt guidat" : "Starta rutin"}
        </Button>
        {routine === "fixa" && started && (
          <Button
            className="h-12"
            onClick={async () => {
              if (await confirmAction({ title: "Börja en ny omgång?", body: "Det du redan har gjort finns kvar i historiken. Sådant som bara görs en gång om dagen, som Self Tan och rakning, visas fortfarande som klart.", confirmLabel: "Ny omgång" })) {
                await startNewFixaRound(day);
              }
            }}
          >
            Ny omgång
          </Button>
        )}
      </div>

      {CATEGORIES.map((c) => (
        <CategorySection
          key={c}
          category={c}
          views={view[c]}
          routine={routine}
          day={day}
          onOpen={(v) => setOpen(v.task.id)}
          extra={
            routine === "fixa" && c === "har" ? (
              <PresetPicker day={day} />
            ) : routine === "morgon" && c === "har" ? (
              <a href={href("/rutin/fixa/guide")} className="flex h-12 items-center gap-2 border-b border-line px-4 text-[14px] font-medium text-accent active:bg-raised">
                <Icon name="play" size={14} />
                Starta Fixa mig för en hel styling
              </a>
            ) : c === "hud" ? (
              <a href={href("/hud")} className="flex h-11 items-center justify-between border-b border-line px-4 text-[13px] text-muted active:bg-raised">
                Self Tan och behandling
                <Icon name="chevronRight" size={15} />
              </a>
            ) : null
          }
        />
      ))}

      {openView && <TaskSheet key={openView.task.id} view={openView} routine={routine} day={day} onClose={() => setOpen(null)} />}
    </>
  );
}
