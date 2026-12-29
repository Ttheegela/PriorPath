import { useCallback, useEffect, useMemo, useState, type DragEvent } from "react";
import { isPdf, listCases, messageOf, resetDemo, uploadCases, type CaseSummary, type PayerType, type UploadResult } from "../lib/api";
import { money, plural, STATUS_LABEL, statusLabel, statusTone } from "../lib/format";
import { isPlainClick, routeHref } from "../lib/route";
import { Icon } from "./icons";
import { Button, Callout, Card, cx, EmptyState, inputClass, linkClass, Loading, PageHeader, tableHeadClass, Tag } from "./ui";

const MAX_UPLOAD = 4_000_000;

export default function CaseQueue({ onOpen, startUpload = false }: { onOpen: (id: string) => void; startUpload?: boolean }) {
  const [cases, setCases] = useState<CaseSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"newest" | "overcharge">("newest");
  const [file, setFile] = useState<File | null>(null);
  const [payerType, setPayerType] = useState<PayerType>("medicare");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploaded, setUploaded] = useState<UploadResult | null>(null);
  const [panel, setPanel] = useState<boolean | null>(startUpload ? true : null); // null: follow the default (open only when there are no cases)
  const [dragging, setDragging] = useState(false);

  const load = useCallback(() => {
    listCases().then(setCases, (e) => setError(messageOf(e)));
  }, []);
  useEffect(load, [load]);

  const total = cases?.length ?? 0;
  const panelOpen = panel ?? (cases !== null && total === 0);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of cases ?? []) m[c.status] = (m[c.status] ?? 0) + 1;
    return m;
  }, [cases]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = (cases ?? []).filter(
      (c) =>
        (status === "all" || c.status === status) &&
        (!q || c.claim_id.toLowerCase().includes(q) || (c.provider ?? "").toLowerCase().includes(q)),
    );
    return sort === "overcharge"
      ? [...rows].sort((a, b) => Number(b.est_overcharge) - Number(a.est_overcharge))
      : rows;
  }, [cases, status, query, sort]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const upload = () =>
    run(async () => {
      setUploaded(null);
      if (!file) throw new Error("Choose a FHIR JSON or PDF file first.");
      if (file.size > MAX_UPLOAD) throw new Error("That file is larger than 4 MB; split the bundle and try again.");
      if (isPdf(file) && !confirmed) throw new Error("Confirm that this is a synthetic or test bill before uploading a PDF.");
      setUploaded(await uploadCases(file, payerType, { confirmSynthetic: confirmed }));
      load();
    });

  const reset = () =>
    run(async () => {
      await resetDemo();
      setUploaded(null);
      load();
    });

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) setFile(dropped);
  };

  const openLink = (c: CaseSummary) => ({
    href: routeHref({ name: "case", id: c.id }),
    onClick: (e: React.MouseEvent) => {
      if (!isPlainClick(e)) return;
      e.preventDefault();
      onOpen(c.id);
    },
  });

  const tabs = [
    { value: "all", label: "All", count: total },
    ...Object.entries(STATUS_LABEL)
      .filter(([value]) => (counts[value] ?? 0) > 0 || value === status)
      .map(([value, label]) => ({ value, label, count: counts[value] ?? 0 })),
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        title="Cases"
        description="Every bill you upload becomes a case. Fixed Medicare rules flag the problems; you decide what goes in the letter."
        actions={
          <>
            <Button variant="ghost" onClick={reset} disabled={busy}>Reset demo data</Button>
            <Button variant="primary" aria-expanded={panelOpen} onClick={() => setPanel(!panelOpen)}>
              <Icon name="upload" />
              New audit
            </Button>
          </>
        }
      />

      {panelOpen && (
        <Card className="space-y-4 p-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cx(
              "flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-7 text-center text-sm transition-colors",
              dragging ? "border-accent bg-accent-soft" : "border-line-strong bg-side",
            )}
          >
            <Icon name="file" className="size-6 text-ink-3" />
            <label htmlFor="claim-file" className="font-medium">Claim file (FHIR JSON or PDF bill, up to 4 MB)</label>
            <p className="text-ink-2">Drop one file here, or pick it from your computer.</p>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
              <input id="claim-file" type="file" className="peer sr-only" accept=".json,application/json,.pdf,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              <label
                htmlFor="claim-file"
                className="cursor-pointer rounded-md border border-line-strong bg-canvas px-3 py-1.5 text-sm font-medium shadow-card hover:bg-hover peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
              >
                Choose file
              </label>
              <span className={file ? "font-mono text-xs text-ink" : "text-ink-3"}>{file ? file.name : "No file chosen"}</span>
            </div>
          </div>

          {file && isPdf(file) && (
            <Callout kind="warning" role="none">
              <label className="flex items-start gap-2 font-medium">
                <input type="checkbox" className="mt-0.5" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} aria-describedby="pdf-redaction-help" />
                This is a synthetic or test bill (page images are sent to an AI model)
              </label>
              <p id="pdf-redaction-help" className="mt-1 pl-5.5">
                We try to black out names, phone numbers, addresses and member IDs before the AI model sees text-based PDFs; scanned images can't be redacted.
              </p>
            </Callout>
          )}

          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-ink-2">
              Payer type
              <select value={payerType} onChange={(e) => setPayerType(e.target.value as PayerType)} className={inputClass}>
                <option value="medicare">Medicare</option>
                <option value="commercial">Commercial</option>
                <option value="unknown">Unknown</option>
              </select>
            </label>
            <Button variant="primary" onClick={upload} disabled={busy || !file}>Upload</Button>
          </div>

          <p className="border-t border-line pt-3 text-sm text-ink-2">
            Upload a FHIR ExplanationOfBenefit bundle or a PDF bill. PriorPath runs the audit automatically and the case appears below. No file to hand?{" "}
            <a href="/api/samples/claim.json" download className={linkClass}>Download a sample claim (FHIR JSON)</a>{" or "}
            <a href="/api/samples/bill.pdf" download className={linkClass}>Download a sample bill (PDF)</a>
          </p>
        </Card>
      )}

      {error && <Callout kind="error">{error}</Callout>}
      {uploaded && (
        <Callout kind="success" role="status">
          <p className="font-medium">{uploaded.cases.length} case{uploaded.cases.length === 1 ? "" : "s"} added.</p>
          <ul className="mt-1 list-disc pl-5">
            {uploaded.cases.map((c) => (
              <li key={c.id}>
                {`${c.claim_id}: ${c.error_count} billing error${c.error_count === 1 ? "" : "s"}${
                  Number(c.est_overcharge) > 0 || Number(c.outlier_amount) <= 0 ? `, est. overcharge ${money(c.est_overcharge)}` : ""
                }${Number(c.outlier_amount) > 0 ? `, price outliers ${money(c.outlier_amount)} above benchmark` : ""}`}{" "}
                <a {...openLink(c)} aria-label={`Open ${c.claim_id}`} className="font-medium underline underline-offset-2">Open</a>
              </li>
            ))}
          </ul>
          {uploaded.errors.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {uploaded.errors.map((e) => (
                <li key={`${e.path}:${e.message}`}>{`${e.path}: ${e.message}`}</li>
              ))}
            </ul>
          )}
        </Callout>
      )}

      {cases === null ? (
        error ? null : <Loading label="Loading cases…" />
      ) : total === 0 ? (
        <EmptyState title="No cases yet">Upload a claim file above, or reset the demo data to get the sample cases back.</EmptyState>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div role="group" aria-label="Status" className="flex flex-wrap gap-1">
              {tabs.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={status === t.value}
                  onClick={() => setStatus(t.value)}
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm transition-colors",
                    status === t.value ? "bg-hover font-medium text-ink" : "text-ink-2 hover:bg-hover hover:text-ink",
                  )}
                >
                  {t.label}{" "}
                  <span className="tnum text-xs text-ink-3">{t.count}</span>
                </button>
              ))}
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <input type="search" aria-label="Search cases" placeholder="Search claim or provider" value={query} onChange={(e) => setQuery(e.target.value)} className={cx(inputClass, "w-56")} />
              <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as "newest" | "overcharge")} className={inputClass}>
                <option value="newest">Newest first</option>
                <option value="overcharge">Highest est. overcharge</option>
              </select>
            </div>
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className={tableHeadClass}>
                  <tr>
                    <th className="px-4 py-2 font-medium">Claim</th>
                    <th className="px-4 py-2 font-medium">Provider</th>
                    <th className="px-4 py-2 font-medium">Source</th>
                    <th className="px-4 py-2 text-right font-medium">Lines</th>
                    <th className="px-4 py-2 text-right font-medium">Billing errors</th>
                    <th className="px-4 py-2 text-right font-medium">Est. overcharge</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.id} className="border-t border-line transition-colors first:border-t-0 hover:bg-side">
                      <td className="px-4 py-2.5">
                        <a {...openLink(c)} className="font-mono font-medium text-accent hover:underline">{c.claim_id}</a>
                      </td>
                      <td className="px-4 py-2.5">{c.provider ?? <span className="text-ink-3">Unknown</span>}</td>
                      <td className="px-4 py-2.5 text-xs text-ink-2">{c.source === "pdf" ? "PDF bill" : "FHIR"}</td>
                      <td className="tnum px-4 py-2.5 text-right text-ink-2">{c.line_count}</td>
                      <td className="tnum px-4 py-2.5 text-right">
                        {c.error_count > 0 ? <Tag tone="red">{c.error_count}</Tag> : <span className="text-ink-3">0</span>}
                      </td>
                      <td className={cx("tnum px-4 py-2.5 text-right", Number(c.est_overcharge) > 0 ? "font-medium" : "text-ink-3")}>{money(c.est_overcharge)}</td>
                      <td className="px-4 py-2.5"><Tag dot tone={statusTone(c.status)}>{statusLabel(c.status)}</Tag></td>
                    </tr>
                  ))}
                  {shown.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-ink-3">No cases match.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="border-t border-line bg-side px-4 py-2 text-xs text-ink-3">Showing {shown.length} of {plural(total, "case")}</p>
          </Card>
        </div>
      )}
    </section>
  );
}
