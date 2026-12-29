import { useEffect, useState } from "react";
import { auditLog, messageOf, type AuditEvent } from "../lib/api";
import { humanizeAction } from "../lib/format";
import { isPlainClick, routeHref } from "../lib/route";
import { Callout, EmptyState, linkClass, Loading, PageHeader, Tag } from "./ui";

const chips = (detail: Record<string, unknown>) =>
  Object.entries(detail)
    .filter(([, v]) => v !== null && v !== "")
    .map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)] as const);

const dayOf = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

function byDay(events: AuditEvent[]) {
  const groups: { day: string; events: AuditEvent[] }[] = [];
  for (const e of events) {
    const day = dayOf(e.at);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.events.push(e);
    else groups.push({ day, events: [e] });
  }
  return groups;
}

export default function AuditLog({ caseId, refreshKey, onOpenCase }: { caseId?: string; refreshKey?: string; onOpenCase?: (id: string) => void }) {
  const [events, setEvents] = useState<AuditEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    auditLog(caseId).then(
      (e) => {
        if (!live) return;
        setEvents(e);
        setError(null);
      },
      (e) => live && setError(messageOf(e)),
    );
    return () => {
      live = false;
    };
  }, [caseId, refreshKey]);

  const heading = !caseId && (
    <PageHeader title="Audit log" description="Every action in this workspace is recorded, with the Medicare data version each audit used." />
  );
  if (!events && !error) return <section className="space-y-6">{heading}<Loading label="Loading activity…" /></section>;
  if (events?.length === 0 && !error)
    return (
      <section className="space-y-6">
        {heading}
        {caseId ? <p className="text-sm text-ink-2">No activity yet.</p> : <EmptyState title="No activity yet.">Open a case and review a finding. It will show up here.</EmptyState>}
      </section>
    );

  return (
    <section className={caseId ? "space-y-4" : "space-y-6"}>
      {heading}
      {error && <Callout kind="error">{error}</Callout>}
      {byDay(events ?? []).map((g) => (
        <div key={g.day} className="space-y-1">
          <p className="text-xs font-semibold tracking-wide text-ink-3 uppercase">{g.day}</p>
          <ol className="ml-1.5 border-l border-line">
            {g.events.map((e) => {
              const detail = chips(e.detail);
              return (
                <li key={e.id} className="relative py-2.5 pl-5 text-sm">
                  <span aria-hidden="true" className="absolute top-4 -left-[4.5px] size-2 rounded-full border-2 border-canvas bg-line-strong ring-1 ring-line-strong" />
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-medium">{humanizeAction(e.action)}</span>
                    <Tag>{e.actor}</Tag>
                    <time dateTime={e.at} className="tnum text-xs text-ink-3">{timeOf(e.at)}</time>
                    {!caseId && e.case_id && onOpenCase && (
                      <a
                        href={routeHref({ name: "case", id: e.case_id })}
                        onClick={(ev) => {
                          if (!isPlainClick(ev)) return;
                          ev.preventDefault();
                          onOpenCase(e.case_id as string);
                        }}
                        className={`ml-auto text-xs ${linkClass}`}
                      >
                        Open case
                      </a>
                    )}
                  </div>
                  {detail.length > 0 && (
                    <dl className="mt-1.5 flex flex-wrap gap-1.5">
                      {detail.map(([k, v]) => (
                        <div key={k} className="flex max-w-full items-baseline gap-1.5 rounded border border-line bg-side px-1.5 py-0.5 text-xs">
                          <dt className="text-ink-3">{k.replace(/_/g, " ")}</dt>
                          <dd className="font-mono break-all text-ink">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {e.ref_versions.length > 0 && (
                    <p className="mt-1.5 text-xs text-ink-3">
                      Reference data <span className="font-mono text-ink-2">{e.ref_versions.join(", ")}</span>
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </section>
  );
}
