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
import { CATEGORIES } from "@/lib/types";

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
        </div>
      )}

      <div className="space-y-3">
        {view.unavailable && <Note tone="warn" icon="alert">{view.unavailable} Steget räknas inte mot dig.</Note>}
        {view.note && <Note>{view.note}. Hoppa över det här steget.</Note>}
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
          <a href={href("/hud")} className="flex h-11 items-center gap-1 text-[14px] font-medium text-accent">
            Self Tan-inställningar <Icon name="chevronRight" size={16} />
          </a>
        </div>
      )}

    </div>
  );
}

export function TaskSheet({ view, routine, day, onClose }: { view: TaskView; routine: RoutineKey; day: Day; onClose: () => void }) {
  const [editing, setEditing] = useState(false);
  const settled = view.status !== "open";
  const assessFirst = view.tan?.kind === "due" && view.tan.assessFirst;

  const act = async (status: "done" | "skipped") => {
    await setStatus(view, routine, day, status);
    onClose();
  };

  if (editing) return <TaskEditSheet task={view.task} onClose={onClose} />;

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
            Ångra
          </Button>
        ) : (
          <>
            <Button block onClick={() => act("skipped")}>
              Hoppa över
            </Button>
            <Button variant="primary" block disabled={assessFirst} onClick={() => act("done")}>
              <Icon name="check" size={17} />
              Klar
            </Button>
          </>
        )
      }
    >
      {assessFirst && <AssessLast />}
      <TaskDetails view={view} day={day} />
      <button type="button" onClick={() => setEditing(true)} className="mt-6 flex h-11 items-center gap-1.5 text-[14px] font-medium text-muted">
        <Icon name="edit" size={15} />
        Redigera steg
      </button>
    </Sheet>
  );
}

export function TaskEditSheet({ task, onClose, isNew }: { task: Task; onClose: () => void; isNew?: boolean }) {
  const products = useCollection<Product>("products") ?? [];
  const [d, setD] = useState<Task>(task);
  const set = (patch: Partial<Task>) => setD({ ...d, ...patch });
  const days = d.schedule.kind === "days" ? d.schedule.days : [];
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
      {isNew && (
        <div className="mb-4">
          <Segmented value={d.category} onChange={(category) => set({ category })} options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))} />
        </div>
      )}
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
      <Field label="Mängd">
        <TextInput value={d.quantity} onChange={(e) => set({ quantity: e.target.value })} placeholder="T.ex. en ärta" />
      </Field>
      <Field label="Så gör du">
        <TextArea rows={4} value={d.instructions} onChange={(e) => set({ instructions: e.target.value })} />
      </Field>
      {task.special !== "selftan" && (
        <div className="mb-4">
          <span className="mb-1.5 block text-[13px] font-medium text-muted">När</span>
          <Segmented
            value={d.schedule.kind}
            onChange={(k) => set({ schedule: k === "days" ? { kind: "days", days: days.length ? days : [0, 2, 4] } : { kind: k } })}
            options={[
              { value: "daily", label: "Varje dag" },
              { value: "days", label: "Vissa dagar" },
              { value: "asNeeded", label: "Vid behov" },
            ]}
          />
          {d.schedule.kind === "days" && (
            <div className="mt-3">
              <Weekdays value={days} onChange={(v) => set({ schedule: { kind: "days", days: v } })} />
            </div>
          )}
        </div>
      )}
      <label className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border border-line px-4">
        <span className="text-[15px]">Valfritt</span>
        <Toggle label="Valfritt" checked={d.optional} onChange={(optional) => set({ optional })} />
      </label>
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
