import { Icon } from "./icons";
import { Callout, cx, linkClass } from "./ui";
import { isPlainClick, routeHref } from "../lib/route";

const STEPS = ["Read bill", "Review findings", "Draft letter", "Approve", "Export"] as const;

/** Index of the step the reviewer is on now; STEPS.length when the case is finished. */
function currentStep(status: string): number {
  if (status === "uploaded" || status === "needs_line_review") return 0;
  if (status === "letter_ready") return 3;
  if (status === "approved") return 4;
  if (status === "exported") return STEPS.length;
  return 1;
}

const NEXT: Record<string, string> = {
  uploaded: "Run the audit to check this claim against the Medicare rules.",
  needs_line_review: "Check the lines read from the bill, then save to run the audit.",
  needs_review: "Accept or reject each finding. Accepted errors and outliers go into the letter.",
  letter_ready: "Read the draft, edit it if needed, then approve it.",
  approved: "Download the approved letter to finish this case.",
};

/** Where a case is on its way from bill to exported letter, and what to do next. */
export default function CaseSteps({ status, onBack }: { status: string; onBack: () => void }) {
  const current = currentStep(status);
  const next = NEXT[status] ?? NEXT.needs_review;
  return (
    <div className="space-y-3">
      <ol aria-label="Case progress" className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
        {STEPS.map((label, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <li key={label} aria-current={now ? "step" : undefined} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden="true" className={cx("h-px w-6 sm:w-10", done || now ? "bg-ink-3" : "bg-line-strong")} />}
              <span
                className={cx(
                  "tnum flex size-5 items-center justify-center rounded-full text-xs font-semibold",
                  done ? "bg-green-bg text-green-fg" : now ? "bg-accent text-white" : "border border-line-strong text-ink-3",
                )}
              >
                {done ? <Icon name="check" className="size-3" /> : i + 1}
              </span>
              <span className={cx(now ? "font-semibold text-ink" : done ? "text-ink-2" : "text-ink-3")}>
                {label}
                {done && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      {current >= STEPS.length ? (
        <Callout kind="success" role="status">
          This case is finished. The letter was approved and downloaded.{" "}
          <a
            href={routeHref({ name: "cases" })}
            onClick={(e) => {
              if (!isPlainClick(e)) return;
              e.preventDefault();
              onBack();
            }}
            className={linkClass}
          >
            Back to cases
          </a>
        </Callout>
      ) : (
        <p className="text-sm text-ink-2">
          <span className="font-medium text-ink">Next:</span> {next}
        </p>
      )}
    </div>
  );
}
