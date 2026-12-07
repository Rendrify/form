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
    { href: "/skin", label: "Hud", art: "skin", status: lastSkin ? relDay(lastSkin, today) : "Inga anteckningar" },
    { href: "/grooming", label: "Skötsel", art: "scissors", status: due ? `${due} att göra` : "Allt är gjort", alert: due > 0 },
    { href: "/goals", label: "Mål", art: "goals", status: active ? `${active} ${active === 1 ? "aktivt" : "aktiva"}` : "Inga än" },
    { href: "/insights", label: "Analys", art: "insights", status: "Veckoöversikt" },
    { href: "/routines", label: "Rutiner", art: "checklist", status: "Ändra steg" },
    { href: "/settings", label: "Inställningar", art: "settings", status: "Backup och lås" },
  ];

  return (
    <>
      <PageHeader title="Mer" />
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className="flex flex-col rounded-xl border border-line bg-surface p-4 active:bg-raised">
            <Art name={t.art} size={56} className="mb-5 text-fg/80" />
            <span className="text-[16px] font-semibold tracking-[-0.01em]">{t.label}</span>
            <span className={`mt-0.5 text-[13px] ${t.alert ? "text-accent" : "text-muted"}`}>{t.status}</span>
          </Link>
        ))}
      </div>
      <p className="mt-6 text-center text-[12px] text-faint">Sparas bara på den här enheten.</p>
    </>
  );
}
