// A web app cannot schedule notifications without a push server, and FORM has
// none. A calendar file with repeating events gives reliable reminders instead.

import { pad } from "./dates";
import type { Settings } from "./types";

function stamp(d: Date): string {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
}

export function routinesCalendar(settings: Settings, today: string): string {
  const day = today.replaceAll("-", "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//FORM//SV", "CALSCALE:GREGORIAN"];
  const events = [
    { id: "morgon", title: "FORM: Morgon", time: settings.times.morgon, minutes: 15 },
    { id: "kvall", title: "FORM: Kväll", time: settings.times.kvall, minutes: 10 },
  ];
  for (const e of events) {
    const [h, m] = e.time.split(":");
    lines.push(
      "BEGIN:VEVENT",
      `UID:form-${e.id}@form.local`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART;TZID=Europe/Stockholm:${day}T${h}${m}00`,
      `DURATION:PT${e.minutes}M`,
      "RRULE:FREQ=DAILY",
      `SUMMARY:${e.title}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${e.title}`,
      "TRIGGER:PT0M",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
