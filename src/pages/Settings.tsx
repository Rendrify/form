import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { PinSetup } from "@/components/PinSetup";
import { Button, Field, Group, Loading, Note, Section, Segmented, Select, Sheet, TextInput, Toggle, confirmAction, toast } from "@/components/ui";
import { decryptBackup, encryptBackup, isEncrypted, makeBackup, readBackup, restorePlan, type EncryptedBackup } from "@/lib/backup";
import { routinesCalendar } from "@/lib/calendar";
import { ALL_STORES, DB_VERSION, deleteEverything, dumpStores, getAll, getOne, replaceStores } from "@/lib/db";
import { formatBytes, saveFile } from "@/lib/files";
import { saveSettings, useCollection, usePresets, useSelfTan, useSettings, useToday } from "@/lib/hooks";
import { isInventory, mergeInventory, validateInventory, type Inventory } from "@/lib/inventory";
import { clearPin, lock, type PinRecord } from "@/lib/lock";
import { href } from "@/lib/router";
import type { Product } from "@/lib/types";

function Row({ label, hint, children }: { label: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="px-4 py-3">
      <div className="flex min-h-[34px] items-center justify-between gap-3">
        <span className="text-[15px]">{label}</span>
        {children}
      </div>
      {hint && <p className="mt-1 text-[13px] leading-snug text-muted">{hint}</p>}
    </div>
  );
}

async function readJsonFile(input: HTMLInputElement): Promise<unknown | null> {
  const file = input.files?.[0];
  input.value = "";
  if (!file) return null;
  try {
    return JSON.parse(await file.text());
  } catch {
    throw new Error("Filen kunde inte läsas som JSON.");
  }
}

function FileButton({ label, onFile, accept = "application/json,.json" }: { label: string; onFile: (input: HTMLInputElement) => void; accept?: string }) {
  return (
    <label role="button" className="inline-flex h-9 cursor-pointer items-center rounded-md border border-line px-3 text-[14px] font-medium active:bg-raised">
      {label}
      <input type="file" accept={accept} className="sr-only" aria-label={label} onChange={(e) => onFile(e.target)} />
    </label>
  );
}

