import { useEffect, useRef } from "react";
import { money } from "../lib/format";
import type { SessionSummary } from "../lib/session";
import { Icon } from "./icons";
import { Button, Callout } from "./ui";

/** Shown after the workspace is deleted. Makes no API call: any call would create a new workspace. */
export default function Goodbye({ summary, onRestart, busy = false, error = null }: { summary: SessionSummary; onRestart: () => void; busy?: boolean; error?: string | null }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const recap: [string, string][] = [
    ["Cases audited", String(summary.cases)],
    ["Cases closed", String(summary.closed)],
    ["Billing errors found", String(summary.errors)],
    ["Est. overcharge identified", money(summary.overcharge)],
  ];

  return (
    <main className="flex min-h-screen items-center justify-center bg-side px-5 py-10 text-ink">
      <div className="w-full max-w-lg rounded-xl border border-line bg-canvas p-8 shadow-card">
        <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-green-bg text-green-fg">
          <Icon name="check" className="size-5" />
        </span>
        <h1 ref={heading} tabIndex={-1} className="mt-4 text-2xl font-bold tracking-tight outline-none">Your workspace is deleted</h1>
        <p className="mt-2 text-sm text-ink-2">
          The cases, letters and audit log are gone from the server, and this browser's session has ended. Nothing is kept.
        </p>

        <h2 className="mt-6 text-xs font-semibold tracking-wide text-ink-3 uppercase">This session</h2>
        <dl className="mt-2 divide-y divide-line rounded-lg border border-line">
          {recap.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 px-3 py-2 text-sm">
              <dt className="text-ink-2">{label}</dt>
              <dd className="tnum font-medium">{value}</dd>
            </div>
          ))}
        </dl>

        {error && <Callout kind="error" className="mt-4">Couldn't start a new workspace: {error}</Callout>}

        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="primary" onClick={onRestart} disabled={busy}>
            {busy ? "Starting…" : "Start a new workspace"}
          </Button>
          <a href="https://github.com/Ttheegela/PriorPath" className="text-sm text-ink-2 underline decoration-line-strong underline-offset-2 hover:text-ink">
            See how PriorPath works on GitHub
          </a>
        </div>
        <p className="mt-4 text-xs text-ink-3">A new workspace starts with fresh sample cases. You can close this tab instead.</p>
      </div>
    </main>
  );
}
