import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import CaseQueue from "./CaseQueue";
import type { CaseSummary } from "../lib/api";

const summary = (over: Partial<CaseSummary>): CaseSummary => ({
  id: "c1", claim_id: "C0001", provider: "Clinic A", payer: "Medicare", payer_type: "medicare", source: "fhir",
  status: "needs_review", line_count: 4, page_count: null, error_count: 1, est_overcharge: "30.00", outlier_amount: "0.00",
  created_at: "2026-10-02T10:00:00Z", ...over,
});

const ok = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function stubFetch(routes: Record<string, () => Response>) {
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
    const key = Object.keys(routes).find((k) => url.startsWith(k));
    if (!key) throw new Error(`unexpected fetch ${url}`);
    return routes[key]();
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Waits for the list, then opens the upload panel (closed by default when there are cases). */
async function openUpload() {
  await screen.findByText("C0001");
  await userEvent.click(screen.getByRole("button", { name: "New audit" }));
}

const cases = [
  summary({ id: "a", claim_id: "C0001", est_overcharge: "30.00" }),
  summary({ id: "b", claim_id: "C0002", est_overcharge: "900.00", status: "exported" }),
];

test("lists cases and sorts by overcharge", async () => {
  stubFetch({ "/api/cases": () => ok(cases) });
  render(<CaseQueue onOpen={() => {}} />);
  await screen.findByText("C0001");
  await userEvent.selectOptions(screen.getByLabelText("Sort"), "overcharge");
  const rows = screen.getAllByRole("row").slice(1);
  expect(within(rows[0]).getByText("C0002")).toBeInTheDocument();
  expect(within(rows[0]).getByText("$900.00")).toBeInTheDocument();
});

test("filters by status", async () => {
  stubFetch({ "/api/cases": () => ok(cases) });
  render(<CaseQueue onOpen={() => {}} />);
  await screen.findByText("C0001");
  const tabs = within(screen.getByRole("group", { name: "Status" }));
  expect(tabs.getByRole("button", { name: "All 2" })).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(tabs.getByRole("button", { name: "Exported 1" }));
  expect(screen.queryByText("C0001")).not.toBeInTheDocument();
  expect(screen.getByText("C0002")).toBeInTheDocument();
});

test("opens a case", async () => {
  stubFetch({ "/api/cases": () => ok(cases) });
  const onOpen = vi.fn();
  render(<CaseQueue onOpen={onOpen} />);
  await userEvent.click(await screen.findByRole("link", { name: "C0001" }));
  expect(onOpen).toHaveBeenCalledWith("a");
});

test("upload shows created cases and per-path errors", async () => {
  const fetchMock = stubFetch({
    "/api/cases?payer_type": () => ok({ cases: [summary({ id: "n", claim_id: "NEW-1" })], errors: [{ path: "$.entry[1]", message: "unknown code" }] }, 201),
    "/api/cases": () => ok(cases),
  });
  render(<CaseQueue onOpen={() => {}} />);
  await openUpload();
  const file = new File(['{"resourceType": "Bundle"}'], "claims.json", { type: "application/json" });
  await userEvent.upload(screen.getByLabelText(/Claim file/), file);
  await userEvent.click(screen.getByRole("button", { name: "Upload" }));
  expect(await screen.findByText(/1 case added/)).toBeInTheDocument();
  expect(screen.getByText("$.entry[1]: unknown code")).toBeInTheDocument();
  expect(fetchMock.mock.calls.some(([u]) => String(u) === "/api/cases?payer_type=medicare")).toBe(true);
});

test("rejects files over 4 MB without calling the API", async () => {
  const fetchMock = stubFetch({ "/api/cases": () => ok(cases) });
  render(<CaseQueue onOpen={() => {}} />);
  await openUpload();
  const big = new File(["x".repeat(4_000_001)], "big.json", { type: "application/json" });
  await userEvent.upload(screen.getByLabelText(/Claim file/), big);
  await userEvent.click(screen.getByRole("button", { name: "Upload" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("larger than 4 MB");
  expect(fetchMock).toHaveBeenCalledTimes(1); // only the initial list
});

test("shows API errors from upload", async () => {
  stubFetch({
    "/api/cases?payer_type": () => ok({ cases: [], errors: [{ path: "$", message: "This file isn't valid JSON." }] }, 422),
    "/api/cases": () => ok(cases),
  });
  render(<CaseQueue onOpen={() => {}} />);
  await openUpload();
  await userEvent.upload(screen.getByLabelText(/Claim file/), new File(["nope"], "x.json"));
  await userEvent.click(screen.getByRole("button", { name: "Upload" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("$: This file isn't valid JSON.");
});

test("a failed list shows the error and no empty-state claim", async () => {
  stubFetch({ "/api/cases": () => ok({ detail: "boom" }, 503) });
  render(<CaseQueue onOpen={() => {}} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("boom");
  expect(screen.queryByText("No cases match.")).not.toBeInTheDocument();
  expect(screen.queryByText("Loading cases…")).not.toBeInTheDocument();
});

test("modifier-click on a case link leaves navigation to the browser", async () => {
  stubFetch({ "/api/cases": () => ok(cases) });
  const onOpen = vi.fn();
  render(<CaseQueue onOpen={onOpen} />);
  const link = await screen.findByRole("link", { name: "C0001" });
  fireEvent.click(link, { ctrlKey: true });
  expect(onOpen).not.toHaveBeenCalled();
});

test("offers a sample file and explains the accepted formats", async () => {
  stubFetch({ "/api/cases": () => ok(cases) });
  render(<CaseQueue onOpen={() => {}} />);
  await openUpload();
  expect(screen.getByRole("link", { name: "Download a sample claim (FHIR JSON)" })).toHaveAttribute("href", "/api/samples/claim.json");
  expect(screen.getByText(/runs the audit automatically/i)).toBeInTheDocument();
});

test("after upload the new case shows its audit result", async () => {
  stubFetch({
    "/api/cases?payer_type": () => ok({ cases: [summary({ id: "n", claim_id: "NEW-1", error_count: 2, est_overcharge: "60.00" })], errors: [] }, 201),
    "/api/cases": () => ok(cases),
  });
  render(<CaseQueue onOpen={() => {}} />);
  await openUpload();
  await userEvent.upload(screen.getByLabelText(/Claim file/), new File(["{}"], "c.json", { type: "application/json" }));
  await userEvent.click(screen.getByRole("button", { name: "Upload" }));
  expect(await screen.findByText(/NEW-1: 2 billing errors, est. overcharge \$60.00/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Open NEW-1" })).toBeInTheDocument();
});

const CONFIRM = "This is a synthetic or test bill (page images are sent to an AI model)";
const pdf = () => new File(["%PDF-1.4"], "bill.pdf", { type: "application/pdf" });

test("accepts FHIR JSON or PDF and links a sample bill", async () => {
  stubFetch({ "/api/cases": () => ok(cases) });
  render(<CaseQueue onOpen={() => {}} />);
  await openUpload();
  const input = screen.getByLabelText("Claim file (FHIR JSON or PDF bill, up to 4 MB)");
  expect(input).toHaveAttribute("accept", ".json,application/json,.pdf,application/pdf");
  expect(screen.getByRole("link", { name: "Download a sample bill (PDF)" })).toHaveAttribute("href", "/api/samples/bill.pdf");
  expect(screen.queryByLabelText(CONFIRM)).not.toBeInTheDocument();
});

test("a PDF upload is blocked until the synthetic-bill box is ticked, then sent as PDF", async () => {
  const fetchMock = stubFetch({
    "/api/cases?payer_type": () => ok({ cases: [summary({ id: "n", claim_id: "B1" })], errors: [] }, 201),
    "/api/cases": () => ok(cases),
  });
  render(<CaseQueue onOpen={() => {}} />);
  await openUpload();
  await userEvent.upload(screen.getByLabelText(/Claim file/), pdf());
  await userEvent.click(screen.getByRole("button", { name: "Upload" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/confirm/i);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText(CONFIRM)).toHaveAccessibleDescription(
    "We try to black out names, phone numbers, addresses and member IDs before the AI model sees text-based PDFs; scanned images can't be redacted.",
  );
  await userEvent.click(screen.getByLabelText(CONFIRM));
  await userEvent.click(screen.getByRole("button", { name: "Upload" }));
  expect(await screen.findByText(/B1:/)).toBeInTheDocument();
  const call = fetchMock.mock.calls.find(([u]) => String(u).startsWith("/api/cases?payer_type"))!;
  expect(call[0]).toBe("/api/cases?payer_type=medicare&confirm_synthetic=true");
  expect(call[1]?.headers).toEqual({ "Content-Type": "application/pdf" });
});

test.each([[429, "hourly AI limit reached; try again later"], [502, "the model failed; try again"]])(
  "shows a %i from a PDF upload verbatim",
  async (status, detail) => {
    stubFetch({ "/api/cases?payer_type": () => ok({ detail }, status), "/api/cases": () => ok(cases) });
    render(<CaseQueue onOpen={() => {}} />);
    await openUpload();
    await userEvent.upload(screen.getByLabelText(/Claim file/), pdf());
    await userEvent.click(screen.getByLabelText(CONFIRM));
    await userEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(detail);
  },
);

test("shows a Choose file button, 'No file chosen', and disables Upload until a file is picked", async () => {
  stubFetch({ "/api/cases": () => ok(cases) });
  render(<CaseQueue onOpen={() => {}} />);
  await openUpload();
  expect(screen.getByText("Choose file")).toHaveAttribute("for", screen.getByLabelText(/Claim file/).id);
  expect(screen.getByText("No file chosen")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Upload" })).toBeDisabled();
  await userEvent.upload(screen.getByLabelText(/Claim file/), new File(["{}"], "picked.json", { type: "application/json" }));
  expect(screen.getByText("picked.json")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Upload" })).toBeEnabled();
});

test("upload result reports a price outlier separately from billing errors", async () => {
  stubFetch({
    "/api/cases?payer_type": () => ok({ cases: [summary({ id: "o", claim_id: "C0023", error_count: 0, est_overcharge: "0.00", outlier_amount: "125.50" })], errors: [] }, 201),
    "/api/cases": () => ok(cases),
  });
  render(<CaseQueue onOpen={() => {}} />);
  await openUpload();
  await userEvent.upload(screen.getByLabelText(/Claim file/), new File(["{}"], "c.json", { type: "application/json" }));
  await userEvent.click(screen.getByRole("button", { name: "Upload" }));
  expect(await screen.findByText(/C0023: 0 billing errors, price outliers \$125.50 above benchmark/)).toBeInTheDocument();
});

test("search narrows the list by claim id or provider", async () => {
  stubFetch({ "/api/cases": () => ok([cases[0], summary({ id: "b", claim_id: "C0002", provider: "Harbor PT" })]) });
  render(<CaseQueue onOpen={() => {}} />);
  await screen.findByText("C0001");
  await userEvent.type(screen.getByLabelText("Search cases"), "harbor");
  expect(screen.queryByText("C0001")).not.toBeInTheDocument();
  expect(screen.getByText("C0002")).toBeInTheDocument();
  expect(screen.getByText("Showing 1 of 2 cases")).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("Search cases"), "zzz");
  expect(screen.getByText("No cases match.")).toBeInTheDocument();
});

test("an empty workspace opens the upload panel and says there are no cases", async () => {
  stubFetch({ "/api/cases": () => ok([]) });
  render(<CaseQueue onOpen={() => {}} />);
  expect(await screen.findByText("No cases yet")).toBeInTheDocument();
  expect(screen.getByLabelText(/Claim file/)).toBeInTheDocument();
});

test("a dropped file is picked up like a chosen one", async () => {
  stubFetch({ "/api/cases": () => ok(cases) });
  render(<CaseQueue onOpen={() => {}} />);
  await openUpload();
  const zone = screen.getByText("Drop one file here, or pick it from your computer.").parentElement!;
  fireEvent.drop(zone, { dataTransfer: { files: [new File(["{}"], "dropped.json", { type: "application/json" })] } });
  expect(screen.getByText("dropped.json")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Upload" })).toBeEnabled();
});
