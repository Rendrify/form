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
  { value: "week", label: "Weekly review" },
  { value: "findings", label: "Findings" },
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

  const header = <PageHeader title="Intelligence" eyebrow="Patterns in your own records, worked out on this device" />;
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
            { title: "Hair", items: hair },
            { title: "Routines", items: habits },
            { title: "Skin", items: skin },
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
            A correlation means two things showed up together in your records. It does not show that one caused the other; an experiment gets you closer. These are not medical findings.
          </p>
        </>
      )}

      {tab === "experiment" && <ExperimentPanel data={data} experiments={experiments} dismissed={dismissed} />}
    </>
  );
}
