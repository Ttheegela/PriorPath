import { useEffect, useMemo, useState, type ReactNode } from "react";
import { auditLog, getHealth, listCases, messageOf, type AuditEvent, type CaseSummary, type Health } from "../lib/api";
import { dateTime, humanizeAction, isClosed, money, PIPELINE, plural, statusLabel, statusTone } from "../lib/format";
import { isPlainClick, routeHref, type Route } from "../lib/route";
import { checklistHidden, hideChecklist } from "../lib/session";
import { Icon } from "./icons";
import { Button, Callout, Card, EmptyState, Loading, PageHeader, SectionLabel, StatTile, Tag, TONE_DOT, cx, linkClass } from "./ui";

type HealthState = Health | "loading" | "unavailable";

interface Step {
  label: string;
  done: boolean;
  action: string;
  target: Route;
}

const LETTER_STATES = new Set(["letter_ready", "approved", "exported"]);

function buildSteps(cases: CaseSummary[], events: AuditEvent[], firstOpen: CaseSummary | undefined): Step[] {
  const has = (action: string) => events.some((e) => e.action === action);
  const reviewed = events.some((e) => e.action === "flag_reviewed" && (e.detail.to === "accepted" || e.detail.to === "rejected"));
  const some = (test: (status: string) => boolean) => cases.some((c) => test(c.status));
  const inProgress = cases.find((c) => c.status === "letter_ready") ?? cases.find((c) => c.status === "approved") ?? firstOpen;
  const caseTarget = (c: CaseSummary | undefined): Route => (c ? { name: "case", id: c.id } : { name: "cases" });
  // Send each step to a case where it can be done: one with findings to review, then the one just reviewed.
  const toReview = cases.filter((c) => c.status === "needs_review").sort((a, b) => Number(b.est_overcharge) - Number(a.est_overcharge))[0] ?? firstOpen;
  const acceptedIn = events.find((e) => e.action === "flag_reviewed" && e.detail.to === "accepted" && cases.some((c) => c.id === e.case_id && c.status === "needs_review"))?.case_id;
  const toDraft = cases.find((c) => c.id === acceptedIn) ?? toReview;
  return [
    { label: "Workspace ready with sample cases", done: true, action: "", target: { name: "overview" } },
    { label: "Open a case and accept or reject a finding", done: reviewed || some((s) => LETTER_STATES.has(s)), action: "Open a case", target: caseTarget(toReview) },
    { label: "Draft a dispute letter from the accepted findings", done: has("letter_drafted") || some((s) => LETTER_STATES.has(s)), action: "Draft a letter", target: caseTarget(toDraft) },
    { label: "Approve the letter", done: has("letter_approved") || some(isClosed), action: "Approve the letter", target: caseTarget(inProgress) },
    { label: "Export the approved letter", done: has("letter_exported") || some((s) => s === "exported"), action: "Export the letter", target: caseTarget(inProgress) },
  ];
}

