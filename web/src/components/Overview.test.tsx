import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import Overview from "./Overview";
import type { AuditEvent, CaseSummary } from "../lib/api";

const kase = (over: Partial<CaseSummary>): CaseSummary => ({
  id: "c1", claim_id: "C0001", provider: "Lakeview Orthopedics", payer: "Medicare", payer_type: "medicare", source: "fhir",
  status: "needs_review", line_count: 3, page_count: null, error_count: 1, est_overcharge: "100.00", outlier_amount: "0.00",
  created_at: "2026-12-01T10:00:00Z", ...over,
});
const ev = (over: Partial<AuditEvent>): AuditEvent => ({
  id: 1, case_id: "c1", actor: "reviewer", action: "audit_run", detail: {}, ref_versions: [], at: "2026-12-02T10:00:00Z", ...over,
});
const CASES = [
  kase({}),
  kase({ id: "c2", claim_id: "C0002", status: "needs_review", error_count: 2, est_overcharge: "250.50" }),
  kase({ id: "c3", claim_id: "C0003", status: "approved", error_count: 0, est_overcharge: "0.00" }),
  kase({ id: "c4", claim_id: "C0004", status: "letter_ready", error_count: 1, est_overcharge: "49.50" }),
];
const HEALTH = { status: "ok", db: "ok", reference: ["NCCI-2026Q4", "PFS-2026D"] };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function stub({ cases = CASES, events = [] as AuditEvent[], health = true } = {}) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url === "/api/cases") return json(cases);
    if (url === "/api/audit-log") return json(events);
    return health ? json(HEALTH) : json({ detail: "down" }, 503);
  }));
}
const show = () => {
  const onOpenCase = vi.fn();
  const onNavigate = vi.fn();
  render(<Overview onOpenCase={onOpenCase} onNavigate={onNavigate} />);
  return { onOpenCase, onNavigate };
};
const tile = (label: string) => screen.getByText(label).closest("div") as HTMLElement;

beforeEach(() => window.localStorage.clear());

test("computes the headline numbers from the cases", async () => {
  stub();
  show();
  await screen.findByText("Cases awaiting review");
  expect(within(tile("Cases awaiting review")).getByText("3")).toBeInTheDocument();
  expect(within(tile("Cases awaiting review")).getByText("of 4 in workspace")).toBeInTheDocument();
  expect(within(tile("Billing errors found")).getByText("4")).toBeInTheDocument();
  expect(within(tile("Est. overcharge identified")).getByText("$400.00")).toBeInTheDocument();
  expect(within(tile("Letters approved")).getByText("1")).toBeInTheDocument();
  expect(within(tile("Letters approved")).getByText("25% of cases")).toBeInTheDocument();
});

test("the pipeline states every status count in words", async () => {
  stub();
  show();
  expect(await screen.findByRole("img", { name: "Case pipeline: Uploaded 0, Needs line review 0, Needs review 2, Letter drafted 1, Letter approved 1, Exported 0" })).toBeInTheDocument();
});

test("needs attention lists open cases by overcharge and opens them", async () => {
  stub();
  const { onOpenCase } = show();
  const section = await screen.findByRole("region", { name: "Needs attention" });
  const links = within(section).getAllByRole("link", { name: /^Open C/ });
  expect(links.map((l) => l.getAttribute("aria-label"))).toEqual(["Open C0002", "Open C0001", "Open C0004"]);
  await userEvent.click(links[0]);
  expect(onOpenCase).toHaveBeenCalledWith("c2");
});

test("recent activity links events to their case by claim id", async () => {
  stub({ events: [ev({ id: 7, case_id: "c2", action: "letter_drafted" })] });
  const { onOpenCase } = show();
  const section = await screen.findByRole("region", { name: "Recent activity" });
  expect(await within(section).findByText("Letter drafted")).toBeInTheDocument();
  await userEvent.click(within(section).getByRole("link", { name: "C0002" }));
  expect(onOpenCase).toHaveBeenCalledWith("c2");
});

test("the checklist follows real progress and sends you to the next step", async () => {
  stub({ events: [ev({ action: "flag_reviewed", detail: { to: "accepted" } })] });
  const { onNavigate } = show();
  const list = await screen.findByRole("region", { name: "Getting started" });
  expect(within(list).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "4");
  await userEvent.click(within(list).getByRole("button", { name: "Export the letter" }));
  expect(onNavigate).toHaveBeenCalledWith({ name: "case", id: "c4" });
});

test("dismissing the checklist persists", async () => {
  stub();
  const { unmount } = render(<Overview onOpenCase={vi.fn()} onNavigate={vi.fn()} />);
  await userEvent.click(await screen.findByRole("button", { name: "Dismiss" }));
  expect(screen.queryByRole("region", { name: "Getting started" })).not.toBeInTheDocument();
  unmount();
  show();
  await screen.findByText("Cases awaiting review");
  expect(screen.queryByRole("region", { name: "Getting started" })).not.toBeInTheDocument();
});

test("a failed health check does not break the page", async () => {
  stub({ health: false });
  show();
  expect(await screen.findByText("Cases awaiting review")).toBeInTheDocument();
  expect(await screen.findAllByText("Unavailable")).toHaveLength(3);
});

test("shows the loaded reference releases", async () => {
  stub();
  show();
  expect(await screen.findByText("NCCI-2026Q4")).toBeInTheDocument();
  expect(screen.getAllByText("Operational")).toHaveLength(2);
});

test("an empty workspace points to upload", async () => {
  stub({ cases: [] });
  const { onNavigate } = show();
  await userEvent.click(await screen.findByRole("button", { name: "Upload a bill" }));
  expect(onNavigate).toHaveBeenCalledWith({ name: "cases", upload: true });
});

test("a failed case load shows the error", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => json({ detail: "the demo is full right now" }, 503)));
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("the demo is full right now");
});
