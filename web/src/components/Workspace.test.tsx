import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import type { CaseSummary } from "../lib/api";
import { resetWorkspaceForTests } from "../lib/api";
import Workspace from "./Workspace";

const make = (over: Partial<CaseSummary>): CaseSummary => ({
  id: "1", claim_id: "C0001", provider: "Lakeview Orthopedics", payer: "Medicare", payer_type: "medicare", source: "fhir", status: "needs_review",
  line_count: 3, page_count: null, error_count: 1, est_overcharge: "100.00", outlier_amount: "0.00", created_at: "2026-12-29T10:00:00Z", ...over,
});
const CASES = [
  make({}),
  make({ id: "2", claim_id: "C0002", status: "approved", error_count: 2, est_overcharge: "49.90" }),
  make({ id: "3", claim_id: "C0003", status: "exported", error_count: 0, est_overcharge: "0.00" }),
];

type Reply = { status?: number; body?: unknown };
function stubApi(routes: Record<string, Reply> = {}) {
  const mock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${url}`;
    const r = routes[key] ?? (url === "/api/cases" ? { body: CASES } : { body: [] });
    const status = r.status ?? 200;
    return new Response(status === 204 ? null : JSON.stringify(r.body ?? {}), { status });
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}
const called = (mock: ReturnType<typeof stubApi>, method: string, url: string) =>
  mock.mock.calls.some(([u, init]) => u === url && (init?.method ?? "GET") === method);

beforeEach(() => resetWorkspaceForTests());

test("shows the workspace counts and the closed cases", async () => {
  stubApi();
  render(<Workspace onEnded={() => {}} onReplayTour={() => {}} />);
  expect(screen.getByRole("heading", { name: "Workspace" })).toBeInTheDocument();
  expect((await screen.findByText("Cases closed")).nextElementSibling).toHaveTextContent("2");
  expect(screen.getByText("Cases").nextElementSibling).toHaveTextContent("3");
  expect(screen.getByText("Billing errors").nextElementSibling).toHaveTextContent("3");
  expect(screen.getByText("Est. overcharge").nextElementSibling).toHaveTextContent("$149.90");
  expect(screen.getByRole("link", { name: "C0002" })).toHaveAttribute("href", "/?case=2");
  expect(screen.getByRole("link", { name: "C0003" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "C0001" })).not.toBeInTheDocument();
});

test("says what stays and what is sent to an AI model", async () => {
  stubApi();
  render(<Workspace onEnded={() => {}} onReplayTour={() => {}} />);
  const region = screen.getByRole("region", { name: "What leaves this app" });
  expect(within(region).getByText(/PDF page images/)).toBeInTheDocument();
  expect(within(region).getByText(/text of a finding, when you ask to have it explained/)).toBeInTheDocument();
  await screen.findByText("Cases closed");
});

test("ending the session deletes the workspace and reports the recap", async () => {
  const api = stubApi({ "DELETE /api/workspace": { status: 204 } });
  const onEnded = vi.fn();
  render(<Workspace onEnded={onEnded} onReplayTour={() => {}} />);
  await screen.findByText("Cases closed");
  await userEvent.click(screen.getByRole("button", { name: "End session and delete my data" }));
  const dialog = screen.getByRole("dialog", { name: "End session and delete everything?" });
  expect(within(dialog).getByText(/3 cases/)).toBeInTheDocument();
  expect(within(dialog).getByText(/cannot be undone/)).toBeInTheDocument();
  expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
  expect(called(api, "DELETE", "/api/workspace")).toBe(false);
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete everything" }));
  await waitFor(() => expect(onEnded).toHaveBeenCalledOnce());
  expect(called(api, "DELETE", "/api/workspace")).toBe(true);
  const summary = onEnded.mock.calls[0][0];
  expect(summary).toMatchObject({ cases: 3, closed: 2, errors: 3 });
  expect(summary.overcharge).toBeCloseTo(149.9);
});

test("cancel closes the dialog and deletes nothing", async () => {
  const api = stubApi();
  const onEnded = vi.fn();
  render(<Workspace onEnded={onEnded} onReplayTour={() => {}} />);
  await screen.findByText("Cases closed");
  await userEvent.click(screen.getByRole("button", { name: "End session and delete my data" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(called(api, "DELETE", "/api/workspace")).toBe(false);
  expect(onEnded).not.toHaveBeenCalled();
});

test("a failed delete keeps the dialog open and shows why", async () => {
  stubApi({ "DELETE /api/workspace": { status: 503, body: { detail: "database is unavailable" } } });
  const onEnded = vi.fn();
  render(<Workspace onEnded={onEnded} onReplayTour={() => {}} />);
  await screen.findByText("Cases closed");
  await userEvent.click(screen.getByRole("button", { name: "End session and delete my data" }));
  await userEvent.click(screen.getByRole("button", { name: "Delete everything" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("database is unavailable");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete everything" })).toBeEnabled();
  expect(onEnded).not.toHaveBeenCalled();
});

test("reset asks first, then resets and reloads the counts", async () => {
  const api = stubApi({ "POST /api/demo/reset": { body: { cases: 12 } } });
  render(<Workspace onEnded={() => {}} onReplayTour={() => {}} />);
  await screen.findByText("Cases closed");
  await userEvent.click(screen.getByRole("button", { name: "Reset demo data" }));
  expect(called(api, "POST", "/api/demo/reset")).toBe(false);
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reset" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Demo data was reset");
  expect(called(api, "POST", "/api/demo/reset")).toBe(true);
  expect(api.mock.calls.filter(([u, init]) => u === "/api/cases" && !init?.method)).toHaveLength(2);
});

test("downloads the activity log as a CSV file", async () => {
  const events = [{ id: 1, case_id: "c1", actor: "system", action: "case_uploaded", detail: { claim_id: "C0001" }, ref_versions: [], at: "2026-12-29T10:00:00Z" }];
  stubApi({ "GET /api/audit-log": { body: events } });
  const blobs: Blob[] = [];
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: (b: Blob) => (blobs.push(b), "blob:x"), revokeObjectURL: () => {} }));
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(<Workspace onEnded={() => {}} onReplayTour={() => {}} />);
  await screen.findByText("Cases closed");
  await userEvent.click(screen.getByRole("button", { name: "Download activity log (CSV)" }));
  expect(await screen.findByRole("status")).toHaveTextContent(/Downloaded priorpath-activity-.*\.csv/);
  expect(click).toHaveBeenCalledOnce();
  expect(await blobs[0].text()).toContain("case_uploaded,system,c1");
});

test("replays the welcome on request", async () => {
  stubApi();
  const onReplayTour = vi.fn();
  render(<Workspace onEnded={() => {}} onReplayTour={onReplayTour} />);
  await userEvent.click(screen.getByRole("button", { name: "Replay the welcome" }));
  expect(onReplayTour).toHaveBeenCalledOnce();
  await screen.findByText("Cases closed");
});
