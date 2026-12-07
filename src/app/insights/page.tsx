"use client";

import { useEffect, useState } from "react";
import { ExperimentPanel } from "@/components/intelligence/ExperimentPanel";
import { WeekPanel } from "@/components/intelligence/WeekPanel";
import { FindingCard } from "@/components/intelligence/cards";
import { Loading, PageHeader, Section, Segmented } from "@/components/ui";
import { hairFindings } from "@/lib/intelligence/hair";
import { habitFindings } from "@/lib/intelligence/habits";
import { skinFindings } from "@/lib/intelligence/skin";
import { useIntelligence } from "@/lib/intelligence/useIntelligence";

type Tab = "findings" | "experiment" | "week";
const TABS = [
  { value: "week", label: "Vecka" },
  { value: "findings", label: "Iakttagelser" },
  { value: "experiment", label: "Experiment" },
] as const;

export default function InsightsPage() {
  const intel = useIntelligence();
  const [tab, setTab] = useState<Tab>("week");

  // Remember the open tab while moving to Hair Lab and back.
  useEffect(() => {
    const saved = sessionStorage.getItem("form-insights-tab") as Tab | null;
    if (saved) queueMicrotask(() => setTab(saved));
  }, []);
  const choose = (t: Tab) => {
    setTab(t);
    sessionStorage.setItem("form-insights-tab", t);
  };

  const header = <PageHeader title="Analys" eyebrow="Räknas ut på den här enheten" />;
  if (!intel) {
    return (
      <>
        {header}
        <Loading />
      </>
    );
  }

  const { data, experiments, plans, changes, dismissed } = intel;
  const hair = hairFindings(data);
  const skin = skinFindings(data);
  const habits = habitFindings(data);
  const all = [...habits, ...hair, ...skin];

  return (
    <>
      {header}
      <Segmented value={tab} onChange={choose} options={TABS} className="mb-6" />

      {tab === "week" && <WeekPanel data={data} findings={all} experiments={experiments} plans={plans} changes={changes} dismissed={dismissed} />}

      {tab === "findings" && (
        <>
          {[
            { title: "Hår", items: hair },
            { title: "Rutiner", items: habits },
            { title: "Hud", items: skin },
          ].map((g) => (
            <Section key={g.title} title={g.title}>
              <div className="space-y-2">
                {g.items.map((f) => (
                  <FindingCard key={f.id} finding={f} />
                ))}
              </div>
            </Section>
          ))}
          <p className="text-[12px] leading-relaxed text-faint">
            Ett samband betyder att två saker har dykt upp samtidigt i din historik. Det visar inte att det ena orsakade det andra, men ett experiment för dig närmare ett svar. Det här är inga medicinska bedömningar.
          </p>
        </>
      )}

      {tab === "experiment" && <ExperimentPanel data={data} experiments={experiments} dismissed={dismissed} />}
    </>
  );
}