export function Settings() {
  const settings = useSettings();
  const presets = usePresets();
  const selftan = useSelfTan();
  const today = useToday();
  const kv = useCollection<{ id: string }>("kv");
  const pin = kv?.find((k) => k.id === "pin") as PinRecord | undefined;
  const [pinSheet, setPinSheet] = useState(false);
  const [usage, setUsage] = useState<{ used: number; persisted: boolean } | null>(null);
  const [exportSheet, setExportSheet] = useState(false);
  const [locked, setLocked] = useState<EncryptedBackup | null>(null);
  const [inventory, setInventory] = useState<{ inv: Inventory; matched: number } | null>(null);
  const [erase, setErase] = useState(false);

  useEffect(() => {
    (async () => {
      const est = await navigator.storage?.estimate?.();
      const persisted = (await navigator.storage?.persisted?.()) ?? false;
      setUsage({ used: est?.usage ?? 0, persisted });
    })();
  }, []);

  if (!kv) return <Loading />;

  const restore = async (data: unknown) => {
    const { stores, includesPhotos } = readBackup(data);
    const products = stores.products?.length ?? 0;
    const ok = await confirmAction({
      title: "Återställ säkerhetskopian?",
      body: `Det som finns i FORM på den här enheten ersätts med säkerhetskopians innehåll (${products} produkter${includesPhotos ? ", med foton" : ", utan foton: dina nuvarande foton behålls"}). PIN-koden behålls.`,
      confirmLabel: "Återställ",
      danger: true,
    });
    if (!ok) return;
    const currentPin = await getOne<PinRecord>("kv", "pin");
    await replaceStores(restorePlan(stores, includesPhotos, currentPin));
    toast("Säkerhetskopian är återställd");
  };

  const onBackupFile = async (input: HTMLInputElement) => {
    try {
      const data = await readJsonFile(input);
      if (!data) return;
      if (isEncrypted(data)) return setLocked(data);
      if (isInventory(data)) return toast("Det här är en produktfil. Importera den under Mina produkter och rutiner.");
      await restore(data);
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const onInventoryFile = async (input: HTMLInputElement) => {
    try {
      const data = await readJsonFile(input);
      if (!data) return;
      const inv = validateInventory(data);
      const existing = await getAll<Product>("products");
      setInventory({ inv, matched: mergeInventory(existing, selftan, inv).matched });
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const applyInventory = async (inv: Inventory) => {
    const existing = await getAll<Product>("products");
    const m = mergeInventory(existing, selftan, inv);
    const kvRows = await getAll<{ id: string }>("kv");
    const nextSettings = { ...settings, ...inv.settings, times: { ...settings.times, ...inv.settings?.times } };
    await replaceStores({
      products: m.products,
      tasks: m.tasks,
      ...(m.presets ? { presets: m.presets } : {}),
      kv: [...kvRows.filter((k) => k.id !== "selftan" && k.id !== "settings"), { id: "selftan", ...m.selftan }, { id: "settings", ...nextSettings }],
    });
    setInventory(null);
    toast(`${inv.products.length} produkter och ${inv.tasks.length} steg är importerade`);
  };

  return (
    <>
      <a href={href("/")} className="-ml-1 mb-3 inline-flex h-9 items-center gap-0.5 text-[15px] text-muted">
        <Icon name="chevronLeft" size={20} />
        Rutiner
      </a>
      <h1 className="mb-6 text-[32px] font-bold leading-none tracking-[-0.035em]">Inställningar</h1>

      <Section title="Rutiner">
        <Group>
          <Row label="Morgon">
            <input type="time" aria-label="Tid för morgon" value={settings.times.morgon} onChange={(e) => saveSettings(settings, { times: { ...settings.times, morgon: e.target.value || "09:00" } })} className="num h-10 rounded-md border border-line bg-bg px-2 text-[16px]" />
          </Row>
          <Row label="Kväll">
            <input type="time" aria-label="Tid för kväll" value={settings.times.kvall} onChange={(e) => saveSettings(settings, { times: { ...settings.times, kvall: e.target.value || "00:30" } })} className="num h-10 rounded-md border border-line bg-bg px-2 text-[16px]" />
          </Row>
          <Row label="Dygnet slutar" hint="Det du gör före den här tiden räknas till dagen innan, så kvällsrutinen efter midnatt hamnar rätt. Tiderna är svensk tid.">
            <Select aria-label="Dygnet slutar" value={settings.dayStartHour} onChange={(e) => saveSettings(settings, { dayStartHour: Number(e.target.value) })} className="!w-24">
              {[0, 1, 2, 3, 4, 5, 6].map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:00
                </option>
              ))}
            </Select>
          </Row>
          {presets.length > 0 && (
            <Row label="Standard i Fixa mig">
              <Select aria-label="Standardvariant" value={settings.defaultPreset} onChange={(e) => saveSettings(settings, { defaultPreset: e.target.value })} className="!w-44">
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} · {p.name}
                  </option>
                ))}
              </Select>
            </Row>
          )}
          <Row label="Påminnelser i kalendern" hint="FORM har ingen server och kan inte skicka notiser. Lägg in rutinerna i kalendern för påminnelser som kommer även när appen är stängd.">
            <Button size="sm" onClick={() => saveFile("form-rutiner.ics", routinesCalendar(settings, today), "text/calendar")}>
              Exportera
            </Button>
          </Row>
          <a href={href("/hud")} className="flex min-h-[52px] items-center justify-between px-4 text-[15px] active:bg-raised">
            Self Tan och behandling
            <Icon name="chevronRight" size={16} className="text-faint" />
          </a>
        </Group>
      </Section>

      <Section title="Utseende">
        <Segmented
          value={settings.theme}
          onChange={(theme) => saveSettings(settings, { theme })}
          options={[
            { value: "dark", label: "Mörkt" },
            { value: "light", label: "Ljust" },
            { value: "system", label: "System" },
          ]}
        />
      </Section>

      <Section title="PIN-lås">
        <Group>
          <Row label="PIN-kod">
            <Button size="sm" onClick={() => setPinSheet(true)}>
              {pin ? "Byt" : "Välj PIN"}
            </Button>
          </Row>
          {pin && (
            <>
              <Row label="Lås efter">
                <Select aria-label="Lås efter" value={settings.lockAfter} onChange={(e) => saveSettings(settings, { lockAfter: Number(e.target.value) })} className="!w-40">
                  <option value={0}>Direkt</option>
                  <option value={1}>1 minut</option>
                  <option value={5}>5 minuter</option>
                  <option value={15}>15 minuter</option>
                  <option value={30}>30 minuter</option>
                </Select>
              </Row>
              <Row label="Lås nu">
                <Button size="sm" onClick={lock}>
                  <Icon name="lock" size={15} />
                  Lås
                </Button>
              </Row>
              <Row label="Ta bort PIN">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    if (await confirmAction({ title: "Ta bort PIN-koden?", body: "FORM öppnas då utan kod.", confirmLabel: "Ta bort", danger: true })) await clearPin();
                  }}
                >
                  Ta bort
                </Button>
              </Row>
            </>
          )}
        </Group>
        <p className="mt-2 text-[13px] leading-snug text-muted">
          PIN-koden är ett enkelt lås mot den som tar upp din olåsta telefon, inte stark säkerhet. Den krypterar inte datan. Glömmer du den finns bara en väg in: radera allt på enheten och återställ en säkerhetskopia.
        </p>
      </Section>

      <Section title="Mina produkter och rutiner">
        <Group>
          <Row label="Importera privat fil" hint="Din personliga produkt- och rutinfil. Den ligger utanför det publika kodförrådet och läses bara här på enheten. Historik, foton och loggar behålls.">
            <FileButton label="Välj fil" onFile={onInventoryFile} />
          </Row>
        </Group>
      </Section>

      <Section title="Säkerhetskopia">
        <Group>
          <Row label="Exportera" hint="En fil med allt. Kan låsas med en lösenfras.">
            <Button size="sm" onClick={() => setExportSheet(true)}>
              Exportera
            </Button>
          </Row>
          <Row label="Återställ" hint="Ersätter datan på enheten med en säkerhetskopia.">
            <FileButton label="Välj fil" onFile={onBackupFile} />
          </Row>
        </Group>
      </Section>

      <Section title="Din data">
        <Group>
          <Row label="Sparat på enheten">
            <span className="num text-[14px] text-muted">{usage ? formatBytes(usage.used) : "–"}</span>
          </Row>
          <Row label="Skydda mot rensning" hint={usage?.persisted ? "Aktiverat." : "Utan skyddet kan webbläsaren rensa datan när enheten får ont om plats."}>
            {!usage?.persisted && (
              <Button
                size="sm"
                onClick={async () => {
                  const ok = (await navigator.storage?.persist?.()) ?? false;
                  setUsage((u) => (u ? { ...u, persisted: ok } : u));
                  toast(ok ? "Skyddet är aktiverat" : "Webbläsaren tillät det inte. Lägg FORM på hemskärmen och försök igen.");
                }}
              >
                Aktivera
              </Button>
            )}
          </Row>
        </Group>
        <div className="mt-3 space-y-2">
          <Note tone="warn" icon="alert">
            Allt ligger bara i webbläsarens lagring på den här enheten. Webbläsaren eller systemet kan radera den, till exempel om du rensar webbplatsdata. Inget synkas mellan enheter. Exportera en säkerhetskopia regelbundet.
          </Note>
        </div>
        <Button variant="danger" block className="mt-4" onClick={() => setErase(true)}>
          Radera all data
        </Button>
      </Section>

      <p className="mb-4 text-center text-[12px] leading-relaxed text-faint">
        FORM har inget konto, ingen server och ingen spårning. Dina uppgifter och foton lämnar aldrig enheten om du inte själv exporterar dem. FORM är en personlig loggbok, inte medicinsk rådgivning.
        <br />
        Databas v{DB_VERSION}
      </p>

      {pinSheet && (
        <Sheet open onClose={() => setPinSheet(false)} title={pin ? "Byt PIN-kod" : "Välj PIN-kod"}>
          <div className="py-4">
            <PinSetup
              title="Ny PIN-kod"
              onDone={() => {
                setPinSheet(false);
                toast("PIN-koden är sparad");
              }}
            />
          </div>
        </Sheet>
      )}
      {exportSheet && <ExportSheet onClose={() => setExportSheet(false)} />}
      {locked && <PassphraseSheet file={locked} onClose={() => setLocked(null)} onData={restore} />}
      {inventory && (
        <Sheet
          open
          onClose={() => setInventory(null)}
          title="Importera produkter och rutiner"
          footer={
            <Button variant="primary" block onClick={() => applyInventory(inventory.inv)}>
              Importera
            </Button>
          }
        >
          <ul className="mb-4 space-y-1.5 text-[15px]">
            <li>{inventory.inv.products.length} produkter, varav {inventory.matched} redan finns och uppdateras</li>
            <li>{inventory.inv.tasks.length} steg i Morgon, Kväll och Fixa mig</li>
            {inventory.inv.presets && <li>{inventory.inv.presets.length} hårvarianter</li>}
          </ul>
          <Note>Stegen i rutinerna ersätts av filens. Produkter som redan finns behåller sina bilder och sin historik. Loggar, foton och tidigare historik ändras inte.</Note>
        </Sheet>
      )}
      {erase && <EraseSheet onClose={() => setErase(false)} />}
    </>
  );
}

