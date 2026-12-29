/** First-run and end-of-session state that lives in this browser only. */

const ONBOARDED = "pp_onboarded";
const CHECKLIST_HIDDEN = "pp_checklist_hidden";

const read = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // storage can be blocked; treat as unset
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // ignore
  }
};

export const hasOnboarded = () => read(ONBOARDED) === "1";
export const markOnboarded = () => write(ONBOARDED, "1");
export const checklistHidden = () => read(CHECKLIST_HIDDEN) === "1";
export const hideChecklist = () => write(CHECKLIST_HIDDEN, "1");

/** Forget first-run state, so the welcome and the checklist show again. */
export function resetOnboarding() {
  write(ONBOARDED, null);
  write(CHECKLIST_HIDDEN, null);
}

/** What the visitor got done, captured just before the workspace is deleted. */
export interface SessionSummary {
  cases: number;
  closed: number;
  errors: number;
  overcharge: number;
}

export type OnboardingChoice = "explore" | "upload" | "skip";
