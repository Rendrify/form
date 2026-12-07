import { useState } from "react";
import { setStatus, undo } from "@/lib/actions";
import { fmtTime } from "@/lib/dates";
import { put, remove, uid } from "@/lib/db";
import { useCollection } from "@/lib/hooks";
import { href } from "@/lib/router";
import { lastApplication } from "@/lib/selftan";
import type { Day, TaskView } from "@/lib/schedule";
import { CATEGORY_LABEL, OWNERSHIP_LABEL, ROUTINE_LABEL, type Category, type Product, type RoutineKey, type Schedule, type TanLog, type Task } from "@/lib/types";
import { ProductThumb } from "./Art";
import { Icon } from "./Icon";
import { Badge, Button, Field, Note, Scale, Segmented, Select, Sheet, TextArea, TextInput, Toggle, Weekdays, confirmAction, toast } from "./ui";

export const STATUS_LABEL = { skipped: "Hoppade över", notNeeded: "Behövs inte i dag" } as const;

export function scheduleLabel(s: Schedule): string {
  if (s.kind === "daily") return "Varje dag";
  if (s.kind === "asNeeded") return "Vid behov";
  const names = ["mån", "tis", "ons", "tor", "fre", "lör", "sön"];
  if (s.days.length === 7) return "Varje dag";
  if (!s.days.length) return "Ingen dag vald";
  return s.days.map((d) => names[d]).join(", ");
}

/** Where a shared completion came from, e.g. "Klart i Morgon 09:12". */
export function viaLabel(v: TaskView): string | null {
  if (!v.via) return null;
  const where = v.via.taskId ? ROUTINE_LABEL[v.via.routine] : null;
  return `Klart i dag${where ? ` i ${where}` : ""} ${fmtTime(v.via.at)}`;
}

/** Self Tan: the last application must be assessed before another while building colour. */
export function AssessLast({ onDone }: { onDone?: () => void }) {
  const logs = useCollection<TanLog>("tanLogs") ?? [];
  const last = lastApplication(logs);
  if (!last) return null;
  return (
    <div className="mb-5 rounded-lg bg-raised p-4">
      <p className="mb-3 text-[14px] leading-snug">Bedöm först hur färgen från förra gången utvecklades. Lägg inte på mer förrän du har sett resultatet.</p>
      <Scale
        label="Färgen blev"
        value={last.shade ?? 0}
        low="för ljus"
        high="för mörk"
        onChange={async (shade) => {
          await put<TanLog>("tanLogs", { ...last, shade });
          onDone?.();
        }}
      />
    </div>
  );
}

