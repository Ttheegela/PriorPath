import type { Severity } from "./api";
import type { Tone } from "../components/ui";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const money = (v: string | number) => usd.format(Number(v));

export const STATUS_LABEL: Record<string, string> = {
  uploaded: "Uploaded",
  needs_line_review: "Needs line review",
  needs_review: "Needs review",
  letter_ready: "Letter drafted",
  approved: "Letter approved",
  exported: "Exported",
};

const sentence = (s: string) => {
  const words = s.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const statusLabel = (s: string) => STATUS_LABEL[s] ?? sentence(s);
export const humanizeAction = sentence;

export const SEVERITY_GROUPS: { severity: Severity; title: string }[] = [
  { severity: "error", title: "Billing errors" },
  { severity: "outlier", title: "Price outliers" },
  { severity: "lead", title: "Leads (worth checking, not errors)" },
  { severity: "notice", title: "Notices" },
];

/** Case statuses in the order a case moves through them. */
export const PIPELINE = ["uploaded", "needs_line_review", "needs_review", "letter_ready", "approved", "exported"] as const;

export const STATUS_TONE: Record<string, Tone> = {
  uploaded: "gray",
  needs_line_review: "orange",
  needs_review: "blue",
  letter_ready: "purple",
  approved: "green",
  exported: "gray",
};
export const statusTone = (s: string): Tone => STATUS_TONE[s] ?? "gray";

export const SEVERITY_TONE: Record<Severity, Tone> = { error: "red", outlier: "orange", lead: "blue", notice: "gray" };

/** A case is finished once its letter is approved. */
export const isClosed = (status: string) => status === "approved" || status === "exported";

/** "3 cases", "1 case". */
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
