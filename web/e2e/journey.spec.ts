import { expect, test } from "@playwright/test";

test("first visit to goodbye: welcome, overview, end the session, start again", async ({ page }) => {
  await page.goto("/");
  const welcome = page.getByRole("dialog");
  await expect(welcome).toBeVisible();
  await welcome.getByRole("button", { name: "Next" }).click();
  await welcome.getByRole("button", { name: "Next" }).click();
  await welcome.getByRole("button", { name: /Explore the sample cases/ }).click();
  await expect(welcome).toBeHidden();

  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(page.getByText("Cases awaiting review")).toBeVisible();
  await expect(page.getByRole("img", { name: /Case pipeline/ })).toBeVisible();

  await page.getByRole("link", { name: "Workspace" }).click();
  await page.getByRole("button", { name: "End session and delete my data" }).click();
  const gone = page.waitForResponse((r) => r.url().endsWith("/api/workspace") && r.request().method() === "DELETE");
  await page.getByRole("dialog").getByRole("button", { name: "Delete everything" }).click();
  expect((await gone).status()).toBe(204);
  await expect(page.getByRole("heading", { name: "Your workspace is deleted" })).toBeVisible();

  await page.getByRole("button", { name: "Start a new workspace" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
