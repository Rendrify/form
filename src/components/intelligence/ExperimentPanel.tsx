"use client";

import Link from "next/link";
import { Button, EmptyState, Group, Section, buttonClass, confirmAction, toast } from "@/components/ui";
import { fmt } from "@/lib/dates";
import { dismiss, endExperiment, restoreDismissed, startExperiment, undoChange } from "@/lib/intelligence/actions";
import { hairProposals, type Proposal } from "@/lib/intelligence/changes";
import { productName, type Dataset } from "@/lib/intelligence/core";
import { habitResult, hairResult, nextArm, recommend, type Experiment } from "@/lib/intelligence/experiments";
import { BeforeAfter, ProposalCard } from "./cards";

/** Routine edits suggested by finished experiments that favoured the change. */
export function experimentProposals(data: Dataset, experiments: Experiment[], dismissed: string[]): Proposal[] {
  return experiments
    .filter((e) => e.status === "completed" && e.hair && hairResult(e, data.hairLogs).winner === "B")
    .flatMap((e) => hairProposals(data, e.hair!.baseRoutineId, e.hair!.productId, e.hair!.action, `Ditt experiment ”${e.title}” talade för den här versionen.`))
    .filter((p) => !dismissed.includes(p.key));
}

function Details({ e }: { e: Pick<Experiment, "variable" | "constants"> }) {
  return (
    <>
      <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.09em] text-muted">Det enda som ändras</p>
      <p className="mt-1 text-[14px]">{e.variable}</p>
      <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.09em] text-muted">Håll detta likadant</p>
      <ul className="mt-1 space-y-1 text-[13px] text-muted">
        {e.constants.map((c) => (
          <li key={c} className="border-l border-line pl-2.5">
            {c}
          </li>
        ))}
      </ul>
    </>
  );
}

function Active({ e, data }: { e: Experiment; data: Dataset }) {
  const hair = e.hair ? hairResult(e, data.hairLogs) : null;
  const habit = e.habit ? habitResult(e, data) : null;
  const done = hair ? hair.winner !== null : habit!.verdict !== null;
  const summary = hair ? hair.summary : habit!.summary;

  const finish = async () => {
    await endExperiment(e, data.today, "completed", summary);
    toast("Experimentet är sparat");
  };

  const stop = async () => {
    if (!(await confirmAction({ title: "Avbryta experimentet?", body: "Inget resultat sparas.", confirmLabel: "Avbryt experimentet" }))) return;
    await endExperiment(e, data.today, "stopped", "Avbrutet före resultat");
  };

  const revert = async () => {
    const ok = e.changeId ? await undoChange(e.changeId) : false;
    if (!ok) return toast("Rutinen har ändrats sedan dess. Ändra tiden under Redigera rutiner.");
    await endExperiment(e, data.today, done ? "completed" : "stopped", `${done ? summary : "Avbrutet före resultat."} Ändringen är återställd.`);
    toast("Rutinen är återställd");
  };

  return (
    <article className="rounded-lg border border-accent bg-surface px-3.5 py-3">
      <p className="text-[12px] text-accent">Pågår sedan {fmt(e.startDate)}</p>
      <h3 className="mt-1 text-[17px] font-semibold leading-snug tracking-[-0.01em]">{e.title}</h3>
      <Details e={e} />

      {hair && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(["A", "B"] as const).map((arm) => (
            <div key={arm} className="rounded-md border border-line px-3 py-2">
              <div className="flex items-baseline justify-between">
                <span className="font-medium">Version {arm}</span>
                <span className="num text-[13px] text-muted">
                  {hair[arm].length}/{e.hair!.trialsPerArm}
                </span>
              </div>
              <p className="mt-1 text-[12px] leading-snug text-muted">{e.hair!.arms[arm].map((p) => productName(data.products, p.productId)).join(", ")}</p>
            </div>
          ))}
        </div>
      )}

      <p className="mt-3 border-t border-line pt-3 text-[14px]">{summary}</p>
      {hair?.excluded.length ? (
        <p className="mt-1 text-[12px] text-faint">Räknas inte: {hair.excluded.map((x) => `${fmt(x.log.date)} (${x.reason})`).join(", ")}.</p>
      ) : null}
      {hair?.caveats.map((c) => (
        <p key={c} className="mt-1 text-[12px] text-faint">
          {c}
        </p>
      ))}
      {habit && done && <p className="mt-1 text-[12px] text-faint">En jämförelse före och efter. Annat i din vecka kan också ha förändrats.</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {hair && !done && (
          <Link href="/hair" className={buttonClass("primary", "sm")}>
            Logga version {nextArm(e, data.hairLogs)} i Hårlabbet
          </Link>
        )}
        {done && (
          <Button size="sm" variant="primary" onClick={finish}>
            {e.habit ? "Behåll ändringen" : "Avsluta och spara"}
          </Button>
        )}
        {e.habit && (
          <Button size="sm" onClick={revert}>
            Återställ den gamla tiden
          </Button>
        )}
        {!done && (
          <Button size="sm" variant="ghost" onClick={stop}>
            Avbryt
          </Button>
        )}
      </div>
    </article>
  );
}

