import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import Goodbye from "./Goodbye";

const summary = { cases: 12, closed: 3, errors: 14, overcharge: 1083.69 };

test("shows the recap, focuses the heading and calls no API", () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  render(<Goodbye summary={summary} onRestart={() => {}} />);
  const heading = screen.getByRole("heading", { name: "Your workspace is deleted" });
  expect(heading).toHaveFocus();
  expect(screen.getByText("Cases audited").nextElementSibling).toHaveTextContent("12");
  expect(screen.getByText("Cases closed").nextElementSibling).toHaveTextContent("3");
  expect(screen.getByText("Billing errors found").nextElementSibling).toHaveTextContent("14");
  expect(screen.getByText("Est. overcharge identified").nextElementSibling).toHaveTextContent("$1,083.69");
  expect(screen.getByRole("link", { name: /GitHub/ })).toHaveAttribute("href", "https://github.com/Ttheegela/PriorPath");
  expect(fetchMock).not.toHaveBeenCalled();
});

test("starts a new workspace on request", async () => {
  const onRestart = vi.fn();
  render(<Goodbye summary={summary} onRestart={onRestart} />);
  await userEvent.click(screen.getByRole("button", { name: "Start a new workspace" }));
  expect(onRestart).toHaveBeenCalledOnce();
});

test("disables the button while starting and shows a failure", () => {
  render(<Goodbye summary={summary} onRestart={() => {}} busy error="the demo is full right now" />);
  expect(screen.getByRole("button", { name: "Starting…" })).toBeDisabled();
  expect(screen.getByRole("alert")).toHaveTextContent("the demo is full right now");
});
