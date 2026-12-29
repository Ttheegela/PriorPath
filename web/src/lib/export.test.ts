import { expect, test } from "vitest";
import type { AuditEvent, CaseSummary } from "./api";
import { casesToCsv, csvCell, eventsToCsv } from "./export";

test("quotes commas, quotes and line breaks, and leaves plain cells alone", () => {
  expect(csvCell("plain")).toBe("plain");
  expect(csvCell("a,b")).toBe('"a,b"');
  expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  expect(csvCell("one\ntwo")).toBe('"one\ntwo"');
  expect(csvCell(null)).toBe("");
  expect(csvCell(3)).toBe("3");
});

test("a cell that starts like a formula is made inert", () => {
  expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
  expect(csvCell("-1,2")).toBe('"\'-1,2"');
});

test("events become one header row and one row each", () => {
  const events: AuditEvent[] = [
    { id: 1, case_id: "c1", actor: "reviewer", action: "flag_rejected", detail: { reason: 'not "ours", sorry' }, ref_versions: ["NCCI-2026Q4", "MUE-2026Q4"], at: "2026-12-29T10:00:00Z" },
    { id: 2, case_id: null, actor: "system", action: "demo_reset", detail: {}, ref_versions: [], at: "2026-12-29T11:00:00Z" },
  ];
  expect(eventsToCsv(events)).toBe(
    "at,action,actor,case_id,detail,reference\r\n" +
      '2026-12-29T10:00:00Z,flag_rejected,reviewer,c1,"{""reason"":""not \\""ours\\"", sorry""}",NCCI-2026Q4 MUE-2026Q4\r\n' +
      "2026-12-29T11:00:00Z,demo_reset,system,,,\r\n",
  );
});

test("cases become a summary table", () => {
  const c: CaseSummary = {
    id: "1", claim_id: "C0001", provider: "Lakeview, Inc.", payer: null, payer_type: "medicare", source: "fhir", status: "approved",
    line_count: 2, page_count: null, error_count: 1, est_overcharge: "100.00", outlier_amount: "0.00", created_at: "2026-12-29T10:00:00Z",
  };
  const rows = casesToCsv([c]).trim().split("\r\n");
  expect(rows).toHaveLength(2);
  expect(rows[1]).toBe('C0001,"Lakeview, Inc.",,medicare,fhir,approved,2,1,100.00,0.00,2026-12-29T10:00:00Z');
});
