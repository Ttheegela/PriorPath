# Roadmap

_Written December 29, 2026. Order matters: each step works without the ones after it._

**The customer this is for:** a patient-advocacy firm that tracks its work in HubSpot, gets bills in its own set of layouts, and doesn't want bill images sent to an outside AI company.

## 1. Keep it working (before January 1, 2027)

| Problem, found December 29, 2026 | Done when |
|---|---|
| The Medicare data ends on December 31, 2026. A bill dated January 1 or later gets "cannot audit" | The [2027 Q1 code pairs](http://www.cms.gov/Medicare/Coding/NationalCorrectCodInitEd/NCCI-Coding-Edits.html), unit limits and [January fee file](https://www.cms.gov/medicare/payment/fee-schedules/physician/pfs-relative-value-files/rvu27a) are loaded, and a January bill is audited on the live site |
| CMS now publishes one combined fee file instead of two, so the current reader may not accept it | The reader has a test with the new column headers |
| The judge model for the explanation score, `google/gemini-2.5-flash`, is gone from OpenRouter, so that score can't be recorded again | A new judge is chosen, and both old and new scores are in `evals/results/` |
| The first health check after a quiet period took 10 seconds. The next two took 0.4 | We know why, and the first page a visitor opens shows cases in under 3 seconds |

## 2. Connect it to the customer's system

When a reviewer approves a letter, PriorPath opens a ticket in the customer's HubSpot. When the ticket's status changes there, the case shows it here.

- Sign in to HubSpot with OAuth. Tokens are encrypted and refreshed, and can be disconnected.
- Send the case number, finding count and amount. Never the patient name, the bill or the letter.
- Check the webhook's signature. The same event twice changes nothing twice.
- If HubSpot is down, the letter is still approved, and the ticket is sent later.

**Done when** the whole loop runs against a free developer test account and tests cover: expired token, repeated event, wrong signature, HubSpot down.

## 3. Train a bill reader for one customer

Today a hosted model reads PDF bills. It matched 150 of 153 lines on our three layouts (F1 0.980). Can a small open model that runs on our own machine do as well on a layout it has been trained for?

- **Data:** synthetic bills from our own generator, with new layouts that look like a customer's. Split by layout: one new layout is never used in training.
- **Compare three on the same bills:** the hosted model, the small model before training, the small model after.
- **Measure:** lines matched (F1), rules still caught, seconds and cost per page. Report old layouts too, because training on one can hurt the others.
- **Start with** a 4B-class open vision model and LoRA. Pick the exact one on the day, and write down why.

**Use it only if** it beats the untrained one, reaches 0.95 on the customer's layout, and stays at 0.95 on the old ones. If it doesn't, keep the hosted model and publish that result. Synthetic bills can't prove it works on real ones, and the write-up must say so.

## 4. Let an assistant use it

An MCP server with three tools that only read: list cases, get a case's findings, explain a rule. Each token sees one workspace.

**Done when** Claude answers "which case has the largest billing error, and why?" from real tool results, and a test shows it can't see another workspace.

## 5. Run the reader like a real service

The bill reader in Docker on AWS, with a health check, a dashboard and an alert.

**Done when** we stop it on purpose, the alert arrives, bills fall back to the hosted model or to a clear message, and the steps to recover are in `docs/RUNBOOK.md`. Costs are agreed first.

## 6. Show it to a customer

One page and a 3-minute video for the firm above: the problem, the loop from bill to ticket, the scores with their limits, and what a pilot would need.

**Done when** someone who audits or disputes bills for a living has seen it, and their comments are in this file.

## Not now

- **Import from Medicare's [Blue Button](https://bluebutton.cms.gov/developers) test site.** It has OAuth and made-up claims in the format we already read. First check their dates, because we can only audit from July 2026.
- **Diagnosis checks, upcoding, payer contracts.** They need licensed data.
- **Real patient bills.** `docs/SECURITY.md` lists what that would take.
