import { useState } from "react";
import { Icon } from "@/components/Icon";
import { PinSetup } from "@/components/PinSetup";
import { Button, Field, Group, Loading, Note, Section, Segmented, Select, Sheet, TextInput, Toggle, confirmAction, toast } from "@/components/ui";
import { decryptBackup, encryptBackup, isEncrypted, makeBackup, readBackup, restorePlan, type EncryptedBackup } from "@/lib/backup";
import { routinesCalendar } from "@/lib/calendar";
import { ALL_STORES, DB_VERSION, deleteEverything, dumpStores, getAll, getOne, replaceStores } from "@/lib/db";
import { saveFile } from "@/lib/files";
import { saveSettings, useCollection, useSelfTan, useSettings, useToday } from "@/lib/hooks";
import { isInventory, mergeInventory, validateInventory, type Inventory } from "@/lib/inventory";
import { clearPin, type PinRecord } from "@/lib/lock";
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
  const selftan = useSelfTan();
  const today = useToday();
  const kv = useCollection<{ id: string }>("kv");
  const pin = kv?.find((k) => k.id === "pin") as PinRecord | undefined;
  const [pinSheet, setPinSheet] = useState(false);
  const [reminders, setReminders] = useState(false);
  const [exportSheet, setExportSheet] = useState(false);
  const [locked, setLocked] = useState<EncryptedBackup | null>(null);
  const [inventory, setInventory] = useState<{ inv: Inventory; matched: number } | null>(null);
  const [erase, setErase] = useState(false);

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
      if (isInventory(data)) return toast("Det här är en produktfil. Välj den under Importera mina produkter.");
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

      <Group className="mb-6">
        <a href={href("/hud")} className="flex min-h-[52px] items-center justify-between px-4 text-[15px] active:bg-raised">
          Self Tan och behandling
          <Icon name="chevronRight" size={16} className="text-faint" />
        </a>
        <button type="button" onClick={() => setReminders(true)} className="flex min-h-[52px] w-full items-center justify-between px-4 text-left text-[15px] active:bg-raised">
          Påminnelser
          <Icon name="chevronRight" size={16} className="text-faint" />
        </button>
        <div className="px-4 py-3">
          <Segmented
            value={settings.theme}
            onChange={(theme) => saveSettings(settings, { theme })}
            options={[
              { value: "dark", label: "Mörkt" },
              { value: "light", label: "Ljust" },
              { value: "system", label: "System" },
            ]}
          />
        </div>
      </Group>

      <Section title="PIN-kod">
        <Group>
          <Row label={pin ? "PIN-kod är på" : "Lås appen med PIN-kod"}>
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
              <Row label="Ta bort PIN-koden">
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
        <p className="mt-2 text-[13px] leading-snug text-muted">Ett enkelt lås, ingen kryptering. Glömmer du koden måste du radera allt och återställa en säkerhetskopia.</p>
      </Section>

      <Section title="Din data">
        <Group>
          <Row label="Importera mina produkter">
            <FileButton label="Välj fil" onFile={onInventoryFile} />
          </Row>
          <Row label="Säkerhetskopiera">
            <Button size="sm" onClick={() => setExportSheet(true)}>
              Exportera
            </Button>
          </Row>
          <Row label="Återställ säkerhetskopia">
            <FileButton label="Välj fil" onFile={onBackupFile} />
          </Row>
        </Group>
        <p className="mt-2 text-[13px] leading-snug text-muted">Allt sparas bara på den här enheten och lämnar den aldrig. Säkerhetskopiera då och då.</p>
        <Button variant="danger" block className="mt-4" onClick={() => setErase(true)}>
          Radera all data
        </Button>
      </Section>

      {reminders && (
        <Sheet
          open
          onClose={() => setReminders(false)}
          title="Påminnelser"
          footer={
            <Button variant="primary" block onClick={() => saveFile("form-rutiner.ics", routinesCalendar(settings, today), "text/calendar")}>
              Lägg till i kalendern
            </Button>
          }
        >
          <p className="mb-4 text-[14px] leading-relaxed text-muted">FORM kan inte skicka notiser. Lägg in rutinerna i telefonens kalender så påminner den dig.</p>
          <Group>
            <Row label="Morgon">
              <input type="time" aria-label="Tid för morgon" value={settings.times.morgon} onChange={(e) => saveSettings(settings, { times: { ...settings.times, morgon: e.target.value || "09:00" } })} className="num h-10 rounded-md border border-line bg-bg px-2 text-[16px]" />
            </Row>
            <Row label="Kväll">
              <input type="time" aria-label="Tid för kväll" value={settings.times.kvall} onChange={(e) => saveSettings(settings, { times: { ...settings.times, kvall: e.target.value || "00:30" } })} className="num h-10 rounded-md border border-line bg-bg px-2 text-[16px]" />
            </Row>
          </Group>
        </Sheet>
      )}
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
          <p className="text-[14px] leading-relaxed text-muted">Stegen i rutinerna ersätts av filens. Bilder, historik, loggar och foton behålls.</p>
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
        </>
      ) : (
        <p className="text-[13px] text-muted">Utan lösenfras kan den som får tag i filen läsa den.</p>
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
