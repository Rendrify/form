"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { PinSettings } from "@/components/PinSettings";
import { Button, Field, Group, Loading, PageHeader, Section, Segmented, Select, Sheet, TextInput, Toggle, buttonClass, confirmAction, inputClass, toast } from "@/components/ui";
import { LOCALE, pad } from "@/lib/dates";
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
        <PageHeader title="Inställningar" />
        <Loading />
      </>
    );
  }

  const update = (patch: Partial<Settings>) => void saveSettings(settings, patch);
  const sortedRoutines = [...routines].sort((a, b) => a.createdAt - b.createdAt);

  const toggleReminders = async (on: boolean) => {
    if (!on) return update({ remindersEnabled: false });
    if (!notificationsSupported()) return toast("Notiser går inte att använda här");
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result !== "granted") return toast("Notiser är blockerade för FORM");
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
      await saveFile(`form-backup-${stamp()}${includePhotos ? "" : "-utan-foton"}.json`, JSON.stringify(backup), "application/json");
    } catch {
      toast("Exporten misslyckades");
    } finally {
      setBusy(false);
    }
  };

  const doImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data: unknown = JSON.parse(await file.text());
      if (!validateBackup(data)) return toast("Det här är ingen säkerhetskopia från FORM");
      const when = new Date(data.exportedAt).toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric" });
      const ok = await confirmAction({
        title: "Ersätta datan på den här enheten?",
        body: `Allt som finns i FORM ersätts av säkerhetskopian från ${when}.${data.includesPhotos ? "" : " Kopian saknar foton, så fotona på enheten behålls."}`,
        confirmLabel: "Ersätt",
        danger: true,
      });
      if (!ok) return;
      await importAll(data);
      setRefresh((n) => n + 1);
      toast("Säkerhetskopian är återställd");
    } catch {
      toast("Filen kunde inte läsas");
    }
  };

  const deletePhotos = async () => {
    if (await confirmAction({ title: "Radera alla foton?", body: "Alla framstegsfoton och förebilder raderas permanent från den här enheten.", confirmLabel: "Radera foton", danger: true })) {
      await clearStores(["photos", "photoData"]);
      setRefresh((n) => n + 1);
      toast("Fotona är raderade");
    }
  };

  const deleteHistory = async () => {
    if (await confirmAction({ title: "Radera loggar och historik?", body: "Avbockade rutiner, hårtest, hudanteckningar, experiment, veckoplaner och ändringsloggen tas bort. Produkter, rutiner, scheman, mål och foton behålls.", confirmLabel: "Radera historik", danger: true })) {
      await clearStores(["completions", "hairLogs", "skinLogs", "experiments", "plans", "changes"]);
      setRefresh((n) => n + 1);
      toast("Historiken är raderad");
    }
  };

  const restoreDefaults = async () => {
    if (await confirmAction({ title: "Återställa till startdata?", body: "Allt raderas, även foton, och de ursprungliga produkterna och rutinerna kommer tillbaka.", confirmLabel: "Återställ", danger: true })) {
      await resetToDefaults();
      setRefresh((n) => n + 1);
      toast("Startdatan är återställd");
    }
  };

  const requestPersist = async () => {
    const ok = await navigator.storage?.persist?.();
    setRefresh((n) => n + 1);
    toast(ok ? "Lagringen är skyddad" : "Webbläsaren gav inte skyddet. Det brukar hjälpa att lägga till appen på hemskärmen.");
  };

  const records = counts ? Object.entries(counts).reduce((n, [k, v]) => (k === "kv" || k === "photoData" ? n : n + v), 0) : 0;

  return (
    <>
      <PageHeader title="Inställningar" />

      <Section title="Schema">
        <Group>
          {sortedRoutines.map((r) => (
            <Row key={r.id} title={r.name} body={`${r.steps.length} steg${r.enabled ? "" : " · inaktiv"}`}>
              <input
                type="time"
                aria-label={`Tid för ${r.name}`}
                value={r.time}
                onChange={(e) => e.target.value && void put<Routine>("routines", { ...r, time: e.target.value })}
                className={`${inputClass} num w-[7.5rem]`}
              />
            </Row>
          ))}
          <Row title="Dygnet slutar" body="Det du gör före den här tiden räknas till föregående dag, så att en rutin efter midnatt hamnar på rätt dag.">
            <Select aria-label="Dygnet slutar" value={settings.dayStartHour} onChange={(e) => update({ dayStartHour: Number(e.target.value) })} className="num w-[7.5rem]">
              {[0, 1, 2, 3, 4, 5, 6].map((h) => (
                <option key={h} value={h}>
                  {pad(h)}:00
                </option>
              ))}
            </Select>
          </Row>
          <Link href="/routines" className="flex items-center justify-between px-3.5 py-3 active:bg-raised">
            <span className="font-medium">Redigera rutiner och steg</span>
            <Icon name="chevronRight" size={16} className="text-faint" />
          </Link>
          <Link href="/grooming" className="flex items-center justify-between px-3.5 py-3 active:bg-raised">
            <span className="font-medium">Redigera skötselscheman</span>
            <Icon name="chevronRight" size={16} className="text-faint" />
          </Link>
        </Group>
      </Section>

      <Section title="Påminnelser">
        <Group>
          <Row
            title="Notiser"
            body={
              permission === "unsupported"
                ? "Finns inte i den här webbläsaren. På iPhone: lägg först till FORM på hemskärmen och slå sedan på dem här."
                : permission === "denied"
                  ? "Blockerade. Tillåt notiser för FORM i enhetens inställningar."
                  : "Skickas när FORM är öppet eller nyligen legat i bakgrunden."
            }
          >
            <Toggle checked={settings.remindersEnabled && permission === "granted"} onChange={toggleReminders} label="Notiser" />
          </Row>
          {settings.remindersEnabled && permission === "granted" && (
            <>
              <Row title="När rutiner börjar">
                <Toggle checked={settings.remindRoutines} onChange={(v) => update({ remindRoutines: v })} label="Påminnelser för rutiner" />
              </Row>
              <Row title="När skötsel är dags">
                <Toggle checked={settings.remindGrooming} onChange={(v) => update({ remindGrooming: v })} label="Påminnelser för skötsel" />
              </Row>
              <Row title="Testa">
                <Button size="sm" onClick={() => void notify("FORM", "Notiserna fungerar.", "test")}>
                  Skicka
                </Button>
              </Row>
            </>
          )}
          <Row title="Kalenderpåminnelser" body="Lägger in rutinerna i din kalender som återkommande händelser med avisering. De kommer även när FORM är stängt.">
            <Button size="sm" onClick={() => void saveFile("form-rutiner.ics", routinesToICS(routines, settings.dayStartHour), "text/calendar")}>
              Exportera
            </Button>
          </Row>
        </Group>
        <p className="mt-2 text-[12px] leading-relaxed text-faint">
          En webbapp kan inte schemalägga en notis i förväg utan att skicka data till en server, och FORM har ingen. Kalenderpåminnelser är det säkraste alternativet.
        </p>
      </Section>

      <PinSettings />

      <Section title="Utseende">
        <Segmented
          value={settings.theme}
          onChange={(theme) => update({ theme })}
          options={[
            { value: "dark", label: "Mörkt" },
            { value: "light", label: "Ljust" },
            { value: "system", label: "System" },
          ]}
        />
      </Section>

      <Section title="Din data">
        <Group>
          <Row title="Sparat på enheten" body={storage ? `${records} poster · ${counts?.photos ?? 0} foton · ${formatBytes(storage.usage)} används` : "Räknar"} />
          <Row
            title="Lagringsskydd"
            body={storage?.persisted ? "Webbläsaren rensar inte FORMs data automatiskt." : "Inte aktiverat än. Utan skyddet kan webbläsaren rensa data om enheten får ont om plats."}
          >
            {!storage?.persisted && (
              <Button size="sm" onClick={requestPersist}>
                Aktivera
              </Button>
            )}
          </Row>
          <Row title="Exportera säkerhetskopia" body="En enda fil med allt, även foton. Förvara den säkert, den är inte krypterad.">
            <Button size="sm" disabled={busy} onClick={() => doExport(true)}>
              Exportera
            </Button>
          </Row>
          <Row title="Exportera utan foton" body="Mindre fil med bara dina uppgifter.">
            <Button size="sm" disabled={busy} onClick={() => doExport(false)}>
              Exportera
            </Button>
          </Row>
          <Row title="Importera säkerhetskopia" body="Ersätter datan på enheten med innehållet i en säkerhetskopia.">
            <label role="button" className={buttonClass("secondary", "sm")}>
              Importera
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

      <Section title="Radera">
        <Group>
          <Row title="Radera alla foton">
            <Button size="sm" variant="danger" onClick={deletePhotos}>
              Radera
            </Button>
          </Row>
          <Row title="Radera loggar och historik">
            <Button size="sm" variant="danger" onClick={deleteHistory}>
              Radera
            </Button>
          </Row>
          <Row title="Återställ till startdata">
            <Button size="sm" variant="danger" onClick={restoreDefaults}>
              Återställ
            </Button>
          </Row>
          <Row title="Radera allt" body="Tömmer FORM helt och tar bort PIN-koden.">
            <Button size="sm" variant="danger" onClick={() => setWiping(true)}>
              Radera
            </Button>
          </Row>
        </Group>
      </Section>

      <Section title="Installera">
        <div className="rounded-lg border border-line bg-surface px-3.5 py-3 text-[14px] leading-relaxed text-muted">
          {standalone ? (
            "FORM är installerat och fungerar utan nät."
          ) : (
            <>
              På iPhone: öppna FORM i Safari, tryck på <span className="text-fg">Dela</span> och sedan <span className="text-fg">Lägg till på hemskärmen</span>. Då öppnas appen i helskärm och fungerar utan nät.
            </>
          )}
        </div>
      </Section>

      <p className="text-[12px] leading-relaxed text-faint">
        FORM har inget konto, ingen server och ingen spårning. Dina uppgifter och foton lämnar aldrig enheten om du inte själv exporterar dem. FORM är en personlig loggbok, inte medicinsk rådgivning.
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
    toast("Allt är raderat");
    onDone();
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title="Radera allt"
      footer={
        <Button variant="danger" block disabled={text.trim().toUpperCase() !== "RADERA"} onClick={wipe}>
          Radera allt
        </Button>
      }
    >
      <p className="mb-4 text-[14px] leading-relaxed text-muted">
        Alla produkter, rutiner, historik, test, hudanteckningar, foton, scheman, mål och inställningar raderas permanent från den här enheten. Det går inte att ångra. Exportera en säkerhetskopia först om du kan vilja ha något tillbaka.
      </p>
      <Field label="Skriv RADERA för att bekräfta">
        <TextInput value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="characters" placeholder="RADERA" />
      </Field>
    </Sheet>
  );
}
