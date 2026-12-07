"use client";

import { useEffect } from "react";
import { asset } from "./base";
import { addDays, fromISO, logicalToday, pad, timeToMinutes, toISO, weekdayIndex } from "./dates";
import { useCollection, useSettings } from "./hooks";
import { completionId, groomingLabel, groomingStatus, isDue, routineDone, routinesOn } from "./logic";
import type { Completion, GroomingTask, Routine } from "./types";

export function notificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function notify(title: string, body: string, tag: string) {
  if (!notificationsSupported() || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, tag, icon: asset("/icons/icon-192.png") });
    else new Notification(title, { body, tag, icon: asset("/icons/icon-192.png") });
  } catch {}
}

function once(key: string): boolean {
  try {
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, "1");
    // Keep the ledger small.
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith("form-notified:") && k !== key && !k.includes(key.split(":")[1])) localStorage.removeItem(k);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Web apps cannot schedule a notification for later without a push server, so
 * reminders are checked while FORM is open (including in the background for as
 * long as the OS keeps it alive). The calendar export in Settings covers the rest.
 */
export function useReminders() {
  const settings = useSettings();
  const routines = useCollection<Routine>("routines");
  const completions = useCollection<Completion>("completions");
  const tasks = useCollection<GroomingTask>("groomingTasks");

  useEffect(() => {
    if (!settings.remindersEnabled || !routines || !completions || !tasks) return;
    const check = () => {
      if (!notificationsSupported() || Notification.permission !== "granted") return;
      const now = new Date();
      const today = logicalToday(settings.dayStartHour, now);
      const minutes = now.getHours() * 60 + now.getMinutes();

      if (settings.remindRoutines) {
        for (const r of routinesOn(routines, today, settings.dayStartHour)) {
          const start = timeToMinutes(r.time);
          const since = (minutes - start + 1440) % 1440;
          if (since > 20) continue;
          const c = completions.find((x) => x.id === completionId(today, r.id));
          if (routineDone(r, c) === r.steps.length) continue;
          if (once(`form-notified:${today}:${r.id}`)) {
            const total = r.steps.reduce((n, s) => n + s.durationMin, 0);
            void notify(`${r.name} routine`, `${r.steps.length} steps, about ${total} min.`, `routine-${r.id}`);
          }
        }
      }

      if (settings.remindGrooming && now.getHours() >= 9) {
        const due = tasks.filter((t) => isDue(groomingStatus(t, today)));
        if (due.length && once(`form-notified:${today}:grooming`)) {
          const body = due.map((t) => `${t.name}: ${groomingLabel(groomingStatus(t, today)).toLowerCase()}`).join("\n");
          void notify("Grooming due", body, "grooming");
        }
      }
    };
    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, [settings, routines, completions, tasks]);
}

const ICS_DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

/**
 * Recurring calendar events with alerts. This is the dependable way to get a
 * reminder on iPhone when the app is closed. A routine timed after midnight but
 * before the day rollover belongs to the previous logical day, so its calendar
 * weekday is shifted forward by one.
 */
export function routinesToICS(routines: Routine[], dayStartHour: number): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const today = toISO(new Date());
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//FORM//Routines//EN", "CALSCALE:GREGORIAN"];
  for (const r of routines) {
    if (!r.enabled || !r.days.length || !r.steps.length) continue;
    const mins = timeToMinutes(r.time);
    const shift = mins < dayStartHour * 60 ? 1 : 0;
    const calendarDays = r.days.map((d) => (d + shift) % 7);
    const days = calendarDays.map((d) => ICS_DAYS[d]).join(",");
    // DTSTART always counts as an occurrence, so it must fall on a scheduled day.
    let first = today;
    while (!calendarDays.includes(weekdayIndex(first))) first = addDays(first, 1);
    const d = fromISO(first);
    const start = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${r.time.replace(":", "")}00`;
    const duration = Math.max(5, r.steps.reduce((n, s) => n + s.durationMin, 0));
    lines.push(
      "BEGIN:VEVENT",
      `UID:form-${r.id}@form.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${start}`,
      `DURATION:PT${duration}M`,
      `RRULE:FREQ=WEEKLY;BYDAY=${days}`,
      `SUMMARY:FORM ${r.name} routine`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${r.name} routine`,
      "TRIGGER:PT0M",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
