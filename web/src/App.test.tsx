import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

const respond = (url: string) =>
  new Response(JSON.stringify(url.startsWith("/api/cases") || url.includes("/api/audit-log") ? [] : url.startsWith("/api/health") ? { status: "ok", db: "ok", reference: [] } : { id: "w", created_at: "2026-12-29T00:00:00Z" }), { status: 200 });

beforeEach(() => {
  vi.resetModules();
  window.localStorage.setItem("pp_onboarded", "1");
  window.history.pushState(null, "", "/");
});

test("waits for the workspace, then shows the overview with the privacy note", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => respond(url)));
  const { default: App } = await import("./App");
  render(<App />);
  expect(screen.getByRole("heading", { name: "PriorPath" })).toBeInTheDocument();
  expect(screen.getByText(/PDF page images, and the text of findings you ask to have explained, are sent to an AI model/)).toBeInTheDocument();
  expect(await screen.findByRole("heading", { name: "Overview" })).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a first-time visitor gets the welcome, and Escape skips it for good", async () => {
  window.localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async (url: string) => respond(url)));
  const { default: App } = await import("./App");
  render(<App />);
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(window.localStorage.getItem("pp_onboarded")).toBe("1");
});

test("the sidebar marks the current page", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => respond(url)));
  window.history.pushState(null, "", "/?view=cases");
  const { default: App } = await import("./App");
  render(<App />);
  expect(await screen.findByRole("link", { name: "Cases" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
});

test("shows a readable error when the workspace can't be created", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ detail: "the demo is full right now" }), { status: 503 })));
  const { default: App } = await import("./App");
  render(<App />);
  expect(await screen.findByRole("alert")).toHaveTextContent("the demo is full right now");
});

test("the title links to the case queue", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => respond(url)));
  window.history.pushState(null, "", "/?view=log");
  const { default: App } = await import("./App");
  render(<App />);
  await userEvent.click(screen.getByRole("link", { name: "PriorPath" }));
  expect(window.location.search).toBe("");
});
