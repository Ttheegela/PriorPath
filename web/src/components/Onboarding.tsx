import { useState, type ReactNode } from "react";
import type { OnboardingChoice } from "../lib/session";
import { Icon, type IconName } from "./icons";
import { Button, Dialog, cx } from "./ui";

const TITLES = ["Welcome to PriorPath", "Your data in this demo", "Where do you want to start?"];

function Point({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-side text-ink-2">
        <Icon name={icon} />
      </span>
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-ink-2">{children}</p>
      </div>
    </li>
  );
}

function Choice({ icon, title, children, onClick }: { icon: IconName; title: string; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col gap-2 rounded-lg border border-line-strong p-4 text-left shadow-card transition-colors hover:border-accent hover:bg-accent-soft">
      <span className="flex size-8 items-center justify-center rounded-md bg-side text-ink-2">
        <Icon name={icon} />
      </span>
      <span className="font-semibold">{title}</span>
      <span className="text-ink-2">{children}</span>
    </button>
  );
}

export default function Onboarding({ onDone }: { onDone: (choice: OnboardingChoice) => void }) {
  const [step, setStep] = useState(0);
  const last = step === TITLES.length - 1;

  return (
    <Dialog
      focusKey={step}
      wide
      title={TITLES[step]}
      onClose={() => onDone("skip")}
      footer={
        <>
          <div className="mr-auto flex items-center gap-3">
            <span className="text-xs text-ink-2">Step {step + 1} of {TITLES.length}</span>
            <span aria-hidden="true" className="flex gap-1">
              {TITLES.map((t, i) => (
                <span key={t} className={cx("h-1.5 rounded-full transition-all", i === step ? "w-4 bg-accent" : "w-1.5 bg-line-strong")} />
              ))}
            </span>
          </div>
          <Button variant="ghost" onClick={() => onDone("skip")}>Skip</Button>
          {step > 0 && <Button onClick={() => setStep(step - 1)}>Back</Button>}
          {!last && <Button variant="primary" data-autofocus onClick={() => setStep(step + 1)}>Next</Button>}
        </>
      }
    >
      {step === 0 && (
        <>
          <p className="text-ink-2">PriorPath checks medical bills against public Medicare rules and helps you dispute what is wrong.</p>
          <ul className="space-y-3 pt-1">
            <Point icon="check" title="Fixed rules find the errors">Every finding comes from a published Medicare rule, with the evidence attached.</Point>
            <Point icon="sparkle" title="AI only reads and explains">A model reads PDF bills and puts findings into plain words. It never decides what is an error.</Point>
            <Point icon="file" title="A person approves every letter">Nothing is sent anywhere. You review, approve and download the dispute letter.</Point>
          </ul>
        </>
      )}
      {step === 1 && (
        <ul className="space-y-3">
          <Point icon="shield" title="Synthetic or public data only">The sample cases are made up. Never upload a real patient's bill.</Point>
          <Point icon="sparkle" title="What goes to an AI model">PDF page images, and the text of findings you ask to have explained. Nothing else.</Point>
          <Point icon="log" title="Deleted after 24 hours">This workspace is removed by itself. You can also delete it any time under Workspace.</Point>
        </ul>
      )}
      {step === 2 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Choice icon="overview" title="Explore the sample cases" onClick={() => onDone("explore")}>
            Audited sample bills are ready. Open one and review its findings.
          </Choice>
          <Choice icon="upload" title="Upload a bill" onClick={() => onDone("upload")}>
            Bring a FHIR claim or a synthetic PDF bill. A sample file is provided.
          </Choice>
        </div>
      )}
    </Dialog>
  );
}
