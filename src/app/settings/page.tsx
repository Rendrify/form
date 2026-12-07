"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { PinSettings } from "@/components/PinSettings";
import { Button, Field, Group, Loading, PageHeader, Section, Segmented, Select, Sheet, TextInput, Toggle, buttonClass, confirmAction, inputClass, toast } from "@/components/ui";
import { pad } from "@/lib/dates";
import { clearStores, countRows, deleteEverything, exportAll, importAll, put, resetToDefaults, validateBackup, type StoreName } from "@/lib/db";
import { formatBytes, saveFile } from "@/lib/files";
import { saveSettings, useCollection, useSettings } from "@/lib/hooks";
import { notificationsSupported, notify, routinesToICS } from "@/lib/reminders";
import type { Routine, Settings } from "@/lib/types";

function Row({ title, body, children }: { title: string; body?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-3.5 py-3">
      <div className="min-w-0">
        <div className="font-medium">{title}</div>
        {body && <div className="mt-0.5 text-[13px] leading-snug text-muted">{body}</div>}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  );
}

export default function SettingsPage() {
  const settings = useSettings();
  const routines = useCollection<Routine>("routines");
  const [permission, setPermission] = useState<string>("default");
  const [storage, setStorage] = useState<{ usage: number; quota: number; persisted: boolean } | null>(null);
  const [counts, setCounts] = useState<Record<StoreName, number> | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [wiping, setWiping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      const perm = notificationsSupported() ? Notification.permission : "unsupported";
      const est = (await navigator.storage?.estimate?.()) ?? {};
      const persisted = (await navigator.storage?.persisted?.()) ?? false;
      const rows = await countRows();
      if (!alive) return;
      setPermission(perm);
      setStorage({ usage: est.usage ?? 0, quota: est.quota ?? 0, persisted });
      setCounts(rows);
      setStandalone(matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);
    })();
    return () => {
      alive = false;
    };
  }, [refresh]);

  if (!routines) {
    return (
      <>
        <PageHeader title="Settings" />
        <Loading />
      </>
    );
  }

  const update = (patch: Partial<Settings>) => void saveSettings(settings, patch);
  const sortedRoutines = [...routines].sort((a, b) => a.createdAt - b.createdAt);

  const toggleReminders = async (on: boolean) => {
    if (!on) return update({ remindersEnabled: false });
    if (!notificationsSupported()) return toast("Notifications are not available here");
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result !== "granted") return toast("Notifications are blocked for FORM");
    update({ remindersEnabled: true });
  };

  const stamp = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const doExport = async (includePhotos: boolean) => {
    setBusy(true);
    try {
      const backup = await exportAll(includePhotos);
      await saveFile(`form-backup-${stamp()}${includePhotos ? "" : "-no-photos"}.json`, JSON.stringify(backup), "application/json");
    } catch {
      toast("Export failed");
    } finally {
      setBusy(false);
    }
  };

  const doImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data: unknown = JSON.parse(await file.text());
      if (!validateBackup(data)) return toast("This is not a FORM backup file");
      const when = new Date(data.exportedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      const ok = await confirmAction({
        title: "Replace data on this device?",
        body: `Everything currently in FORM is replaced by the backup from ${when}.${data.includesPhotos ? "" : " The backup has no photos, so photos on this device are kept."}`,
        confirmLabel: "Replace",
        danger: true,
      });
      if (!ok) return;
      await importAll(data);
      setRefresh((n) => n + 1);
      toast("Backup restored");
    } catch {
      toast("Could not read that file");
    }
  };

  const deletePhotos = async () => {
    if (await confirmAction({ title: "Delete all photos?", body: "Every progress and reference photo is permanently removed from this device.", confirmLabel: "Delete photos", danger: true })) {
      await clearStores(["photos", "photoData"]);
      setRefresh((n) => n + 1);
      toast("Photos deleted");
    }
  };

  const deleteHistory = async () => {
    if (await confirmAction({ title: "Delete logs and history?", body: "Routine completions, hair trials, skin entries, experiments, weekly plans and the change log are removed. Products, routines, schedules, goals and photos are kept.", confirmLabel: "Delete history", danger: true })) {
      await clearStores(["completions", "hairLogs", "skinLogs", "experiments", "plans", "changes"]);
      setRefresh((n) => n + 1);
      toast("History deleted");
    }
  };

  const restoreDefaults = async () => {
    if (await confirmAction({ title: "Reset to starter data?", body: "Everything is deleted, including photos, and the original products and routines are restored.", confirmLabel: "Reset", danger: true })) {
      await resetToDefaults();
      setRefresh((n) => n + 1);
      toast("Starter data restored");
    }
  };

  const requestPersist = async () => {
    const ok = await navigator.storage?.persist?.();
    setRefresh((n) => n + 1);
    toast(ok ? "Storage is protected" : "The browser did not grant it. Installing to the Home Screen usually does.");
  };

  const records = counts ? Object.entries(counts).reduce((n, [k, v]) => (k === "kv" || k === "photoData" ? n : n + v), 0) : 0;

  return (
    <>
      <PageHeader title="Settings" />

      <Section title="Schedule">
        <Group>
          {sortedRoutines.map((r) => (
            <Row key={r.id} title={`${r.name} routine`} body={`${r.steps.length} steps${r.enabled ? "" : " · inactive"}`}>
              <input
                type="time"
                aria-label={`${r.name} time`}
                value={r.time}
                onChange={(e) => e.target.value && void put<Routine>("routines", { ...r, time: e.target.value })}
                className={`${inputClass} num w-[7.5rem]`}
              />
            </Row>
          ))}
          <Row title="Day ends at" body="Anything done before this hour counts towards the previous day, so a routine after midnight stays with the day it belongs to.">
            <Select aria-label="Day ends at" value={settings.dayStartHour} onChange={(e) => update({ dayStartHour: Number(e.target.value) })} className="num w-[7.5rem]">
              {[0, 1, 2, 3, 4, 5, 6].map((h) => (
                <option key={h} value={h}>
                  {pad(h)}:00
                </option>
              ))}
            </Select>
          </Row>
          <Link href="/routines" className="flex items-center justify-between px-3.5 py-3 active:bg-raised">
            <span className="font-medium">Edit routines and steps</span>
            <Icon name="chevronRight" size={16} className="text-faint" />
          </Link>
          <Link href="/grooming" className="flex items-center justify-between px-3.5 py-3 active:bg-raised">
            <span className="font-medium">Edit grooming schedules</span>
            <Icon name="chevronRight" size={16} className="text-faint" />
          </Link>
        </Group>
      </Section>

      <Section title="Reminders">
        <Group>
          <Row
            title="Notifications"
            body={
              permission === "unsupported"
                ? "Not available in this browser. On iPhone, add FORM to the Home Screen first, then enable them here."
                : permission === "denied"
                  ? "Blocked. Allow notifications for FORM in your device settings."
                  : "Sent while FORM is open or recently in the background."
            }
          >
            <Toggle checked={settings.remindersEnabled && permission === "granted"} onChange={toggleReminders} label="Notifications" />
          </Row>
          {settings.remindersEnabled && permission === "granted" && (
            <>
              <Row title="Routine start times">
                <Toggle checked={settings.remindRoutines} onChange={(v) => update({ remindRoutines: v })} label="Routine reminders" />
              </Row>
              <Row title="Grooming due">
                <Toggle checked={settings.remindGrooming} onChange={(v) => update({ remindGrooming: v })} label="Grooming reminders" />
              </Row>
              <Row title="Test">
                <Button size="sm" onClick={() => void notify("FORM", "Notifications are working.", "test")}>
                  Send
                </Button>
              </Row>
            </>
          )}
          <Row title="Calendar alerts" body="Adds your routines to your calendar as repeating events with alerts. These fire even when FORM is closed.">
            <Button size="sm" onClick={() => void saveFile("form-routines.ics", routinesToICS(routines, settings.dayStartHour), "text/calendar")}>
              Export
            </Button>
          </Row>
        </Group>
        <p className="mt-2 text-[12px] leading-relaxed text-faint">
          A web app cannot schedule a notification for later without sending data to a server, and FORM has none. Calendar alerts are the dependable option.
        </p>
      </Section>

      <PinSettings />

      <Section title="Appearance">
        <Segmented
          value={settings.theme}
          onChange={(theme) => update({ theme })}
          options={[
            { value: "dark", label: "Dark" },
            { value: "light", label: "Light" },
            { value: "system", label: "System" },
          ]}
        />
      </Section>

      <Section title="Your data">
        <Group>
          <Row title="Stored on this device" body={storage ? `${records} records · ${counts?.photos ?? 0} photos · ${formatBytes(storage.usage)} used` : "Calculating"} />
          <Row
            title="Storage protection"
            body={storage?.persisted ? "The browser will not clear FORM's data automatically." : "Not yet granted. Without it the browser may clear data if the device runs low on space."}
          >
            {!storage?.persisted && (
              <Button size="sm" onClick={requestPersist}>
                Request
              </Button>
            )}
          </Row>
          <Row title="Export backup" body="A single file containing everything, including photos. Keep it somewhere safe; it is not encrypted.">
            <Button size="sm" disabled={busy} onClick={() => doExport(true)}>
              Export
            </Button>
          </Row>
          <Row title="Export without photos" body="Smaller file with records only.">
            <Button size="sm" disabled={busy} onClick={() => doExport(false)}>
              Export
            </Button>
          </Row>
          <Row title="Import backup" body="Replaces the data on this device with a backup file.">
            <label role="button" className={buttonClass("secondary", "sm")}>
              Import
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(e) => {
                  void doImport(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </Row>
        </Group>
      </Section>

      <Section title="Delete">
        <Group>
          <Row title="Delete all photos">
            <Button size="sm" variant="danger" onClick={deletePhotos}>
              Delete
            </Button>
          </Row>
          <Row title="Delete logs and history">
            <Button size="sm" variant="danger" onClick={deleteHistory}>
              Delete
            </Button>
          </Row>
          <Row title="Reset to starter data">
            <Button size="sm" variant="danger" onClick={restoreDefaults}>
              Reset
            </Button>
          </Row>
          <Row title="Delete everything" body="Leaves FORM completely empty and removes the PIN.">
            <Button size="sm" variant="danger" onClick={() => setWiping(true)}>
              Delete
            </Button>
          </Row>
        </Group>
      </Section>

      <Section title="Install">
        <div className="rounded-lg border border-line bg-surface px-3.5 py-3 text-[14px] leading-relaxed text-muted">
          {standalone ? (
            "FORM is installed and works offline."
          ) : (
            <>
              On iPhone, open FORM in Safari, tap <span className="text-fg">Share</span>, then <span className="text-fg">Add to Home Screen</span>. It then opens full screen and works offline.
            </>
          )}
        </div>
      </Section>

      <p className="text-[12px] leading-relaxed text-faint">
        FORM has no account, no server and no analytics. Your records and photos never leave this device unless you export them yourself. FORM is a personal log, not medical advice.
      </p>

      {wiping && (
        <WipeSheet
          onClose={() => setWiping(false)}
          onDone={() => {
            setWiping(false);
            setRefresh((n) => n + 1);
          }}
        />
      )}
    </>
  );
}

function WipeSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState("");
  const wipe = async () => {
    await deleteEverything();
    toast("Everything deleted");
    onDone();
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title="Delete everything"
      footer={
        <Button variant="danger" block disabled={text.trim().toUpperCase() !== "DELETE"} onClick={wipe}>
          Delete everything
        </Button>
      }
    >
      <p className="mb-4 text-[14px] leading-relaxed text-muted">
        This permanently removes all products, routines, history, trials, skin entries, photos, schedules, goals and settings from this device. It cannot be undone. Export a backup first if you might want any of it back.
      </p>
      <Field label="Type DELETE to confirm">
        <TextInput value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="characters" placeholder="DELETE" />
      </Field>
    </Sheet>
  );
}