function ExportSheet({ onClose }: { onClose: () => void }) {
  const [photos, setPhotos] = useState(true);
  const [protect, setProtect] = useState(false);
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (protect && pass.length < 8) return toast("Lösenfrasen behöver minst 8 tecken");
    setBusy(true);
    try {
      const stores = await dumpStores(ALL_STORES);
      const backup = makeBackup(stores, photos, DB_VERSION);
      const out = protect ? await encryptBackup(backup, pass) : backup;
      const date = new Date().toISOString().slice(0, 10);
      await saveFile(`form-backup-${date}${protect ? "-krypterad" : ""}.json`, JSON.stringify(out), "application/json");
      onClose();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open onClose={onClose} title="Exportera säkerhetskopia" footer={<Button variant="primary" block disabled={busy} onClick={run}>{busy ? "Förbereder" : "Exportera"}</Button>}>
      <div className="mb-4 divide-y divide-line rounded-xl border border-line">
        <label className="flex min-h-[52px] items-center justify-between px-4">
          <span className="text-[15px]">Ta med foton</span>
          <Toggle label="Ta med foton" checked={photos} onChange={setPhotos} />
        </label>
        <label className="flex min-h-[52px] items-center justify-between px-4">
          <span className="text-[15px]">Lås med lösenfras</span>
          <Toggle label="Lås med lösenfras" checked={protect} onChange={setProtect} />
        </label>
      </div>
      {protect ? (
        <>
          <Field label="Lösenfras" hint="Minst 8 tecken. Går inte att återställa om du glömmer den.">
            <TextInput type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
          </Field>
          <p className="text-[13px] text-muted">Filen krypteras med AES-256 på enheten innan den sparas.</p>
        </>
      ) : (
        <Note tone="warn" icon="alert">Utan lösenfras kan vem som helst som får tag i filen läsa den. Förvara den säkert.</Note>
      )}
    </Sheet>
  );
}

