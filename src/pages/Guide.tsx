import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { AssessLast, TaskDetails } from "@/components/TaskParts";
import { Button, Loading } from "@/components/ui";
import { setStatus } from "@/lib/actions";
import { useDay } from "@/lib/hooks";
import { href, navigate } from "@/lib/router";
import { guidedSteps, progressOf, allViews, viewRoutine } from "@/lib/schedule";
import { CATEGORY_LABEL, ROUTINE_LABEL, type RoutineKey } from "@/lib/types";

function Timer({ minutes }: { minutes: number }) {
  const [end, setEnd] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!end) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [end]);
  const left = end ? Math.max(0, Math.ceil((end - now) / 1000)) : minutes * 60;
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return (
    <button
      type="button"
      onClick={() => {
        setNow(Date.now());
        setEnd(end ? null : Date.now() + minutes * 60_000);
      }}
      className={`num inline-flex h-10 items-center gap-2 rounded-full border px-4 text-[15px] font-medium ${end ? (left === 0 ? "border-accent text-accent" : "border-fg text-fg") : "border-line text-muted"}`}
      aria-label={end ? "Stoppa timern" : "Starta timer"}
    >
      <Icon name="timer" size={17} />
      {end && left === 0 ? "Klart" : `${mm}:${ss}`}
    </button>
  );
}

export function Guide({ routine }: { routine: RoutineKey }) {
  const day = useDay();
  // The order is fixed when guided mode opens, so finished steps keep their place.
  const [order, setOrder] = useState<string[] | null>(null);
  const [index, setIndex] = useState(0);

  const view = useMemo(() => (day ? viewRoutine(routine, day) : null), [day, routine]);
  const steps = useMemo(() => (view ? guidedSteps(view) : []), [view]);

  useEffect(() => {
    if (!view || order) return;
    const ids = steps.map((s) => s.task.id);
    setOrder(ids);
    const first = steps.findIndex((s) => s.status === "open");
    setIndex(first === -1 ? ids.length : first);
  }, [view, steps, order]);

  if (!day || !view || !order) return <Loading />;

  const list = order.map((id) => steps.find((s) => s.task.id === id)).filter((s): s is NonNullable<typeof s> => !!s);
  const total = list.length;
  const step = list[index];
  const p = progressOf(allViews(view));
  const close = () => navigate(`/rutin/${routine}`);

  const advance = () => {
    const next = list.findIndex((s, i) => i > index && s.status === "open");
    setIndex(next === -1 ? total : next);
  };

  return (
    <div className="flex min-h-dvh flex-col pt-[calc(env(safe-area-inset-top)+8px)]">
      <header className="mx-auto w-full max-w-xl px-5">
        <div className="flex h-12 items-center justify-between">
          <span className="text-[13px] font-semibold uppercase tracking-[0.1em] text-muted">
            {step ? `Steg ${index + 1} av ${total}` : ROUTINE_LABEL[routine]}
          </span>
          <a href={href(`/rutin/${routine}`)} className="-mr-2 flex h-11 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-muted active:bg-raised">
            <Icon name="list" size={18} />
            Visa lista
          </a>
        </div>
        <div className="flex gap-1" aria-hidden="true">
          {list.map((s, i) => (
            <span key={s.task.id} className={`h-[3px] flex-1 rounded-full ${s.status === "done" ? "bg-accent" : s.status !== "open" ? "bg-faint" : i === index ? "bg-fg" : "bg-line"}`} />
          ))}
        </div>
      </header>

      {step ? (
        <>
          <div key={step.task.id} className="animate-rise mx-auto w-full max-w-xl flex-1 px-5 pt-7">
            <div className="mb-1 text-[13px] text-muted">{CATEGORY_LABEL[step.task.category]}</div>
            <h1 className="mb-6 text-[30px] font-bold leading-[1.1] tracking-[-0.03em]">{step.title}</h1>
            {step.tan?.kind === "due" && step.tan.assessFirst && <AssessLast />}
            <TaskDetails view={step} day={day} compact />
            <div className="mt-6">
              <Timer key={step.task.id} minutes={Math.max(1, step.task.minutes)} />
            </div>
          </div>
          <footer className="sticky bottom-0 mx-auto mt-6 w-full max-w-xl space-y-2 border-t border-line bg-bg px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
            {step.status === "open" ? (
              <>
                <Button
                  variant="primary"
                  block
                  className="h-14 text-[16px]"
                  disabled={step.tan?.kind === "due" && step.tan.assessFirst}
                  onClick={async () => {
                    await setStatus(step, routine, day, "done");
                    advance();
                  }}
                >
                  Klart — nästa steg
                </Button>
                <div className="flex gap-2">
                  <Button block disabled={index === 0} onClick={() => setIndex(index - 1)}>
                    <Icon name="chevronLeft" size={17} />
                    Föregående
                  </Button>
                  <Button
                    block
                    onClick={async () => {
                      await setStatus(step, routine, day, "skipped");
                      advance();
                    }}
                  >
                    Hoppa över
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-center text-[14px] text-muted">{step.status === "done" ? "Redan klart." : "Överhoppat."}</p>
                <div className="flex gap-2">
                  <Button block disabled={index === 0} onClick={() => setIndex(index - 1)}>
                    <Icon name="chevronLeft" size={17} />
                    Föregående
                  </Button>
                  <Button variant="primary" block onClick={() => setIndex(index + 1)}>
                    Nästa
                  </Button>
                </div>
              </>
            )}
          </footer>
        </>
      ) : (
        <div className="animate-rise mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 text-center">
          <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-accent text-bg">
            <Icon name="check" size={30} className="[stroke-width:2.2]" />
          </span>
          <h1 className="text-[28px] font-bold tracking-[-0.03em]">{p.ratio === 1 || p.total === 0 ? `${ROUTINE_LABEL[routine]} är klar` : "Inga fler steg"}</h1>
          <p className="num mt-2 text-[15px] text-muted">{p.total ? `${p.done} av ${p.total} klara` : "Inget krävs i dag"}</p>
          <div className="mt-8 flex w-full gap-2">
            {total > 0 && (
              <Button block onClick={() => setIndex(0)}>
                Gå igenom igen
              </Button>
            )}
            <Button variant="primary" block onClick={close}>
              Klar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
