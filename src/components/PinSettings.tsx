"use client";

import { useState } from "react";
import { PIN_MAX, PIN_MIN, checkPin, clearPin, lock, setPin, validPin } from "@/lib/lock";
import { saveSettings, useCollection, useSettings } from "@/lib/hooks";
import { Button, Field, Group, Section, Select, Sheet, TextInput, toast } from "./ui";

type Mode = "set" | "change" | "off";

const pinInput = {
  type: "password",
  inputMode: "numeric" as const,
  pattern: "[0-9]*",
  autoComplete: "off",
  maxLength: PIN_MAX,
  className: "num tracking-[0.3em]",
};

function Row({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) {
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

export function PinSettings() {
  const settings = useSettings();
  const kv = useCollection<{ id: string }>("kv");
  const hasPin = !!kv?.some((k) => k.id === "pin");
  const [mode, setMode] = useState<Mode | null>(null);

  return (
    <Section title="Sekretesslås">
      <Group>
        <Row title="PIN-lås" body={hasPin ? "På. FORM frågar efter din PIN när appen öppnas." : "Av"}>
          {hasPin ? (
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setMode("change")}>
                Byt
              </Button>
              <Button size="sm" variant="danger" onClick={() => setMode("off")}>
                Stäng av
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={() => setMode("set")}>
              Ange PIN
            </Button>
          )}
        </Row>
        {hasPin && (
          <>
            <Row title="Lås när du lämnar appen">
              <Select aria-label="Lås efter" value={settings.lockAfter} onChange={(e) => void saveSettings(settings, { lockAfter: Number(e.target.value) })} className="w-[8.5rem]">
                <option value={0}>Direkt</option>
                <option value={1}>1 minut</option>
                <option value={5}>5 minuter</option>
                <option value={15}>15 minuter</option>
              </Select>
            </Row>
            <Row title="Lås nu">
              <Button size="sm" onClick={lock}>
                Lås
              </Button>
            </Row>
          </>
        )}
      </Group>
      <p className="mt-2 text-[12px] leading-relaxed text-faint">
        PIN-koden håller FORM stängt för den som tar upp din olåsta telefon. Den krypterar inte datan på enheten och går inte att återställa om du glömmer den. Telefonens egen kod är fortfarande det viktigaste skyddet.
      </p>
      {mode && <PinSheet mode={mode} onClose={() => setMode(null)} />}
    </Section>
  );
}

function PinSheet({ mode, onClose }: { mode: Mode; onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const digits = (v: string) => v.replace(/\D/g, "").slice(0, PIN_MAX);

  const submit = async () => {
    setError("");
    if (mode !== "set" && !(await checkPin(current))) return setError("Nuvarande PIN stämmer inte.");
    if (mode === "off") {
      await clearPin();
      toast("PIN-låset är avstängt");
      return onClose();
    }
    if (!validPin(next)) return setError(`Använd ${PIN_MIN} till ${PIN_MAX} siffror.`);
    if (next !== confirm) return setError("PIN-koderna stämmer inte överens.");
    setBusy(true);
    await setPin(next);
    setBusy(false);
    toast(mode === "set" ? "PIN-låset är på" : "PIN-koden är bytt");
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={mode === "set" ? "Ange PIN" : mode === "change" ? "Byt PIN" : "Stäng av PIN-låset"}
      footer={
        <Button variant={mode === "off" ? "danger" : "primary"} block disabled={busy} onClick={submit}>
          {mode === "off" ? "Stäng av" : "Spara PIN"}
        </Button>
      }
    >
      {mode !== "set" && (
        <Field label="Nuvarande PIN">
          <TextInput {...pinInput} aria-label="Nuvarande PIN" value={current} onChange={(e) => setCurrent(digits(e.target.value))} />
        </Field>
      )}
      {mode !== "off" && (
        <>
          <Field label="Ny PIN" hint={`${PIN_MIN} till ${PIN_MAX} siffror`}>
            <TextInput {...pinInput} aria-label="Ny PIN" value={next} onChange={(e) => setNext(digits(e.target.value))} />
          </Field>
          <Field label="Upprepa ny PIN">
            <TextInput {...pinInput} aria-label="Upprepa ny PIN" value={confirm} onChange={(e) => setConfirm(digits(e.target.value))} />
          </Field>
        </>
      )}
      {error && <p className="text-[14px] text-danger">{error}</p>}
    </Sheet>
  );
}
