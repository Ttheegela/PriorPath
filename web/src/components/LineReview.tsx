import { useState } from "react";
import { auditCase, messageOf, pageUrl, updateLines, type CaseDetail, type Line } from "../lib/api";
import { Button, Callout, Card, Tag, cx, tableHeadClass } from "./ui";

// keep in sync with REVIEW_THRESHOLD in app/llm/extract.py (cases below it go to line review)
const LOW_CONFIDENCE = 0.9;

interface Row {
  id: string;
  code: string;
  modifiers: string;
  units: string;
  charge: string;
  date_of_service: string;
  place_of_service: string | null;
  field_confidence: Record<string, number>;
}

const toRow = (l: Line): Row => ({
  id: l.id, code: l.code, modifiers: l.modifiers.join(", "), units: String(l.units), charge: l.charge,
  date_of_service: l.date_of_service, place_of_service: l.place_of_service, field_confidence: l.field_confidence,
});

// only fields the server rejects when empty/malformed; the rest are legitimately blank
const isInvalid = (r: Row, key: keyof Row) => {
  if (key === "units") return !/^[1-9]\d*$/.test(r.units.trim());
  if (key === "code" || key === "charge" || key === "date_of_service") return !r[key].trim();
  return false;
};

const FIELDS = [
  { key: "code", label: "Code" },
  { key: "modifiers", label: "Modifiers" },
  { key: "units", label: "Units" },
  { key: "charge", label: "Charge" },
  { key: "date_of_service", label: "Date" },
  { key: "place_of_service", label: "POS" },
] as const;

export default function LineReview({ caseDetail, onSaved, locked = false }: { caseDetail: CaseDetail; onSaved: () => Promise<void> | void; locked?: boolean }) {
  const [rows, setRows] = useState<Row[]>(() => caseDetail.lines.map(toRow));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const edit = (i: number, key: keyof Row, value: string) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [key]: value } : r)));

  const add = () =>
    setRows((rs) => {
      let n = 1;
      while (rs.some((r) => r.id === `NEW-${n}`)) n += 1;
      return [...rs, { id: `NEW-${n}`, code: "", modifiers: "", units: "1", charge: "", date_of_service: "", place_of_service: null, field_confidence: {} }];
    });

  async function save() {
    setError(null);
    if (rows.length === 0) {
      setError("Add at least one line");
      return;
    }
    setBusy(true);
    try {
      await updateLines(
        caseDetail.id,
        rows.map((r) => ({
          id: r.id,
          code: r.code.trim(),
          modifiers: r.modifiers.split(",").map((m) => m.trim()).filter(Boolean),
          units: Number(r.units),
          charge: r.charge.trim(),
          date_of_service: r.date_of_service,
          place_of_service: r.place_of_service?.trim() || null,
        })),
      );
      await auditCase(caseDetail.id);
      await onSaved();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const pages = Array.from({ length: caseDetail.page_count ?? 0 }, (_, i) => i + 1);
  return (
    <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
      <Card className="space-y-2 bg-side p-3">
        {pages.length === 0 && <p className="p-3 text-sm text-ink-3">No bill pages to show.</p>}
        {pages.map((n) => (
          <img key={n} src={pageUrl(caseDetail.id, n)} alt={`Bill page ${n}`} loading="lazy" className="max-w-full rounded-sm border border-line bg-canvas" />
        ))}
      </Card>
      <div className="space-y-3">
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className={tableHeadClass}>
              <tr>
                <th className="px-2 py-2 font-medium">Line</th>
                {FIELDS.map((f) => <th key={f.key} className="px-2 py-2 font-medium">{f.label}</th>)}
                <th className="px-2 py-2"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className="border-t border-line align-top first:border-t-0">
                  <td className="px-2 py-2 font-mono text-xs whitespace-nowrap text-ink-2">{r.id}</td>
                  {FIELDS.map((f) => {
                    const low = (r.field_confidence[f.key] ?? 1) < LOW_CONFIDENCE;
                    return (
                      <td key={f.key} className="px-1.5 py-1.5">
                        <input
                          aria-label={`${f.label} for ${r.id}`}
                          aria-invalid={isInvalid(r, f.key) || undefined}
                          data-low-confidence={low ? "true" : undefined}
                          value={r[f.key] ?? ""}
                          onChange={(e) => edit(i, f.key, e.target.value)}
                          className={cx(
                            "tnum w-full rounded-md border bg-canvas px-1.5 py-1 text-sm aria-invalid:border-red aria-invalid:bg-red-bg",
                            f.key === "date_of_service" ? "min-w-28" : "min-w-16",
                            low ? "border-orange bg-orange-bg/40" : "border-line-strong",
                          )}
                        />
                        {low && <span className="mt-1 block"><Tag tone="orange">check</Tag></span>}
                      </td>
                    );
                  })}
                  <td className="px-2 py-1.5">
                    <Button variant="ghost" size="sm" disabled={locked} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} aria-label={`Remove ${r.id}`}>
                      Remove
                    </Button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={FIELDS.length + 2} className="px-3 py-6 text-center text-sm text-ink-3">No lines yet. Add the lines you see on the bill.</td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>
        {error && <Callout kind="error">{error}</Callout>}
        <div className="flex gap-2">
          <Button onClick={add} disabled={locked}>Add line</Button>
          <Button variant="primary" onClick={save} disabled={busy || locked}>Save lines and run audit</Button>
        </div>
      </div>
    </div>
  );
}
