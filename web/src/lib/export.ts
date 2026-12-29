import type { AuditEvent, CaseSummary } from "./api";

/** One CSV cell: quoted when it holds a comma, quote or line break. A leading = + - @ gets a quote mark so a spreadsheet won't run it as a formula. */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const toCsv = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";

export const eventsToCsv = (events: AuditEvent[]) =>
  toCsv([
    ["at", "action", "actor", "case_id", "detail", "reference"],
    ...events.map((e) => [e.at, e.action, e.actor, e.case_id ?? "", Object.keys(e.detail).length > 0 ? JSON.stringify(e.detail) : "", e.ref_versions.join(" ")]),
  ]);

export const casesToCsv = (cases: CaseSummary[]) =>
  toCsv([
    ["claim_id", "provider", "payer", "payer_type", "source", "status", "lines", "billing_errors", "est_overcharge", "above_benchmark", "created_at"],
    ...cases.map((c) => [c.claim_id, c.provider ?? "", c.payer ?? "", c.payer_type, c.source, c.status, c.line_count, c.error_count, c.est_overcharge, c.outlier_amount, c.created_at]),
  ]);

/** Saves a blob as a file from the browser. Same approach as the letter download. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const downloadCsv = (csv: string, filename: string) => downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), filename);