/** The full instructions for a task. Shared by the sheet and guided mode. */
export function TaskDetails({ view, day, compact }: { view: TaskView; day: Day; compact?: boolean }) {
  const p = view.product;
  return (
    <div>
      {p && (
        <div className="mb-5 flex items-center gap-3">
          <ProductThumb product={p} size={compact ? 52 : 60} />
          <div className="min-w-0 flex-1">
            <div className="text-[16px] font-semibold leading-snug">{p.name}</div>
            <div className="text-[13px] text-muted">{p.brand || CATEGORY_LABEL[p.category]}</div>
          </div>
          {p.ownership !== "owned" && <Badge tone="warn">{OWNERSHIP_LABEL[p.ownership]}</Badge>}
        </div>
      )}
      {view.withProducts.length > 0 && (
        <p className="-mt-2 mb-5 text-[14px] text-muted">Tillsammans med {view.withProducts.map((x) => x.name).join(", ")}</p>
      )}

      {(view.quantity || view.task.special === "selftan") && (
        <div className="mb-5">
          <div className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Mängd</div>
          <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">
            {view.task.special === "selftan" ? `${day.selftan.drops} droppar` : view.quantity}
          </div>
          {view.task.special === "selftan" && <div className="text-[13px] text-muted">En startpunkt du kan ändra, inte ett krav.</div>}
        </div>
      )}

      <div className="space-y-3">
        {view.unavailable && <Note tone="warn" icon="alert">{view.unavailable} Steget räknas inte mot dig.</Note>}
        {view.note && <Note>{view.note}. Hoppa över det här steget så återfuktar du inte två gånger.</Note>}
        {view.earlier && (
          <Note icon="clock">
            Gjort tidigare i dag i {ROUTINE_LABEL[view.earlier.routine]} {fmtTime(view.earlier.at)}. Gör om det om det behövs.
          </Note>
        )}
        {view.via && <Note tone="accent" icon="check">{viaLabel(view)}.</Note>}
      </div>

      {view.instructions && <p className={`prose-form mt-5 text-[16px] leading-relaxed ${compact ? "" : ""}`}>{view.instructions}</p>}

      {view.warnings && (
        <div className="mt-5">
          <Note tone="warn" icon="alert">
            <span className="prose-form">{view.warnings}</span>
          </Note>
        </div>
      )}

      {view.task.special === "selftan" && (
        <div className="mt-5 space-y-3">
          {!day.selftan.patchTestDone && (
            <Note>
              Första gången: testa på en liten yta, till exempel vid käklinjen, och vänta ett dygn innan du använder det i hela ansiktet. Följ förpackningen om den säger något annat.
            </Note>
          )}
          <Note>Self Tan ger inget solskydd.</Note>
          <a href={href("/hud")} className="flex h-11 items-center gap-1 text-[14px] font-medium text-accent">
            Self Tan-inställningar <Icon name="chevronRight" size={16} />
          </a>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
        <span className="num">Ca {view.task.minutes} min</span>
        <span>{scheduleLabel(view.task.schedule)}</span>
        {view.optional && <span>Valfritt</span>}
      </div>
    </div>
  );
}

export function TaskSheet({ view, routine, day, onClose }: { view: TaskView; routine: RoutineKey; day: Day; onClose: () => void }) {
  const [editing, setEditing] = useState<"schedule" | "task" | null>(null);
  const settled = view.status !== "open";
  const assessFirst = view.tan?.kind === "due" && view.tan.assessFirst;

  const act = async (status: "done" | "skipped" | "notNeeded") => {
    await setStatus(view, routine, day, status);
    onClose();
  };

  if (editing === "schedule") return <ScheduleSheet task={view.task} onClose={onClose} />;
  if (editing === "task") return <TaskEditSheet task={view.task} onClose={onClose} />;

  return (
    <Sheet
      open
      onClose={onClose}
      title={view.title}
      footer={
        settled ? (
          <Button
            block
            onClick={async () => {
              await undo(view, day);
              onClose();
            }}
          >
            <Icon name="undo" size={17} />
            {view.status === "done" ? "Ångra klar" : "Ångra"}
          </Button>
        ) : (
          <div className="flex w-full flex-col gap-2">
            <Button variant="primary" block disabled={assessFirst} onClick={() => act("done")}>
              <Icon name="check" size={17} />
              Klar
            </Button>
            <div className="flex gap-2">
              <Button block onClick={() => act("skipped")}>
                Hoppa över
              </Button>
              <Button block onClick={() => act("notNeeded")}>
                Behövs inte i dag
              </Button>
            </div>
          </div>
        )
      }
    >
      {assessFirst && <AssessLast />}
      {settled && view.status !== "done" && (
        <div className="mb-4">
          <Badge>{STATUS_LABEL[view.status as "skipped" | "notNeeded"]}</Badge>
        </div>
      )}
      <TaskDetails view={view} day={day} />
      <div className="mt-6 flex gap-2 border-t border-line pt-4">
        <Button size="sm" variant="ghost" onClick={() => setEditing("schedule")}>
          <Icon name="calendar" size={15} />
          Redigera schema
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing("task")}>
          <Icon name="edit" size={15} />
          Redigera steg
        </Button>
      </div>
    </Sheet>
  );
}

export function ScheduleSheet({ task, onClose }: { task: Task; onClose: () => void }) {
  const [draft, setDraft] = useState<Task>(task);
  const kind = draft.schedule.kind;
  const days = draft.schedule.kind === "days" ? draft.schedule.days : [];
  const save = async () => {
    await put<Task>("tasks", draft);
    toast("Schemat är sparat");
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={`Schema: ${task.title}`} footer={<Button variant="primary" block onClick={save}>Spara</Button>}>
      {task.special === "selftan" ? (
        <Note>
          Self Tan styrs av sin egen plan.{" "}
          <a className="font-medium text-accent" href={href("/hud")}>
            Öppna Self Tan-inställningar
          </a>
        </Note>
      ) : (
        <>
          <Segmented
            value={kind}
            onChange={(k) => setDraft({ ...draft, schedule: k === "days" ? { kind: "days", days: days.length ? days : [0, 2, 4] } : { kind: k } })}
            options={[
              { value: "daily", label: "Varje dag" },
              { value: "days", label: "Vissa dagar" },
              { value: "asNeeded", label: "Vid behov" },
            ]}
            className="mb-4"
          />
          {kind === "days" && (
            <div className="mb-5">
              <Weekdays value={days} onChange={(d) => setDraft({ ...draft, schedule: { kind: "days", days: d } })} />
            </div>
          )}
        </>
      )}
      <div className="divide-y divide-line rounded-xl border border-line">
        <label className="flex min-h-[52px] items-center justify-between gap-3 px-4">
          <span className="text-[15px]">Valfritt</span>
          <Toggle label="Valfritt" checked={draft.optional} onChange={(optional) => setDraft({ ...draft, optional })} />
        </label>
        <label className="flex min-h-[52px] items-center justify-between gap-3 px-4">
          <span className="text-[15px]">Visa i rutinen</span>
          <Toggle label="Visa i rutinen" checked={draft.enabled} onChange={(enabled) => setDraft({ ...draft, enabled })} />
        </label>
      </div>
      <p className="mt-3 text-[13px] text-muted">Valfria steg och steg som hoppas över räknas inte mot dig.</p>
    </Sheet>
  );
}

export function TaskEditSheet({ task, onClose, isNew }: { task: Task; onClose: () => void; isNew?: boolean }) {
  const products = useCollection<Product>("products") ?? [];
  const [d, setD] = useState<Task>(task);
  const set = (patch: Partial<Task>) => setD({ ...d, ...patch });
  const options = [...products].sort((a, b) => (a.category === d.category ? 0 : 1) - (b.category === d.category ? 0 : 1) || a.name.localeCompare(b.name, "sv"));

  const save = async () => {
    if (!d.title.trim()) return toast("Ge steget ett namn");
    await put<Task>("tasks", { ...d, title: d.title.trim() });
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? "Nytt steg" : "Redigera steg"}
      footer={
        <>
          {!isNew && (
            <Button
              variant="danger"
              onClick={async () => {
                if (await confirmAction({ title: `Ta bort ${task.title}?`, body: "Historiken finns kvar.", confirmLabel: "Ta bort", danger: true })) {
                  await remove("tasks", task.id);
                  onClose();
                }
              }}
            >
              <Icon name="trash" size={16} />
            </Button>
          )}
          <Button variant="primary" block onClick={save}>
            Spara
          </Button>
        </>
      }
    >
      <Field label="Namn">
        <TextInput value={d.title} onChange={(e) => set({ title: e.target.value })} />
      </Field>
      {task.special !== "selftan" && (
        <Field label="Produkt">
          <Select value={d.productId ?? ""} onChange={(e) => set({ productId: e.target.value || undefined })}>
            <option value="">Ingen produkt</option>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.ownership !== "owned" ? ` (${OWNERSHIP_LABEL[p.ownership].toLowerCase()})` : ""}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <div className="grid grid-cols-[1fr_96px] gap-2">
        <Field label="Mängd">
          <TextInput value={d.quantity} onChange={(e) => set({ quantity: e.target.value })} placeholder="T.ex. en ärta" />
        </Field>
        <Field label="Minuter">
          <TextInput inputMode="numeric" value={String(d.minutes)} onChange={(e) => set({ minutes: Math.max(0, Number(e.target.value.replace(/\D/g, "")) || 0) })} />
        </Field>
      </div>
      <Field label="Instruktioner" hint="En rad per moment.">
        <TextArea rows={5} value={d.instructions} onChange={(e) => set({ instructions: e.target.value })} />
      </Field>
      <Field label="Varningar">
        <TextArea rows={2} value={d.warnings} onChange={(e) => set({ warnings: e.target.value })} />
      </Field>
    </Sheet>
  );
}

export function newTask(routine: RoutineKey, category: Category, order: number): Task {
  return {
    id: uid(),
    routine,
    category,
    order,
    title: "",
    quantity: "",
    instructions: "",
    warnings: "",
    minutes: 1,
    optional: false,
    enabled: true,
    schedule: { kind: "daily" },
    createdAt: Date.now(),
  };
}
