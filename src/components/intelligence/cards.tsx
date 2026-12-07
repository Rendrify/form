"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, toast } from "@/components/ui";
import { applyChange, dismiss } from "@/lib/intelligence/actions";
import type { Proposal } from "@/lib/intelligence/changes";
import type { Dataset, Finding } from "@/lib/intelligence/core";

const KIND = { record: "Din historik", correlation: "Samband", experiment: "Experiment" };
const STRENGTH = { early: "tidig signal", moderate: "måttligt underlag", stronger: "större underlag" };

export function FindingCard({ finding: f }: { finding: Finding }) {
  const [open, setOpen] = useState(false);
  const muted = f.status === "insufficient";
  return (
    <article className={`rounded-lg border px-3.5 py-3 ${muted ? "border-dashed border-line" : "border-line bg-surface"}`}>
      <p className="text-[12px] text-faint">{f.question}</p>
      <h3 className={`mt-1 font-medium leading-snug ${muted ? "text-muted" : ""}`}>{f.headline}</h3>
      {f.detail && <p className="mt-1 text-[13px] leading-relaxed text-muted">{f.detail}</p>}

      {f.rows && f.rows.length > 0 && (
        <dl className="mt-2.5 divide-y divide-line border-y border-line">
          {f.rows.map((r) => (
            <div key={r.label} className="flex items-baseline justify-between gap-3 py-1.5">
              <dt className="min-w-0 text-[13px]">
                {r.label}
                {r.note && <span className="block text-[11px] text-faint">{r.note}</span>}
              </dt>
              <dd className="num shrink-0 text-[13px]">{r.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {f.evidence && (
        <p className="mt-2.5 text-[12px] text-muted">
          <span className="mr-1.5 rounded-[4px] border border-line px-1.5 py-0.5 font-medium text-fg">{KIND[f.evidence.kind]}</span>
          {[f.evidence.strength && STRENGTH[f.evidence.strength], f.evidence.basis].filter(Boolean).join(" · ")}
        </p>
      )}

      {f.caveats.length > 0 && (
        <div className="mt-2">
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-center gap-1 text-[12px] text-faint">
            Det här säger inte
            <Icon name="chevronDown" size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <ul className="mt-1.5 space-y-1 text-[12px] leading-relaxed text-muted">
              {f.caveats.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}

export function BeforeAfter({ before, after }: { before: string; after: string }) {
  return (
    <dl className="mt-2.5 grid grid-cols-[3.5rem_1fr] gap-x-2 gap-y-1 border-y border-line py-2 text-[13px]">
      <dt className="text-faint">Nu</dt>
      <dd className="text-muted">{before}</dd>
      <dt className="text-faint">Efter</dt>
      <dd>{after}</dd>
    </dl>
  );
}

export function ProposalCard({ proposal: p, data, dismissed }: { proposal: Proposal; data: Dataset; dismissed: string[] }) {
  const [busy, setBusy] = useState(false);
  const approve = async () => {
    setBusy(true);
    const id = await applyChange(data, p.change, p.title);
    toast(id ? "Ändringen är gjord" : "Förslaget gäller inte längre");
    setBusy(false);
  };
  return (
    <article className="rounded-lg border border-line bg-surface px-3.5 py-3">
      <h3 className="font-medium leading-snug">{p.title}</h3>
      <p className="mt-1 text-[13px] text-muted">{p.reason}</p>
      <BeforeAfter before={p.before} after={p.after} />
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="primary" disabled={busy} onClick={approve}>
          Godkänn ändring
        </Button>
        <Button size="sm" onClick={() => void dismiss(dismissed, p.key)}>
          Avfärda
        </Button>
      </div>
    </article>
  );
}
