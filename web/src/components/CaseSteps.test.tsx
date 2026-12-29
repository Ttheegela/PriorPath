import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import CaseSteps from "./CaseSteps";

test("maps each status to the step the reviewer is on", () => {
  const current = (status: string) => {
    const { unmount } = render(<CaseSteps status={status} onBack={() => {}} />);
    const i = screen.getAllByRole("listitem").findIndex((li) => li.getAttribute("aria-current") === "step");
    unmount();
    return i;
  };
  expect(["uploaded", "needs_line_review", "needs_review", "letter_ready", "approved", "exported"].map(current)).toEqual([0, 0, 1, 3, 4, -1]);
});

test("marks the current step and says what to do next", () => {
  render(<CaseSteps status="letter_ready" onBack={() => {}} />);
  const steps = within(screen.getByRole("list", { name: "Case progress" })).getAllByRole("listitem");
  expect(steps).toHaveLength(5);
  expect(steps[3]).toHaveAttribute("aria-current", "step");
  expect(steps[3]).toHaveTextContent("Approve");
  expect(steps[2]).toHaveTextContent("Draft letter (done)");
  expect(screen.getByText(/Read the draft, edit it if needed, then approve it/)).toBeInTheDocument();
});

test("an exported case is finished and links back to the cases", async () => {
  const onBack = vi.fn();
  render(<CaseSteps status="exported" onBack={onBack} />);
  expect(screen.getByText(/This case is finished/)).toBeInTheDocument();
  expect(screen.getAllByRole("listitem").some((li) => li.hasAttribute("aria-current"))).toBe(false);
  await userEvent.click(screen.getByRole("link", { name: "Back to cases" }));
  expect(onBack).toHaveBeenCalled();
});
