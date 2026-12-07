import { useCallback, useEffect, useRef, useState } from "react";
import { deleteEverything } from "@/lib/db";
import { checkPin, clearPin, readAttempts, recordFailure, resetAttempts, triesLeft, unlock } from "@/lib/lock";
import { Icon } from "./Icon";
import { Button, Field, Sheet, TextInput } from "./ui";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];

/** Numeric keypad with dots. Calls onComplete when `length` digits are entered. */
export function PinPad({ length, onComplete, disabled, error }: { length: number; onComplete: (pin: string) => void; disabled?: boolean; error?: boolean }) {
  const [pin, setPin] = useState("");
  // The latest value, so quick taps never see a stale PIN and a full PIN is
  // reported exactly once.
  const current = useRef("");

  const press = useCallback(
    (k: string) => {
      if (disabled) return;
      const p = current.current;
      if (k === "del") {
        current.current = p.slice(0, -1);
      } else {
        if (p.length >= length) return;
        current.current = p + k;
        if (current.current.length === length) {
          const done = current.current;
          setTimeout(() => onComplete(done), 90);
        }
      }
      setPin(current.current);
    },
    [disabled, length, onComplete],
  );

  // A wrong PIN clears the dots.
  useEffect(() => {
    if (!error) return;
    current.current = "";
    queueMicrotask(() => setPin(""));
  }, [error]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("del");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  return (
    <div className="flex flex-col items-center">
      <div className={`mb-10 flex gap-3.5 ${error ? "animate-shake" : ""}`} aria-label={`${pin.length} av ${length} siffror angivna`} role="status">
        {Array.from({ length }, (_, i) => (
          <span key={i} className={`h-3 w-3 rounded-full border transition-colors ${i < pin.length ? "border-fg bg-fg" : "border-faint"}`} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-x-6 gap-y-4">
        {KEYS.map((k, i) =>
          k === "" ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => press(k)}
              aria-label={k === "del" ? "Radera siffra" : k}
              className={`num flex h-[72px] w-[72px] items-center justify-center rounded-full text-[28px] transition-colors disabled:opacity-30 ${
                k === "del" ? "text-muted active:text-fg" : "border border-line bg-surface active:bg-raised"
              }`}
            >
              {k === "del" ? <Icon name="chevronLeft" size={24} /> : k}
            </button>
          ),
        )}
      </div>
    </div>
  );
}

export function LockScreen({ length }: { length: number }) {
  const [error, setError] = useState(0);
  const [checking, setChecking] = useState(false);
  const [attempts, setAttempts] = useState(readAttempts);
  const [now, setNow] = useState(() => Date.now());
  const [forgot, setForgot] = useState(false);

  const waiting = attempts.until > now;
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [waiting]);

  const submit = useCallback(async (pin: string) => {
    setChecking(true);
    const ok = await checkPin(pin);
    setChecking(false);
    if (ok) {
      resetAttempts();
      unlock();
    } else {
      setAttempts(recordFailure());
      setNow(Date.now());
      setError((n) => n + 1);
    }
  }, []);

  const seconds = Math.ceil((attempts.until - now) / 1000);
  const message = waiting
    ? `För många försök. Försök igen om ${seconds >= 60 ? `${Math.ceil(seconds / 60)} min` : `${seconds} s`}.`
    : error
      ? triesLeft(attempts) > 0
        ? `Fel PIN. ${triesLeft(attempts)} försök kvar före väntetid.`
        : "Fel PIN."
      : "Ange din PIN";

  return (
    <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-bg px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="mb-3 text-[15px] font-semibold tracking-[0.28em]">FORM</div>
      <p className={`mb-8 h-5 text-[14px] ${error || waiting ? "text-danger" : "text-muted"}`} aria-live="polite">
        {message}
      </p>
      <PinPad key={error} length={length} onComplete={submit} disabled={checking || waiting} error={error > 0} />
      <button type="button" onClick={() => setForgot(true)} className="mt-10 text-[13px] text-muted">
        Glömt PIN-koden?
      </button>
      {forgot && <ForgotSheet onClose={() => setForgot(false)} />}
    </div>
  );
}

function ForgotSheet({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("");
  const erase = async () => {
    await deleteEverything();
    await clearPin();
    unlock();
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title="Glömd PIN-kod"
      footer={
        <Button variant="danger" block disabled={text.trim().toUpperCase() !== "RADERA"} onClick={erase}>
          Radera all data och ta bort PIN
        </Button>
      }
    >
      <p className="mb-4 text-[14px] leading-relaxed text-muted">
        FORM har inget konto och ingen server, så PIN-koden går inte att återställa. Enda vägen in är att radera allt som FORM har sparat på den här enheten, även foton. Har du en säkerhetskopia kan du importera den efteråt.
      </p>
      <Field label="Skriv RADERA för att bekräfta">
        <TextInput value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="characters" placeholder="RADERA" />
      </Field>
    </Sheet>
  );
}