function Checklist({ steps, onNavigate, onDismiss }: { steps: Step[]; onNavigate: (r: Route) => void; onDismiss: () => void }) {
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  return (
    <Card className="p-5" role="region" aria-label="Getting started">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="font-semibold">Getting started</p>
          <p className="text-sm text-ink-2">Take one bill from finding to exported letter.</p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="tnum text-xs text-ink-2">{done} of {steps.length}</span>
          <div role="progressbar" aria-label="Getting started progress" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} className="h-1.5 w-32 overflow-hidden rounded-full bg-hover">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(done / steps.length) * 100}%` }} />
          </div>
          <Button variant="ghost" size="sm" onClick={onDismiss}>Dismiss</Button>
        </div>
      </div>
      <ol className="mt-4 space-y-1">
        {steps.map((s) => (
          <li key={s.label} className={cx("flex min-h-9 items-center gap-2.5 rounded-md px-2 py-1 text-sm", s === next && "bg-accent-soft")}>
            <span
              aria-hidden="true"
              className={cx("flex size-4.5 shrink-0 items-center justify-center rounded-full border", s.done ? "border-green bg-green text-white" : s === next ? "border-accent bg-canvas" : "border-line-strong bg-canvas")}
            >
              {s.done && <Icon name="check" className="size-3" />}
            </span>
            <span className={cx(s.done && "text-ink-3 line-through")}>{s.label}</span>
            <span className="sr-only">{s.done ? "(done)" : "(to do)"}</span>
            {s === next && (
              <Button variant="primary" size="sm" className="ml-auto" onClick={() => onNavigate(s.target)}>
                {s.action}
                <Icon name="arrow" className="size-3" />
              </Button>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Pipeline({ cases, onNavigate }: { cases: CaseSummary[]; onNavigate: (r: Route) => void }) {
  const counts = PIPELINE.map((status) => ({ status, n: cases.filter((c) => c.status === status).length }));
  const summary = counts.map(({ status, n }) => `${statusLabel(status)} ${n}`).join(", ");
  return (
    <Card className="p-5">
      <div role="img" aria-label={`Case pipeline: ${summary}`} className="flex h-2.5 gap-0.5">
        {counts.filter((c) => c.n > 0).map(({ status, n }) => (
          <div key={status} title={`${statusLabel(status)}: ${plural(n, "case")}`} className={cx("min-w-1.5 rounded-sm", TONE_DOT[statusTone(status)])} style={{ flexGrow: n, flexBasis: 0 }} />
        ))}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-6">
        {counts.map(({ status, n }) => (
          <li key={status}>
            <button type="button" onClick={() => onNavigate({ name: "cases" })} className="-mx-1.5 flex w-full flex-col rounded-md px-1.5 py-1 text-left hover:bg-hover">
              <span className="flex items-center gap-1.5 text-xs text-ink-2">
                <span aria-hidden="true" className={cx("size-2 rounded-sm", TONE_DOT[statusTone(status)])} />
                {statusLabel(status)}
              </span>
              <span className={cx("tnum text-lg font-semibold", n === 0 && "text-ink-3")}>{n}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function StatusItem({ label, state }: { label: string; state: "ok" | "down" | "loading" | "unavailable" }) {
  const word = state === "ok" ? "Operational" : state === "down" ? "Down" : state === "loading" ? "Checking" : "Unavailable";
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden="true" className={cx("size-1.5 rounded-full", state === "ok" ? "bg-green" : state === "down" ? "bg-red" : "bg-gray")} />
      <span className="text-ink-2">{label}</span>
      <span className="font-medium">{word}</span>
    </span>
  );
}

function Panel({ title, id, action, children }: { title: string; id: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-2">
      <div className="flex items-center justify-between">
        <SectionLabel id={id}>{title}</SectionLabel>
        {action}
      </div>
      <Card className="overflow-hidden">{children}</Card>
    </section>
  );
}

export default function Overview({ onOpenCase, onNavigate }: { onOpenCase: (id: string) => void; onNavigate: (r: Route) => void }) {
  const [cases, setCases] = useState<CaseSummary[] | null>(null);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [health, setHealth] = useState<HealthState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(checklistHidden);

  useEffect(() => {
    let live = true;
    listCases().then((c) => live && setCases(c), (e) => live && setError(messageOf(e)));
    auditLog().then((e) => live && setEvents(e), () => undefined); // the page works without activity
    getHealth().then((h) => live && setHealth(h), () => live && setHealth("unavailable"));
    return () => {
      live = false;
    };
  }, []);

  const stats = useMemo(() => {
    const all = cases ?? [];
    const open = all.filter((c) => !isClosed(c.status)).sort((a, b) => Number(b.est_overcharge) - Number(a.est_overcharge));
    return {
      open,
      closed: all.length - open.length,
      errors: all.reduce((n, c) => n + c.error_count, 0),
      overcharge: all.reduce((n, c) => n + Number(c.est_overcharge), 0),
      flagged: all.filter((c) => c.error_count > 0).length,
    };
  }, [cases]);

  const claimOf = useMemo(() => new Map((cases ?? []).map((c) => [c.id, c.claim_id])), [cases]);
  const recent = useMemo(() => [...events].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 6), [events]);

  const caseLink = (id: string) => ({
    href: routeHref({ name: "case", id }),
    onClick: (e: React.MouseEvent) => {
      if (!isPlainClick(e)) return;
      e.preventDefault();
      onOpenCase(id);
    },
  });

  const header = (
    <PageHeader
      title="Overview"
      description="Where every bill in this workspace stands, and what needs you next."
      actions={
        <>
          <Button onClick={() => onNavigate({ name: "cases" })}>View all cases</Button>
          <Button variant="primary" onClick={() => onNavigate({ name: "cases", upload: true })}>
            <Icon name="upload" />
            New audit
          </Button>
        </>
      }
    />
  );

  if (error) return <div className="space-y-6">{header}<Callout kind="error">{error}</Callout></div>;
  if (!cases) return <div className="space-y-6">{header}<Loading label="Loading overview…" /></div>;

  const steps = buildSteps(cases, events, stats.open[0]);
  const showChecklist = !hidden && steps.some((s) => !s.done);
  const total = cases.length;
  const part = (state: HealthState, key: "status" | "db") => (typeof state === "string" ? state : state[key] === "ok" ? "ok" : "down");

  return (
    <div className="space-y-8">
      {header}

      {total === 0 ? (
        <EmptyState title="No cases in this workspace yet">
          <p>Upload a FHIR claim or a PDF bill and the audit runs by itself.</p>
          <Button variant="primary" className="mt-4" onClick={() => onNavigate({ name: "cases", upload: true })}>Upload a bill</Button>
        </EmptyState>
      ) : (
        <>
          {showChecklist && (
            <Checklist
              steps={steps}
              onNavigate={onNavigate}
              onDismiss={() => {
                hideChecklist();
                setHidden(true);
              }}
            />
          )}

          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Cases awaiting review" value={stats.open.length} hint={`of ${total} in workspace`} tone="blue" />
            <StatTile label="Billing errors found" value={stats.errors} hint={`across ${plural(stats.flagged, "case")}`} tone="red" />
            <StatTile label="Est. overcharge identified" value={money(stats.overcharge)} hint="From billing errors only" tone="orange" />
            <StatTile label="Letters approved" value={stats.closed} hint={`${Math.round((stats.closed / total) * 100)}% of cases`} tone="green" />
          </dl>

          <section aria-labelledby="pipeline-heading" className="space-y-2">
            <SectionLabel id="pipeline-heading">Case pipeline</SectionLabel>
            <Pipeline cases={cases} onNavigate={onNavigate} />
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel
              title="Needs attention"
              id="attention-heading"
              action={<a href={routeHref({ name: "cases" })} onClick={(e) => { if (!isPlainClick(e)) return; e.preventDefault(); onNavigate({ name: "cases" }); }} className={cx(linkClass, "text-xs")}>All cases</a>}
            >
              {stats.open.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-ink-2">Every case has an approved letter.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {stats.open.slice(0, 5).map((c) => (
                    <li key={c.id}>
                      <a {...caseLink(c.id)} aria-label={`Open ${c.claim_id}`} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-side">
                        <span className="w-14 shrink-0 font-mono text-xs font-medium">{c.claim_id}</span>
                        <span className="min-w-0 flex-1 truncate text-ink-2">{c.provider ?? "Unknown provider"}</span>
                        <Tag tone={statusTone(c.status)} dot>{statusLabel(c.status)}</Tag>
                        <span className="tnum w-20 shrink-0 text-right font-medium">{money(c.est_overcharge)}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel
              title="Recent activity"
              id="activity-heading"
              action={<a href={routeHref({ name: "log" })} onClick={(e) => { if (!isPlainClick(e)) return; e.preventDefault(); onNavigate({ name: "log" }); }} className={cx(linkClass, "text-xs")}>Audit log</a>}
            >
              {recent.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-ink-2">No activity yet.</p>
              ) : (
                <ol className="divide-y divide-line">
                  {recent.map((e) => (
                    <li key={e.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-medium">{humanizeAction(e.action)}</span>
                        <span className="text-ink-3"> by {e.actor}</span>
                      </span>
                      {e.case_id && (
                        <a {...caseLink(e.case_id)} className={cx(linkClass, "font-mono text-xs")}>{claimOf.get(e.case_id) ?? "Open case"}</a>
                      )}
                      <time dateTime={e.at} className="tnum w-32 shrink-0 text-right text-xs text-ink-3">{dateTime(e.at)}</time>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          </div>
        </>
      )}

      <section aria-labelledby="status-heading" className="space-y-2">
        <SectionLabel id="status-heading">System status</SectionLabel>
        <Card className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 text-sm">
          <StatusItem label="API" state={part(health, "status")} />
          <StatusItem label="Database" state={part(health, "db")} />
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-ink-2">Medicare reference data</span>
            {typeof health === "string" ? (
              <span className="font-medium">{health === "loading" ? "Checking" : "Unavailable"}</span>
            ) : (
              health.reference.map((r) => <Tag key={r} mono>{r}</Tag>)
            )}
          </span>
        </Card>
      </section>
    </div>
  );
}
