/* oxlint-disable react/only-export-components -- the class strings below are part of the same small kit */
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";

/** Shared building blocks. Every screen uses these, so the app reads as one product. */

export type Tone = "gray" | "red" | "orange" | "blue" | "green" | "purple";

const TONE_TAG: Record<Tone, string> = {
  gray: "bg-gray-bg text-gray-fg",
  red: "bg-red-bg text-red-fg",
  orange: "bg-orange-bg text-orange-fg",
  blue: "bg-blue-bg text-blue-fg",
  green: "bg-green-bg text-green-fg",
  purple: "bg-purple-bg text-purple-fg",
};

export const TONE_DOT: Record<Tone, string> = {
  gray: "bg-gray",
  red: "bg-red",
  orange: "bg-orange",
  blue: "bg-blue",
  green: "bg-green",
  purple: "bg-purple",
};

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/** A soft tinted tag. `dot` adds a status dot, so state is never shown by color alone. */
export function Tag({ tone = "gray", dot = false, mono = false, children }: { tone?: Tone; dot?: boolean; mono?: boolean; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", TONE_TAG[tone], mono && "font-mono")}>
      {dot && <span aria-hidden="true" className={cx("size-1.5 rounded-full", TONE_DOT[tone])} />}
      {children}
    </span>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
const BUTTON: Record<ButtonVariant, string> = {
  primary: "bg-accent text-white hover:bg-accent-strong shadow-card",
  secondary: "border border-line-strong bg-canvas text-ink hover:bg-hover shadow-card",
  ghost: "text-ink-2 hover:bg-hover hover:text-ink",
  danger: "border border-red-fg/30 bg-canvas text-red-fg hover:bg-red-bg",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: "sm" | "md" }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-sm",
        BUTTON[variant],
        className,
      )}
    />
  );
}

export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={cx("rounded-lg border border-line bg-canvas shadow-card", className)}>
      {children}
    </div>
  );
}

/** Page title row: title, one line of context, and actions on the right. */
export function PageHeader({ title, description, actions, level = 2 }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; level?: 1 | 2 }) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <Heading className="text-2xl font-bold tracking-tight">{title}</Heading>
        {description && <p className="mt-1 text-sm text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Small uppercase label above a group of content. */
export function SectionLabel({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h3 id={id} className="text-xs font-semibold tracking-wide text-ink-3 uppercase">
      {children}
    </h3>
  );
}

/** One headline number. The label says what it is; `hint` says how to read it. */
export function StatTile({ label, value, hint, tone, valueAttrs }: { label: string; value: ReactNode; hint?: ReactNode; tone?: Tone; valueAttrs?: Record<string, string> }) {
  return (
    <Card className="p-4">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-2">
        {tone && <span aria-hidden="true" className={cx("size-1.5 rounded-full", TONE_DOT[tone])} />}
        {label}
      </dt>
      <dd className="tnum mt-1.5 text-2xl font-semibold tracking-tight" {...valueAttrs}>
        {value}
      </dd>
      {hint && <dd className="mt-1 text-xs text-ink-3">{hint}</dd>}
    </Card>
  );
}

const CALLOUT: Record<"error" | "info" | "success" | "warning", string> = {
  error: "border-red-fg/20 bg-red-bg text-red-fg",
  info: "border-line bg-side text-ink",
  success: "border-green-fg/20 bg-green-bg text-green-fg",
  warning: "border-orange-fg/20 bg-orange-bg text-orange-fg",
};

/** Inline message. `error` is announced to screen readers as an alert, the rest as status. */
export function Callout({ kind = "info", role, className, children }: { kind?: keyof typeof CALLOUT; role?: "alert" | "status" | "none"; className?: string; children: ReactNode }) {
  const r = role ?? (kind === "error" ? "alert" : undefined);
  return (
    <div role={r === "none" ? undefined : r} className={cx("rounded-md border px-3 py-2 text-sm", CALLOUT[kind], className)}>
      {children}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line-strong px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-ink-2">{children}</div>}
    </div>
  );
}

/** Grey placeholder shown while data loads. `label` is read by screen readers. */
export function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-2">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="h-4 w-1/3 animate-pulse rounded bg-hover" />
      <div aria-hidden="true" className="h-4 w-2/3 animate-pulse rounded bg-hover" />
      <div aria-hidden="true" className="h-4 w-1/2 animate-pulse rounded bg-hover" />
    </div>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Modal dialog: traps Tab, closes on Escape and backdrop click, and returns focus when it closes. */
/** `focusKey`: change it when the content is swapped (a wizard step), and focus moves to the new content. */
export function Dialog({ title, onClose, children, footer, wide = false, focusKey }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; focusKey?: string | number }) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null; // runs before the focus effect below
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close.current();
      }
      if (e.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const [head, tail] = [items[0], items[items.length - 1]];
      if (!panel.current.contains(document.activeElement)) {
        e.preventDefault();
        head.focus();
      } else if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);

  useEffect(() => {
    const first = panel.current?.querySelector<HTMLElement>("[data-autofocus]") ?? panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel.current)?.focus();
  }, [focusKey]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cx("max-h-full w-full overflow-y-auto rounded-xl bg-canvas shadow-pop", wide ? "max-w-2xl" : "max-w-md")}
      >
        <div className="p-6">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <div className="mt-3 space-y-3 text-sm">{children}</div>
        </div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-side px-6 py-3">{footer}</div>}
      </div>
    </div>
  );
}

/** Shared class strings for native form controls. */
export const inputClass = "rounded-md border border-line-strong bg-canvas px-2 py-1.5 text-sm shadow-card placeholder:text-ink-3";
export const linkClass = "text-accent underline decoration-accent/30 underline-offset-2 hover:decoration-accent";
export const tableHeadClass = "border-b border-line bg-side text-xs font-medium text-ink-2";
