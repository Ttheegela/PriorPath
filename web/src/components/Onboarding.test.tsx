import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import Onboarding from "./Onboarding";

const show = () => {
  const onDone = vi.fn();
  render(<Onboarding onDone={onDone} />);
  return onDone;
};

test("steps forward and back through the three screens", async () => {
  show();
  expect(screen.getByRole("dialog", { name: "Welcome to PriorPath" })).toBeInTheDocument();
  expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByRole("dialog", { name: "Your data in this demo" })).toBeInTheDocument();
  expect(screen.getByText(/Never upload a real patient's bill/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByText("Step 3 of 3")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument();
});

test.each([
  ["Explore the sample cases", "explore"],
  ["Upload a bill", "upload"],
])("choosing %s finishes with %s", async (name, choice) => {
  const onDone = show();
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  await userEvent.click(screen.getByRole("button", { name: new RegExp(name) }));
  expect(onDone).toHaveBeenCalledWith(choice);
});

test("Skip and Escape both skip", async () => {
  const onDone = show();
  await userEvent.click(screen.getByRole("button", { name: "Skip" }));
  await userEvent.keyboard("{Escape}");
  expect(onDone.mock.calls).toEqual([["skip"], ["skip"]]);
});