function PassphraseSheet({ file, onClose, onData }: { file: EncryptedBackup; onClose: () => void; onData: (d: unknown) => Promise<void> }) {
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Sheet
      open
      onClose={onClose}
      title="Krypterad säkerhetskopia"
      footer={
        <Button
          variant="primary"
          block
          disabled={!pass || busy}
          onClick={async () => {
            setBusy(true);
            try {
              const data = await decryptBackup(file, pass);
              onClose();
              await onData(data);
            } catch (e) {
              toast((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Låser upp" : "Lås upp"}
        </Button>
      }
    >
      <Field label="Lösenfras">
        <TextInput type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} />
      </Field>
    </Sheet>
  );
}

function EraseSheet({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("");
  return (
    <Sheet
      open
      onClose={onClose}
      title="Radera all data"
      footer={
        <Button
          variant="danger"
          block
          disabled={text.trim().toUpperCase() !== "RADERA"}
          onClick={async () => {
            await deleteEverything();
            try {
              localStorage.removeItem("form-pin-attempts");
            } catch {}
            onClose();
            toast("All data är raderad");
          }}
        >
          Radera allt
        </Button>
      }
    >
      <p className="mb-4 text-[14px] leading-relaxed text-muted">Produkter, historik, loggar, foton och PIN-kod raderas från den här enheten. Det går inte att ångra. Rutinerna börjar om från FORMs grundmall.</p>
      <Field label="Skriv RADERA för att bekräfta">
        <TextInput value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="characters" placeholder="RADERA" />
      </Field>
    </Sheet>
  );
}