export function ExperimentPanel({ data, experiments, dismissed }: { data: Dataset; experiments: Experiment[]; dismissed: string[] }) {
  const active = experiments.find((e) => e.status === "active");
  const next = recommend(data, experiments, dismissed);
  const past = experiments.filter((e) => e.status !== "active").sort((a, b) => b.startDate.localeCompare(a.startDate));
  const proposals = experimentProposals(data, experiments, dismissed);

  return (
    <>
      {proposals.length > 0 && (
        <Section title="Väntar på ditt godkännande">
          <div className="space-y-2">
            {proposals.map((p) => (
              <ProposalCard key={p.key} proposal={p} data={data} dismissed={dismissed} />
            ))}
          </div>
        </Section>
      )}

      <Section title={active ? "Pågående experiment" : "Föreslaget experiment"}>
        {active ? (
          <Active e={active} data={data} />
        ) : next?.type === "experiment" ? (
          <article className="rounded-lg border border-line bg-surface px-3.5 py-3">
            <h3 className="text-[17px] font-semibold leading-snug tracking-[-0.01em]">{next.draft.title}</h3>
            <p className="mt-1 text-[13px] text-muted">{next.draft.why}</p>
            <Details e={next.draft} />
            {next.draft.habit && (
              <>
                <BeforeAfter before={next.draft.habit.before} after={next.draft.habit.after} />
                <p className="mt-2 text-[12px] text-faint">När det startar ändras din rutin. Du kan ångra när som helst.</p>
              </>
            )}
            <div className="mt-3 flex gap-2">
              <Button
                size="sm"
                variant="primary"
                onClick={async () => toast((await startExperiment(data, next.draft)) ? "Experimentet har startat" : "Förslaget gäller inte längre")}
              >
                {next.draft.habit ? "Godkänn och starta" : "Starta experiment"}
              </Button>
              <Button size="sm" onClick={() => void dismiss(dismissed, next.draft.key)}>
                Inte det här
              </Button>
            </div>
          </article>
        ) : next ? (
          <EmptyState
            title={next.title}
            body={next.detail}
            action={
              <Link href="/hair" className={buttonClass("primary", "sm")}>
                Öppna Hårlabbet
              </Link>
            }
          />
        ) : (
          <EmptyState title="Inget att testa just nu" body="Fortsätt logga. Ett förslag dyker upp när din historik pekar på något värt att kontrollera." />
        )}
        {dismissed.length > 0 && !active && (
          <div className="mt-2 text-right">
            <Button size="sm" variant="ghost" onClick={() => void restoreDismissed()}>
              Visa avfärdade förslag igen
            </Button>
          </div>
        )}
      </Section>

      {past.length > 0 && (
        <Section title="Tidigare experiment">
          <Group>
            {past.map((e) => (
              <div key={e.id} className="px-3.5 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{e.title}</span>
                  <span className="shrink-0 text-[12px] text-faint">{fmt(e.endDate ?? e.startDate)}</span>
                </div>
                <p className="mt-0.5 text-[13px] text-muted">{e.outcome}</p>
              </div>
            ))}
          </Group>
        </Section>
      )}
    </>
  );
}
