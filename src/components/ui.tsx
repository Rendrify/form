import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Art, type ArtName } from "./Art";
import { Icon } from "./Icon";

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

export function PageHeader({
  title,
  eyebrow,
  action,
  back,
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <header className="mb-5">
      {back}
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <p className="mb-1 text-[13px] text-muted">{eyebrow}</p>}
          <h1 className="text-[32px] font-bold leading-none tracking-[-0.035em]">{title}</h1>
        </div>
        {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </div>
    </header>
  );
}

export function Section({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`mb-8 ${className}`}>
      {(title || action) && (
        <div className="mb-2 flex h-7 items-center justify-between">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.09em] text-muted">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** A bordered group of rows, in the manner of an iOS grouped list. */
export function Group({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface ${className}`}>
      {children}
    </div>
  );
}

export function EmptyState({ title, body, action, art }: { title: string; body?: string; action?: ReactNode; art?: ArtName }) {
  return (
    <div className="rounded-xl border border-dashed border-line px-6 py-10 text-center">
      {art && <Art name={art} size={72} className="mx-auto mb-4 text-fg/80" />}
      <p className="font-medium">{title}</p>
      {body && <p className="mx-auto mt-1.5 max-w-xs text-[14px] text-muted">{body}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Loading() {
  return <div className="h-40" aria-busy="true" />;
}

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  block?: boolean;
};

const BTN_VARIANT = {
  primary: "bg-fg text-bg active:opacity-80",
  secondary: "border border-line bg-surface text-fg active:bg-raised",
  ghost: "text-muted hover:text-fg active:text-fg",
  danger: "border border-danger/40 text-danger active:bg-danger/10",
};

export function buttonClass(variant: keyof typeof BTN_VARIANT = "secondary", size: "sm" | "md" = "md", block = false) {
  const s = size === "sm" ? "h-8 px-3 text-[13px]" : "h-11 px-4 text-[15px]";
  return `inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 ${BTN_VARIANT[variant]} ${s} ${block ? "w-full" : ""}`;
}

export function Button({ variant = "secondary", size = "md", block, className = "", ...p }: BtnProps) {
  return <button type="button" {...p} className={`${buttonClass(variant, size, block)} ${className}`} />;
}

export function IconButton({
  icon,
  label,
  className = "",
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: string; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...p}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-md text-muted transition-colors hover:text-fg active:bg-raised disabled:opacity-30 ${className}`}
    >
      <Icon name={icon} size={18} />
    </button>
  );
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="primary" size="sm" onClick={onClick}>
      <Icon name="plus" size={15} />
      {label}
    </Button>
  );
}

// 16px text in inputs: anything smaller makes iOS Safari zoom the page on focus.
export const inputClass =
  "w-full h-11 rounded-md border border-line bg-bg px-3 text-[16px] text-fg outline-none transition-colors placeholder:text-faint focus:border-accent";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="mb-4 block">
      <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[12px] text-faint">{hint}</span>}
    </label>
  );
}

export function TextInput(p: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input type="text" autoComplete="off" {...p} className={`${inputClass} ${p.className ?? ""}`} />;
}

export function TextArea(p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea rows={3} {...p} className={`${inputClass} h-auto resize-y py-2.5 leading-snug ${p.className ?? ""}`} />
  );
}

