"use client";

import Link from "next/link";
import { Art, type ArtName } from "@/components/Art";
import { PageHeader } from "@/components/ui";
import { relDay } from "@/lib/dates";
import { useCollection, useToday } from "@/lib/hooks";
import { groomingStatus, isDue } from "@/lib/logic";
import type { Goal, GroomingTask, SkinLog } from "@/lib/types";

export default function MorePage() {
  const today = useToday();
  const skin = useCollection<SkinLog>("skinLogs") ?? [];
  const tasks = useCollection<GroomingTask>("groomingTasks") ?? [];
  const goals = useCollection<Goal>("goals") ?? [];

  const lastSkin = skin.reduce<string | null>((d, l) => (!d || l.date > d ? l.date : d), null);
  const due = tasks.filter((t) => isDue(groomingStatus(t, today))).length;
  const active = goals.filter((g) => g.status === "active").length;

  const tiles: { href: string; label: string; art: ArtName; status: string; alert?: boolean }[] = [
    { href: "/skin", label: "Skin", art: "skin", status: lastSkin ? relDay(lastSkin, today) : "No entries" },
    { href: "/grooming", label: "Grooming", art: "scissors", status: due ? `${due} due` : "Up to date", alert: due > 0 },
    { href: "/goals", label: "Goals", art: "goals", status: active ? `${active} active` : "None yet" },
    { href: "/insights", label: "Intelligence", art: "insights", status: "Weekly review" },
    { href: "/routines", label: "Routines", art: "checklist", status: "Edit steps" },
    { href: "/settings", label: "Settings", art: "settings", status: "Backup, lock" },
  ];

  return (
    <>
      <PageHeader title="More" />
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className="flex flex-col rounded-xl border border-line bg-surface p-4 active:bg-raised">
            <Art name={t.art} size={56} className="mb-5 text-fg/80" />
            <span className="text-[16px] font-semibold tracking-[-0.01em]">{t.label}</span>
            <span className={`mt-0.5 text-[13px] ${t.alert ? "text-accent" : "text-muted"}`}>{t.status}</span>
          </Link>
        ))}
      </div>
      <p className="mt-6 text-center text-[12px] text-faint">Stored on this device only.</p>
    </>
  );
}
