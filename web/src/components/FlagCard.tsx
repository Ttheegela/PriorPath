import { useState } from "react";
import { ApiError, messageOf, updateFlag, workspaceLikelyExpired, type Flag, type FlagStatus, type Severity } from "../lib/api";
import ExpiredNotice from "./ExpiredNotice";
import { money, SEVERITY_TONE } from "../lib/format";
import { Button, Callout, Tag, cx, inputClass } from "./ui";

const EXPLANATION_TEXT: Record<string, string> = {
  pending: "Explanation not generated yet.",
  unavailable: "Explanation unavailable right now. Try Generate explanations again.",
  none: "",
};

const EDGE: Record<Severity, string> = {
  error: "border-l-red",
  outlier: "border-l-orange",
  lead: "border-l-blue",
  notice: "border-l-gray",
};

export default function FlagCard({ flag, locked, onChange }: { flag: Flag; locked: boolean; onChange: (f: Flag) => void }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const reviewable = flag.severity !== "notice";
  const evidence = Object.entries(flag.evidence);
  const fallback = EXPLANATION_TEXT[flag.explanation_status] ?? "";

  async function save(status: FlagStatus, rejectReason?: string) {
    setBusy(true);
    setError(null);
    try {
      onChange(await updateFlag(flag.id, status, rejectReason));
      setRejecting(false);
      setReason("");
    } catch (e) {
      setError(messageOf(e));
      setExpired(e instanceof ApiError && e.status === 404 && workspaceLikelyExpired());
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      aria-label={`${flag.rule_id}: ${flag.message}`}
      className={cx("space-y-3 rounded-lg border border-l-[3px] border-line bg-canvas p-4 shadow-card", EDGE[flag.severity])}
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <span className="mt-0.5"><Tag tone={SEVERITY_TONE[flag.severity]} mono>{flag.rule_id}</Tag></span>
        <p className="min-w-0 flex-1 basis-64 font-medium">{flag.message}</p>
        {Number(flag.est_overcharge) > 0 && (
          <p className="ml-auto text-right text-sm text-ink-2">
            Est. {flag.severity === "outlier" ? "excess" : "overcharge"}: <span className="tnum font-semibold text-ink">{money(flag.est_overcharge)}</span>
          </p>
        )}
      </div>
      {flag.line_ids.length > 0 && <p className="text-xs text-ink-3">Lines: <span className="font-mono">{flag.line_ids.join(", ")}</span></p>}
      {flag.explanation ? (
        <div className="rounded-md bg-side px-3 py-2">
          <p className="text-xs font-medium text-ink-3">Explanation (written by AI from the evidence)</p>
          <p className="mt-1 text-sm">{flag.explanation}</p>
        </div>
      ) : (
        fallback && <p className="text-sm text-ink-3">{fallback}</p>
      )}
      {evidence.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-ink-2 hover:text-ink">Evidence</summary>
          <dl className="mt-2 grid grid-cols-[max-content_1fr] overflow-hidden rounded-md border border-line">
            {evidence.map(([k, v]) => (
              <div key={k} className="col-span-2 grid grid-cols-subgrid border-t border-line first:border-t-0">
                <dt className="bg-side px-2 py-1 font-mono text-ink-2">{k}</dt>
                <dd className="px-2 py-1 font-mono break-all">{typeof v === "string" ? v : JSON.stringify(v)}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      {reviewable && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {flag.status === "open" ? (
            <>
              <Button variant="primary" size="sm" disabled={locked || busy} onClick={() => save("accepted")}>Accept</Button>
              <Button size="sm" disabled={locked || busy} onClick={() => setRejecting(true)}>Reject</Button>
            </>
          ) : (
            <>
              {flag.status === "accepted" ? <Tag tone="green" dot>Accepted</Tag> : <Tag tone="gray" dot>{`Rejected: ${flag.reject_reason ?? ""}`}</Tag>}
              <Button variant="ghost" size="sm" disabled={locked || busy} onClick={() => save("open")}>Undo</Button>
            </>
          )}
        </div>
      )}
      {rejecting && (
        <div className="flex flex-wrap items-end gap-2 text-sm">
          <label className="flex grow flex-col gap-1 text-xs font-medium text-ink-2">
            Reason
            <input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} className={cx(inputClass, "font-normal text-ink")} />
          </label>
          <Button variant="primary" disabled={busy || !reason.trim()} onClick={() => save("rejected", reason.trim())}>Confirm reject</Button>
          <Button variant="ghost" onClick={() => { setRejecting(false); setReason(""); }}>Cancel</Button>
        </div>
      )}
      {error && <Callout kind="error">{error}</Callout>}
      {expired && <ExpiredNotice />}
    </article>
  );
}
