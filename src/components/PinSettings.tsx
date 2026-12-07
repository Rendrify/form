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
    <Section title="Privacy lock">
      <Group>
        <Row title="PIN lock" body={hasPin ? "On. FORM asks for your PIN when it opens." : "Off"}>
          {hasPin ? (
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setMode("change")}>
                Change
              </Button>
              <Button size="sm" variant="danger" onClick={() => setMode("off")}>
                Turn off
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={() => setMode("set")}>
              Set PIN
            </Button>
          )}
        </Row>
        {hasPin && (
          <>
            <Row title="Lock after leaving the app">
              <Select aria-label="Lock after" value={settings.lockAfter} onChange={(e) => void saveSettings(settings, { lockAfter: Number(e.target.value) })} className="w-[8.5rem]">
                <option value={0}>Immediately</option>
                <option value={1}>1 minute</option>
                <option value={5}>5 minutes</option>
                <option value={15}>15 minutes</option>
              </Select>
            </Row>
            <Row title="Lock now">
              <Button size="sm" onClick={lock}>
                Lock
              </Button>
            </Row>
          </>
        )}
      </Group>
      <p className="mt-2 text-[12px] leading-relaxed text-faint">
        The PIN keeps FORM closed to someone picking up your unlocked phone. It does not encrypt the data stored on this device, and it cannot be recovered if forgotten. Your phone&apos;s own passcode remains the main protection.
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
    if (mode !== "set" && !(await checkPin(current))) return setError("Current PIN is not right.");
    if (mode === "off") {
      await clearPin();
      toast("PIN lock turned off");
      return onClose();
    }
    if (!validPin(next)) return setError(`Use ${PIN_MIN} to ${PIN_MAX} digits.`);
    if (next !== confirm) return setError("The two PINs do not match.");
    setBusy(true);
    await setPin(next);
    setBusy(false);
    toast(mode === "set" ? "PIN lock on" : "PIN changed");
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={mode === "set" ? "Set PIN" : mode === "change" ? "Change PIN" : "Turn off PIN lock"}
      footer={
        <Button variant={mode === "off" ? "danger" : "primary"} block disabled={busy} onClick={submit}>
          {mode === "off" ? "Turn off" : "Save PIN"}
        </Button>
      }
    >
      {mode !== "set" && (
        <Field label="Current PIN">
          <TextInput {...pinInput} aria-label="Current PIN" value={current} onChange={(e) => setCurrent(digits(e.target.value))} />
        </Field>
      )}
      {mode !== "off" && (
        <>
          <Field label="New PIN" hint={`${PIN_MIN} to ${PIN_MAX} digits`}>
            <TextInput {...pinInput} aria-label="New PIN" value={next} onChange={(e) => setNext(digits(e.target.value))} />
          </Field>
          <Field label="Repeat new PIN">
            <TextInput {...pinInput} aria-label="Repeat new PIN" value={confirm} onChange={(e) => setConfirm(digits(e.target.value))} />
          </Field>
        </>
      )}
      {error && <p className="text-[14px] text-danger">{error}</p>}
    </Sheet>
  );
}
