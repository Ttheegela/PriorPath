import { useCallback, useEffect, useState } from "react";
import { ApiError, auditCase, getCase, messageOf, streamExplanations, workspaceLikelyExpired, type CaseDetail as Detail, type Flag } from "../lib/api";
import { money, plural, SEVERITY_GROUPS, SEVERITY_TONE, statusLabel, statusTone } from "../lib/format";
import { isPlainClick, routeHref } from "../lib/route";
import AuditLog from "./AuditLog";
import CaseSteps from "./CaseSteps";
import { Icon } from "./icons";
import { Button, Callout, Card, Loading, StatTile, Tag, cx, tableHeadClass } from "./ui";
import ExpiredNotice from "./ExpiredNotice";
import FlagCard from "./FlagCard";
import LineReview from "./LineReview";
import LetterPanel from "./LetterPanel";

const EXPLAINABLE = new Set(["pending", "unavailable"]);
const SEVERITY_RANK = SEVERITY_GROUPS.map((g) => g.severity);
const PAYER_LABEL: Record<string, string> = { medicare: "Medicare", commercial: "Commercial", unknown: "Unknown payer type" };

export default function CaseDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setDetail(await getCase(id));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setNotFound(true);
        setExpired(workspaceLikelyExpired());
      } else setError(messageOf(e));
    }
  }, [id]);
  useEffect(() => {
    let cancelled = false;
    getCase(id).then(
      (d) => !cancelled && setDetail(d),
      (e) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) {
          setNotFound(true);
          setExpired(workspaceLikelyExpired());
        } else setError(messageOf(e));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (notFound)
    return (
      <div className="max-w-xl space-y-3">
        <p className="text-lg font-semibold">Case not found.</p>
        {expired && <ExpiredNotice />}
        <Button onClick={onBack}>Back to cases</Button>
      </div>
    );
  if (!detail) return error ? <Callout kind="error">{error}</Callout> : <Loading label="Loading case…" />;

  const locked = detail.letter?.status === "approved";
  const replaceFlag = (f: Flag) => setDetail((d) => d && { ...d, flags: d.flags.map((x) => (x.id === f.id ? f : x)) });
  const flagsByLine = new Map<string, string[]>();
  const worstByRule = new Map<string, Flag["severity"]>();
  for (const f of detail.flags) {
    for (const l of f.line_ids) flagsByLine.set(l, [...(flagsByLine.get(l) ?? []), f.rule_id]);
    const seen = worstByRule.get(f.rule_id);
    if (!seen || SEVERITY_RANK.indexOf(f.severity) < SEVERITY_RANK.indexOf(seen)) worstByRule.set(f.rule_id, f.severity);
  }
  const needsLineReview = detail.status === "needs_line_review";
  const lineReview = <LineReview key={JSON.stringify(detail.lines)} caseDetail={detail} onSaved={reload} locked={locked} />;
  const canExplain = detail.flags.some((f) => EXPLAINABLE.has(f.explanation_status));

  async function runAudit() {
    setBusy(true);
    setError(null);
    try {
      setDetail(await auditCase(id));
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function explain() {
    setBusy(true);
    setError(null);
    setProgress("Starting…");
    let failed = 0;
    let finished = false;
    try {
      await streamExplanations(id, ({ event, data }) => {
        const d = data as Record<string, unknown>;
        if (event === "start") setProgress(`Explaining 0/${d.pending}…`);
        if (event === "explanation") {
          setProgress(`Explaining ${d.index}/${d.total}…`);
          setDetail((cur) => cur && {
            ...cur,
            flags: cur.flags.map((f) =>
              f.id === d.flag_id ? { ...f, explanation: (d.explanation as string | null) ?? null, explanation_status: d.status as Flag["explanation_status"] } : f,
            ),
          });
        }
        if (event === "error") failed += 1;
        if (event === "done") {
          finished = true;
          const more = Number(d.remaining) > 0 ? ` ${d.remaining} left. Run again to finish.` : "";
          setProgress(`Done: ${d.ready} ready, ${d.unavailable} unavailable, ${failed} failed.${more}`);
        }
      });
      if (!finished) {
        setProgress(null);
        setError("The explanation stream stopped early. Try again.");
      }
    } catch (e) {
      setProgress(null);
      setError(messageOf(e));
    } finally {
      setBusy(false);
      await reload();
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-ink-2">
          <a
            href={routeHref({ name: "cases" })}
            onClick={(e) => {
              if (!isPlainClick(e)) return;
              e.preventDefault();
              onBack();
            }}
            className="-ml-1 flex items-center gap-1 rounded-md px-1 py-0.5 hover:bg-hover hover:text-ink"
          >
            <Icon name="back" className="size-3.5" />
            Cases
          </a>
          <span aria-hidden="true" className="text-ink-3">/</span>
          <span className="font-mono text-ink">{detail.claim_id}</span>
        </nav>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-bold tracking-tight">Claim <span className="font-mono">{detail.claim_id}</span></h2>
              <Tag tone={statusTone(detail.status)} dot>{statusLabel(detail.status)}</Tag>
            </div>
            <p className="mt-1 text-sm text-ink-2">
              {detail.provider ?? "Unknown provider"} · {detail.payer ?? "Unknown payer"} · {PAYER_LABEL[detail.payer_type] ?? detail.payer_type}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {progress && <span role="status" className="text-sm text-ink-2">{progress}</span>}
            {!needsLineReview && <Button disabled={busy || locked} onClick={runAudit}>Run audit</Button>}
            {canExplain && <Button variant="primary" disabled={busy} onClick={explain}>Generate explanations</Button>}
          </div>
        </div>
        <CaseSteps status={detail.status} onBack={onBack} />
      </div>
      {error && <Callout kind="error">{error}</Callout>}

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile label="Billing errors" value={detail.error_count} tone="red" hint="Found by fixed rules, not by AI" />
        <StatTile label="Est. overcharge (errors)" value={money(detail.est_overcharge)} tone="red" valueAttrs={{ "data-total": "errors" }} hint="Sum of the billing errors" />
        <StatTile label="Above benchmark (outliers)" value={money(detail.outlier_amount)} tone="orange" valueAttrs={{ "data-total": "outliers" }} hint="Charged above the Medicare rate" />
      </dl>

      {detail.source === "pdf" && (needsLineReview ? (
        <section aria-labelledby="line-review" className="space-y-3">
          <div>
            <h3 id="line-review" className="text-base font-semibold">Review extracted lines</h3>
            <p className="mt-1 text-sm text-ink-2">
              {detail.lines.length === 0
                ? "The lines on this bill could not be read. Add them from the bill pages, then save."
                : "Some values were hard to read. Check the marked fields against the bill, then save."}
            </p>
          </div>
          {lineReview}
        </section>
      ) : (
        <details className="group rounded-lg border border-line bg-canvas shadow-card">
          <summary className="cursor-pointer rounded-lg px-4 py-3 text-sm font-medium hover:bg-hover">Extracted lines and bill pages</summary>
          <div className="border-t border-line p-4">{lineReview}</div>
        </details>
      ))}

      <section aria-labelledby="claim-lines" className="space-y-3">
        <h3 id="claim-lines" className="flex items-baseline gap-2 text-base font-semibold">
          Claim lines <span className="text-sm font-normal text-ink-3">{detail.lines.length}</span>
        </h3>
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className={tableHeadClass}>
              <tr>
                <th className="px-3 py-2 font-medium">Line</th><th className="px-3 py-2 font-medium">Code</th><th className="px-3 py-2 font-medium">Modifiers</th>
                <th className="px-3 py-2 text-right font-medium">Units</th><th className="px-3 py-2 text-right font-medium">Charge</th><th className="px-3 py-2 font-medium">Date</th><th className="px-3 py-2 font-medium">Flags</th>
              </tr>
            </thead>
            <tbody>
              {detail.lines.map((l) => {
                const rules = [...new Set(flagsByLine.get(l.id) ?? [])];
                return (
                  <tr key={l.id} className={cx("border-t border-line first:border-t-0", rules.length > 0 && "bg-orange-bg/30")}>
                    <td className="px-3 py-2 font-mono text-xs text-ink-2">{l.id}</td>
                    <td className="px-3 py-2 font-mono">{l.code}</td>
                    <td className="px-3 py-2 font-mono">{l.modifiers.join(", ") || <span className="text-ink-3">—</span>}</td>
                    <td className="tnum px-3 py-2 text-right">{l.units}</td>
                    <td className="tnum px-3 py-2 text-right">{money(l.charge)}</td>
                    <td className="tnum px-3 py-2">{l.date_of_service}</td>
                    <td className="px-3 py-2">
                      <span className="flex flex-wrap gap-1">
                        {rules.map((r) => <Tag key={r} tone={SEVERITY_TONE[worstByRule.get(r) ?? "notice"]} mono>{r}</Tag>)}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {detail.lines.length === 0 && (
                <tr><td colSpan={7} className="px-3 py-6 text-center text-ink-3">No lines on this claim yet.</td></tr>
              )}
            </tbody>
          </table>
        </Card>
      </section>

      {detail.flags.length === 0 && <p className="text-sm text-ink-2">No flags. Run the audit to check this claim.</p>}
      {SEVERITY_GROUPS.map(({ severity, title }) => {
        const flags = detail.flags.filter((f) => f.severity === severity);
        if (flags.length === 0) return null;
        const headingId = `group-${severity}`;
        return (
          <section key={severity} aria-labelledby={headingId} className="space-y-3">
            <h3 className="flex items-baseline gap-2 text-base font-semibold">
              <span id={headingId}>{title}</span>
              <span className="text-sm font-normal text-ink-3" aria-label={plural(flags.length, "finding")}>{flags.length}</span>
            </h3>
            {flags.map((f) => <FlagCard key={f.id} flag={f} locked={locked} onChange={replaceFlag} />)}
          </section>
        );
      })}
      <LetterPanel key={`${detail.letter?.id}:${detail.letter?.body}`} caseDetail={detail} onChange={reload} />
      <section aria-labelledby="case-activity" className="space-y-3">
        <h3 id="case-activity" className="text-base font-semibold">Activity</h3>
        <AuditLog caseId={id} refreshKey={[detail.status, detail.letter?.id, detail.letter?.status, detail.letter?.body, ...detail.flags.map((f) => `${f.status}:${f.explanation_status}`)].join("|")} />
      </section>
    </div>
  );
}
