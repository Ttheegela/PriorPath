import { expect, test } from "@playwright/test";

test("demo case: accept a flag, approve the letter, export it", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("pp_onboarded", "1")); // skip the first-run welcome
  await page.goto("/?view=cases");
  const rows = page.getByRole("row").filter({ has: page.getByRole("link") });
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThanOrEqual(10);

  await page.getByLabel("Sort").selectOption("overcharge");
  await rows.first().getByRole("link").click();
  await expect(page.getByRole("heading", { name: /^Claim [A-Z]\d+/ })).toBeVisible();

  const errors = page.getByRole("region", { name: "Billing errors" });
  const firstOpen = errors.getByRole("button", { name: "Accept" }).first();
  if (await firstOpen.isVisible()) await firstOpen.click();
  await expect(errors.getByText("Accepted").first()).toBeVisible();

  const letter = page.getByRole("region", { name: "Dispute letter" });
  await letter.getByRole("button", { name: /Draft dispute letter|Redraft/ }).click();
  await expect(letter.getByLabel("Letter text")).not.toHaveValue("");
  await letter.getByRole("button", { name: "Approve letter" }).click();

  const download = page.waitForEvent("download");
  await letter.getByRole("button", { name: "Download .txt" }).click();
  expect((await download).suggestedFilename()).toMatch(/^dispute-letter-.*\.txt$/);
});
