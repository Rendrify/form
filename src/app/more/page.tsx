"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { NAV } from "@/components/Shell";
import { Group, PageHeader } from "@/components/ui";

const DESCRIPTIONS: Record<string, string> = {
  "/insights": "Findings, experiments and weekly review",
  "/skin": "Redness, acne, dryness and product use",
  "/grooming": "Shaving, eyebrows, hair wash and haircuts",
  "/goals": "What you are working towards",
  "/settings": "Reminders, backup and privacy",
};

export default function MorePage() {
  return (
    <>
      <PageHeader title="More" />
      <Group>
        {Object.keys(DESCRIPTIONS).map((href) => NAV.find((n) => n.href === href)!).map((n) => (
          <Link key={n.href} href={n.href} className="flex items-center gap-3.5 px-3.5 py-3.5 active:bg-raised">
            <Icon name={n.icon} size={22} className="text-muted" />
            <div className="min-w-0 flex-1">
              <div className="font-medium">{n.label}</div>
              <div className="truncate text-[13px] text-muted">{DESCRIPTIONS[n.href]}</div>
            </div>
            <Icon name="chevronRight" size={16} className="text-faint" />
          </Link>
        ))}
      </Group>
      <p className="mt-6 text-[12px] leading-relaxed text-faint">
        Everything in FORM, including photos, is stored on this device. Nothing is uploaded.
      </p>
    </>
  );
}