export function Select(p: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={`${inputClass} appearance-none ${p.className ?? ""}`} />;
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className = "",
}: {
  value: T;
  onChange: (v: T) => void;
  options: readonly { value: T; label: string }[];
  className?: string;
}) {
  return (
    <div role="tablist" className={`flex rounded-md border border-line bg-surface p-0.5 ${className}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`h-8 flex-1 rounded-[5px] px-2 text-[13px] font-medium transition-colors ${
            value === o.value ? "bg-raised text-fg" : "text-muted"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({
  value,
  onChange,
  options,
  label = (v) => v,
}: {
  value: T;
  onChange: (v: T) => void;
  options: readonly T[];
  /** What to show for a value, when the stored value is not the visible text. */
  label?: (v: T) => string;
}) {
  return (
    <div className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
          className={`h-8 shrink-0 rounded-full border px-3 text-[13px] font-medium transition-colors ${
            value === o ? "border-fg bg-fg text-bg" : "border-line text-muted"
          }`}
        >
          {label(o)}
        </button>
      ))}
    </div>
  );
}

/** Numeric rating on a fixed scale, e.g. 1-5 or 0-5. */
export function Scale({
  label,
  value,
  onChange,
  min = 1,
  max = 5,
  low,
  high,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  low?: string;
  high?: string;
}) {
  const values = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div className="mb-4">
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-[13px] font-medium text-muted">{label}</span>
        {(low || high) && (
          <span className="text-[11px] text-faint">
            {low} – {high}
          </span>
        )}
      </div>
      <div className="flex gap-1.5" role="radiogroup" aria-label={label}>
        {values.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            aria-label={`${label} ${v}`}
            onClick={() => onChange(v)}
            className={`num h-10 flex-1 rounded-md border text-[15px] transition-colors ${
              value === v ? "border-accent bg-accent text-bg" : "border-line bg-bg text-muted"
            }`}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CheckBox({
  checked,
  onChange,
  label,
  disabled,
  round,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
  /** A larger, circular target for the main thing on a row. */
  round?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`flex shrink-0 items-center justify-center border transition-colors disabled:opacity-40 ${round ? "h-9 w-9 rounded-full" : "h-6 w-6 rounded-[6px]"} ${
        checked ? "border-accent bg-accent text-bg" : "border-faint bg-transparent text-transparent"
      }`}
    >
      <Icon name="check" size={round ? 19 : 15} className="[stroke-width:2.2]" />
    </button>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-accent" : "bg-line"}`}
    >
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full bg-fg transition-[left] ${checked ? "left-[22px]" : "left-0.5"}`}
      />
    </button>
  );
}

export function Bar({ value, className = "", tone = "accent" }: { value: number; className?: string; tone?: "accent" | "fg" | "danger" | "muted" }) {
  const color = { accent: "bg-accent", fg: "bg-fg", danger: "bg-danger", muted: "bg-faint" }[tone];
  return (
    <div className={`h-1 overflow-hidden rounded-full bg-line ${className}`}>
      <div className={`h-full rounded-full transition-[width] duration-300 ${color}`} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

/** A ring with something in its centre, such as a count or a percentage. */
export function RingLabel({ value, size, stroke, children }: { value: number; size: number; stroke: number; children: ReactNode }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <Ring value={value} size={size} stroke={stroke} />
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

export function Ring({ value, size = 28, stroke = 2.5 }: { value: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
      {v > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          className="transition-[stroke-dashoffset] duration-300"
        />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Sheet: bottom sheet on phones, centred dialog on larger screens.
// ---------------------------------------------------------------------------

let openSheets = 0;

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    openSheets++;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      openSheets--;
      if (openSheets === 0) document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
      <div className="animate-fade absolute inset-0 bg-black/65" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-sheet relative flex max-h-[92dvh] w-full flex-col rounded-t-xl border-t border-line bg-surface md:max-w-lg md:rounded-xl md:border"
      >
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-line pl-5 pr-2.5">
          <h2 className="truncate text-[16px] font-semibold tracking-[-0.01em]">{title}</h2>
          <IconButton icon="close" label="Stäng" onClick={onClose} />
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
        {footer && (
          <footer className="flex shrink-0 gap-2 border-t border-line px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------------------
// Confirm + toast, callable from anywhere. <Host /> is mounted once in Shell.
// ---------------------------------------------------------------------------

interface ConfirmOpts {
  title: string;
  body?: string;
  confirmLabel?: string;
  danger?: boolean;
}

let confirmImpl: ((o: ConfirmOpts) => Promise<boolean>) | null = null;
let toastImpl: ((m: string) => void) | null = null;

export function confirmAction(o: ConfirmOpts): Promise<boolean> {
  return confirmImpl ? confirmImpl(o) : Promise.resolve(window.confirm(o.title));
}

export function toast(message: string) {
  toastImpl?.(message);
}

export function Host() {
  const [c, setC] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const [t, setT] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    confirmImpl = (o) => new Promise((resolve) => setC({ ...o, resolve }));
    toastImpl = (text) => {
      clearTimeout(timer);
      setT({ id: Date.now(), text });
      timer = setTimeout(() => setT(null), 2600);
    };
    return () => {
      confirmImpl = null;
      toastImpl = null;
      clearTimeout(timer);
    };
  }, []);

  const answer = (v: boolean) => {
    c?.resolve(v);
    setC(null);
  };

  return (
    <>
      {c && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center px-8">
          <div className="animate-fade absolute inset-0 bg-black/65" onClick={() => answer(false)} />
          <div role="alertdialog" aria-modal="true" aria-label={c.title} className="animate-fade relative w-full max-w-sm rounded-xl border border-line bg-surface p-5">
            <h2 className="text-[16px] font-semibold">{c.title}</h2>
            {c.body && <p className="mt-1.5 text-[14px] text-muted">{c.body}</p>}
            <div className="mt-5 flex gap-2">
              <Button block onClick={() => answer(false)}>
                Avbryt
              </Button>
              <Button block variant={c.danger ? "danger" : "primary"} onClick={() => answer(true)}>
                {c.confirmLabel ?? "Bekräfta"}
              </Button>
            </div>
          </div>
        </div>
      )}
      {t && (
        <div
          key={t.id}
          role="status"
          className="animate-sheet pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-[80] flex justify-center px-5 md:bottom-8"
        >
          <div className="rounded-md border border-line bg-raised px-4 py-2.5 text-[14px] font-medium">{t.text}</div>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Small pieces used across FORM
// ---------------------------------------------------------------------------

export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "accent" | "warn" | "danger" }) {
  const t = {
    muted: "border-line text-muted",
    accent: "border-accent/40 text-accent",
    warn: "border-warn/40 text-warn",
    danger: "border-danger/40 text-danger",
  }[tone];
  return <span className={`inline-flex h-[22px] shrink-0 items-center rounded-full border px-2 text-[11px] font-medium ${t}`}>{children}</span>;
}

export function Note({ children, tone = "muted", icon = "info" }: { children: ReactNode; tone?: "muted" | "warn" | "danger" | "accent"; icon?: string }) {
  const t = { muted: "text-muted", warn: "text-warn", danger: "text-danger", accent: "text-accent" }[tone];
  return (
    <div className={`flex gap-2.5 rounded-lg bg-raised px-3.5 py-3 text-[14px] leading-snug ${t}`}>
      <Icon name={icon} size={17} className="mt-px" />
      <div className="min-w-0 flex-1 text-fg/90">{children}</div>
    </div>
  );
}

export function Weekdays({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const names = ["M", "T", "O", "T", "F", "L", "S"];
  const long = ["måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag", "söndag"];
  return (
    <div className="flex gap-1.5">
      {names.map((n, i) => {
        const on = value.includes(i);
        return (
          <button
            key={i}
            type="button"
            aria-pressed={on}
            aria-label={long[i]}
            onClick={() => onChange(on ? value.filter((d) => d !== i) : [...value, i].sort())}
            className={`h-10 flex-1 rounded-md border text-[14px] font-medium transition-colors ${on ? "border-accent bg-accent text-bg" : "border-line text-muted"}`}
          >
            {n}
          </button>
        );
      })}
    </div>
  );
}
