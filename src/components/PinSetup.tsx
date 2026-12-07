import { useState } from "react";
import { setPin } from "@/lib/lock";
import { PinPad } from "./LockScreen";
import { toast } from "./ui";

/** Choose a four-digit PIN, then enter it again. */
export function PinSetup({ onDone, onSkip, title = "Välj en PIN-kod" }: { onDone: () => void; onSkip?: () => void; title?: string }) {
  const [first, setFirst] = useState<string | null>(null);
  const [mismatch, setMismatch] = useState(0);

  const complete = async (pin: string) => {
    if (first === null) {
      setFirst(pin);
      return;
    }
    if (pin !== first) {
      setFirst(null);
      setMismatch((n) => n + 1);
      return;
    }
    try {
      await setPin(pin);
      onDone();
    } catch (e) {
      toast((e as Error).message);
    }
  };

  return (
    <div className="flex flex-col items-center">
      <h2 className="text-[22px] font-semibold tracking-[-0.02em]">{first === null ? title : "Ange den igen"}</h2>
      <p className={`mt-2 mb-9 h-5 text-[14px] ${mismatch && first === null ? "text-danger" : "text-muted"}`} aria-live="polite">
        {mismatch && first === null ? "Koderna stämde inte. Försök igen." : "Fyra siffror"}
      </p>
      <PinPad key={`${first === null}-${mismatch}`} length={4} onComplete={complete} error={mismatch > 0 && first === null} />
      {onSkip && (
        <button type="button" onClick={onSkip} className="mt-9 h-11 px-4 text-[14px] text-muted">
          Inte nu
        </button>
      )}
    </div>
  );
}

export function FirstLaunch({ onDone }: { onDone: () => void }) {
  return (
    <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-y-auto bg-bg px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="mb-2 text-[15px] font-semibold tracking-[0.28em]">FORM</div>
      <p className="mb-10 max-w-xs text-center text-[14px] leading-relaxed text-muted">
        En PIN-kod håller appen stängd för den som tar upp din olåsta telefon. Den krypterar inte datan och går inte att återställa utan att radera allt.
      </p>
      <PinSetup onDone={onDone} onSkip={onDone} />
    </div>
  );
}
