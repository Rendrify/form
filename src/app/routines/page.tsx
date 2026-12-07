"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { AddButton, Button, EmptyState, Field, Group, IconButton, Loading, PageHeader, Section, Select, TextArea, TextInput, Toggle, confirmAction, inputClass, toast } from "@/components/ui";
import { WEEKDAYS } from "@/lib/dates";
import { put, remove, uid } from "@/lib/db";
import { useCollection } from "@/lib/hooks";
import type { Product, Routine, RoutineStep } from "@/lib/types";

export default function RoutinesPage() {
  const routines = useCollection<Routine>("routines");
  const products = useCollection<Product>("products");
  const [openStep, setOpenStep] = useState<string | null>(null);

  if (!routines || !products) return <Loading />;

  const sorted = [...routines].sort((a, b) => a.createdAt - b.createdAt);
  const save = (r: Routine, patch: Partial<Routine>) => void put<Routine>("routines", { ...r, ...patch });
  const saveStep = (r: Routine, id: string, patch: Partial<RoutineStep>) =>
    save(r, { steps: r.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)) });

  const move = (r: Routine, i: number, dir: -1 | 1) => {
    const steps = r.steps.slice();
    const j = i + dir;
    if (j < 0 || j >= steps.length) return;
    [steps[i], steps[j]] = [steps[j], steps[i]];
    save(r, { steps });
  };

  const addStep = (r: Routine) => {
    const step: RoutineStep = { id: uid(), title: "New step", detail: "", durationMin: 2 };
    save(r, { steps: [...r.steps, step] });
    setOpenStep(step.id);
  };

  const addRoutine = () => {
    void put<Routine>("routines", {
      id: uid(),
      name: "New routine",
      time: "18:00",
      days: [0, 1, 2, 3, 4, 5, 6],
      enabled: true,
      steps: [],
      createdAt: Date.now(),
    });
    toast("Routine added");
  };

  const deleteRoutine = async (r: Routine) => {
    if (await confirmAction({ title: `Delete ${r.name}?`, body: "The routine and its steps are removed. Past completion history is kept.", confirmLabel: "Delete", danger: true })) {
      void remove("routines", r.id);
    }
  };

  return (
    <>
      <PageHeader
        title="Routines"
        back={
          <Link href="/" className="-ml-1 mb-4 inline-flex items-center gap-1 text-[14px] text-muted">
            <Icon name="chevronLeft" size={16} />
            Today
          </Link>
        }
        action={<AddButton label="Routine" onClick={addRoutine} />}
      />

      {sorted.length === 0 && (
        <EmptyState title="No routines" body="Create a routine to build your daily checklist." action={<AddButton label="Routine" onClick={addRoutine} />} />
      )}

      {sorted.map((r) => {
        const minutes = r.steps.reduce((n, s) => n + s.durationMin, 0);
        return (
          <Section key={r.id}>
            <div className="mb-3 grid grid-cols-[1fr_auto] gap-2">
              <TextInput aria-label="Routine name" value={r.name} onChange={(e) => save(r, { name: e.target.value })} className="font-semibold" />
              <input aria-label={`${r.name} time`} type="time" value={r.time} onChange={(e) => e.target.value && save(r, { time: e.target.value })} className={`${inputClass} num w-[7.5rem]`} />
            </div>

            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex gap-1" role="group" aria-label="Scheduled days">
                {WEEKDAYS.map((w, i) => {
                  const on = r.days.includes(i);
                  return (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={on}
                      aria-label={w}
                      onClick={() => save(r, { days: on ? r.days.filter((d) => d !== i) : [...r.days, i].sort() })}
                      className={`h-8 w-8 rounded-md border text-[12px] font-medium transition-colors ${on ? "border-fg bg-fg text-bg" : "border-line text-faint"}`}
                    >
                      {w[0]}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 text-[13px] text-muted">
                Active
                <Toggle checked={r.enabled} onChange={(v) => save(r, { enabled: v })} label={`${r.name} active`} />
              </div>
            </div>

            {r.steps.length > 0 && (
              <Group>
                {r.steps.map((s, i) => {
                  const open = openStep === s.id;
                  return (
                    <div key={s.id}>
                      <div className="flex items-center gap-1 py-1.5 pl-3.5 pr-1.5">
                        <span className="num w-5 text-[12px] text-faint">{i + 1}</span>
                        <button type="button" aria-expanded={open} onClick={() => setOpenStep(open ? null : s.id)} className="min-w-0 flex-1 py-1.5 text-left">
                          <div className="truncate font-medium">{s.title || "Untitled step"}</div>
                          <div className="truncate text-[13px] text-muted">{[s.quantity, `${s.durationMin} min`].filter(Boolean).join(" · ")}</div>
                        </button>
                        <IconButton icon="up" label="Move up" disabled={i === 0} onClick={() => move(r, i, -1)} />
                        <IconButton icon="down" label="Move down" disabled={i === r.steps.length - 1} onClick={() => move(r, i, 1)} />
                      </div>
                      {open && (
                        <div className="border-t border-line bg-bg/50 px-3.5 pt-4 pb-3">
                          <Field label="Title">
                            <TextInput value={s.title} onChange={(e) => saveStep(r, s.id, { title: e.target.value })} />
                          </Field>
                          <Field label="Instructions">
                            <TextArea rows={4} value={s.detail} onChange={(e) => saveStep(r, s.id, { detail: e.target.value })} placeholder="How to do this step" />
                          </Field>
                          <Field label="Product">
                            <Select value={s.productId ?? ""} onChange={(e) => saveStep(r, s.id, { productId: e.target.value || undefined })}>
                              <option value="">None</option>
                              {products.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {[p.brand, p.name].filter(Boolean).join(" ")}
                                </option>
                              ))}
                            </Select>
                          </Field>
                          <div className="grid grid-cols-[1fr_7rem] gap-2">
                            <Field label="Quantity">
                              <TextInput value={s.quantity ?? ""} onChange={(e) => saveStep(r, s.id, { quantity: e.target.value })} placeholder="e.g. Pea-sized amount" />
                            </Field>
                            <Field label="Minutes">
                              <TextInput
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={120}
                                value={s.durationMin}
                                onChange={(e) => saveStep(r, s.id, { durationMin: Math.max(0, Math.min(120, Number(e.target.value) || 0)) })}
                                className="num"
                              />
                            </Field>
                          </div>
                          <Button variant="danger" size="sm" onClick={() => save(r, { steps: r.steps.filter((x) => x.id !== s.id) })}>
                            Remove step
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </Group>
            )}

            <div className="mt-3 flex items-center justify-between">
              <span className="text-[13px] text-muted">
                {r.steps.length} {r.steps.length === 1 ? "step" : "steps"} · {minutes} min
              </span>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => deleteRoutine(r)}>
                  Delete routine
                </Button>
                <Button size="sm" onClick={() => addStep(r)}>
                  <Icon name="plus" size={15} />
                  Step
                </Button>
              </div>
            </div>
          </Section>
        );
      })}
      <p className="text-[12px] text-faint">Changes save as you type.</p>
    </>
  );
}
