import { useCallback, useEffect, useState, type ReactNode } from "react";
import { auditLog, deleteWorkspace, listCases, messageOf, resetDemo, workspaceInfo, type CaseSummary } from "../lib/api";
import { casesToCsv, downloadCsv, eventsToCsv } from "../lib/export";
import { dateTime, isClosed, money, plural } from "../lib/format";
import { routeHref } from "../lib/route";
import type { SessionSummary } from "../lib/session";
import { Icon } from "./icons";
import { Button, Callout, Card, Dialog, Loading, PageHeader, Tag, cx, linkClass } from "./ui";

/** A settings row: what it is on the left, the control on the right. */
function Row({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
      <div className="min-w-0 flex-1 basis-72">
        <p className="text-sm font-medium">{title}</p>
        <div className="mt-0.5 text-sm text-ink-2">{children}</div>
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

function Section({ title, children, danger = false }: { title: string; children: ReactNode; danger?: boolean }) {
  const id = `ws-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h3 id={id} className={cx("text-xs font-semibold tracking-wide uppercase", danger ? "text-red-fg" : "text-ink-3")}>{title}</h3>
      <Card className={cx("divide-y divide-line", danger && "border-red-fg/25")}>{children}</Card>
    </section>
  );
}

const summarize = (cases: CaseSummary[]): SessionSummary => ({
  cases: cases.length,
  closed: cases.filter((c) => isClosed(c.status)).length,
  errors: cases.reduce((n, c) => n + c.error_count, 0),
  overcharge: cases.reduce((n, c) => n + Number(c.est_overcharge), 0),
});

const stamp = () => new Date().toISOString().slice(0, 10);

export default function Workspace({ onEnded, onReplayTour }: { onEnded: (summary: SessionSummary) => void; onReplayTour: () => void }) {
  const [cases, setCases] = useState<CaseSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<"reset" | "end" | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const load = useCallback(() => listCases().then(setCases, (e) => setError(messageOf(e))), []);
  useEffect(() => {
    void load();
  }, [load]);

  const info = workspaceInfo();
  const totals = summarize(cases ?? []);
  const closed = (cases ?? []).filter((c) => isClosed(c.status));

  async function download(make: () => Promise<{ csv: string; filename: string }>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { csv, filename } = await make();
      downloadCsv(csv, filename);
      setNotice(`Downloaded ${filename}.`);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  function open(which: "reset" | "end") {
    setDialogError(null);
    setDialog(which);
  }

  async function confirmReset() {
    setBusy(true);
    setDialogError(null);
    try {
      await resetDemo();
      await load();
      setDialog(null);
      setNotice("Demo data was reset to the sample cases.");
    } catch (e) {
      setDialogError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function confirmEnd() {
    setBusy(true);
    setDialogError(null);
    const summary = totals; // captured before the data is gone
    try {
      await deleteWorkspace();
      onEnded(summary);
    } catch (e) {
      setDialogError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Workspace" description="What this workspace holds, what leaves the app, and how to take your work with you or delete it." />
      {error && <Callout kind="error">{error}</Callout>}
      {notice && <Callout kind="success" role="status">{notice}</Callout>}

      <Section title="This workspace">
        <div className="px-5 py-4">
          <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-ink-3">Workspace ID</dt>
              <dd className="mt-0.5 font-mono">{info.id ? info.id.slice(0, 8) : "…"}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-3">Created</dt>
              <dd className="mt-0.5">{info.createdAt ? dateTime(info.createdAt.toISOString()) : "…"}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-3">Deleted automatically</dt>
              <dd className="mt-0.5">{info.expiresAt ? dateTime(info.expiresAt.toISOString()) : "24 hours after it was created"}</dd>
            </div>
          </dl>
        </div>
        <div className="px-5 py-4">
          {cases === null ? (
            error ? <p className="text-sm text-ink-2">Counts are unavailable right now.</p> : <Loading label="Loading workspace…" />
          ) : (
            <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
              {(
                [
                  ["Cases", String(totals.cases)],
                  ["Cases closed", String(totals.closed)],
                  ["Billing errors", String(totals.errors)],
                  ["Est. overcharge", money(totals.overcharge)],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-ink-3">{label}</dt>
                  <dd className="tnum mt-0.5 text-xl font-semibold tracking-tight">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </Section>

      <Section title="What leaves this app">
        <div className="grid gap-x-8 gap-y-4 px-5 py-4 text-sm sm:grid-cols-2">
          <div>
            <p className="flex items-center gap-1.5 font-medium"><Icon name="shield" /> Stays here</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-ink-2">
              <li>Bills and their lines</li>
              <li>Findings and your accept or reject decisions</li>
              <li>Dispute letters</li>
              <li>The audit log</li>
            </ul>
          </div>
          <div>
            <p className="flex items-center gap-1.5 font-medium"><Icon name="arrow" /> Sent to an AI model</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-ink-2">
              <li>PDF page images, so the bill can be read. On text PDFs, names, phone numbers, addresses and member IDs are blacked out first where possible.</li>
              <li>The text of a finding, when you ask to have it explained.</li>
            </ul>
          </div>
          <p className="text-ink-2 sm:col-span-2">
            Nothing is emailed or sent to a provider. You download each letter yourself. Use synthetic or test bills only.
          </p>
        </div>
      </Section>

      <Section title="Take your work with you">
        <Row
          title="Activity log"
          action={
            <Button disabled={busy} onClick={() => download(async () => ({ csv: eventsToCsv(await auditLog()), filename: `priorpath-activity-${stamp()}.csv` }))}>
              <Icon name="download" /> Download activity log (CSV)
            </Button>
          }
        >
          The latest 200 uploads, audit runs, decisions and letters in this workspace, with the Medicare data versions used.
        </Row>
        <Row
          title="Case summary"
          action={
            <Button disabled={busy} onClick={() => download(async () => ({ csv: casesToCsv(await listCases()), filename: `priorpath-cases-${stamp()}.csv` }))}>
              <Icon name="download" /> Download case summary (CSV)
            </Button>
          }
        >
          One row per case: provider, status, billing errors and amounts.
        </Row>
        <Row title="Approved letters">
          {cases !== null && closed.length === 0 ? (
            <p>No letters are approved yet. Approve a letter on a case, then download it there.</p>
          ) : (
            <>
              <p>Letters are downloaded from their case as .txt or .docx.</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {closed.map((c) => (
                  <li key={c.id}>
                    <a href={routeHref({ name: "case", id: c.id })} className={cx(linkClass, "font-mono")}>{c.claim_id}</a>
                    <span className="sr-only">, {c.provider ?? "unknown provider"}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Row>
      </Section>

      <Section title="Demo">
        <Row title="Welcome tour" action={<Button onClick={onReplayTour}>Replay the welcome</Button>}>
          See the short introduction and the getting started checklist again.
        </Row>
        <Row title="Reset demo data" action={<Button disabled={busy} onClick={() => open("reset")}>Reset demo data</Button>}>
          Put the sample cases back as they were. Your uploads, decisions and letters are removed.
        </Row>
      </Section>

      <Section title="End session" danger>
        <Row
          title="Delete this workspace now"
          action={
            <Button variant="danger" disabled={busy} onClick={() => open("end")}>
              <Icon name="exit" /> End session and delete my data
            </Button>
          }
        >
          Removes every case, letter and log entry from the server right away, without waiting for the 24 hour clean-up.
        </Row>
      </Section>

      {dialog === "reset" && (
        <Dialog
          title="Reset demo data?"
          onClose={() => !busy && setDialog(null)}
          footer={
            <>
              <Button data-autofocus disabled={busy} onClick={() => setDialog(null)}>Cancel</Button>
              <Button variant="primary" disabled={busy} onClick={confirmReset}>{busy ? "Resetting…" : "Reset"}</Button>
            </>
          }
        >
          <p>The sample cases go back to how they started. Anything you uploaded, decided or drafted in this workspace is removed.</p>
          {dialogError && <Callout kind="error">{dialogError}</Callout>}
        </Dialog>
      )}

      {dialog === "end" && (
        <Dialog
          title="End session and delete everything?"
          onClose={() => !busy && setDialog(null)}
          footer={
            <>
              <Button data-autofocus disabled={busy} onClick={() => setDialog(null)}>Cancel</Button>
              <Button variant="danger" disabled={busy} onClick={confirmEnd}>{busy ? "Deleting…" : "Delete everything"}</Button>
            </>
          }
        >
          <p>This deletes, for good:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>{cases === null ? "Every case" : plural(totals.cases, "case")} and the bill lines and findings in {totals.cases === 1 ? "it" : "them"}</li>
            <li>Their dispute letters{totals.closed > 0 && <> <Tag tone="green">{totals.closed} approved</Tag></>}</li>
            <li>The audit log</li>
          </ul>
          <Callout kind="warning">This cannot be undone. Download the activity log and any approved letters first if you want to keep them.</Callout>
          {dialogError && <Callout kind="error">Nothing was deleted: {dialogError}</Callout>}
        </Dialog>
      )}
    </div>
  );
}
