import { useState } from "react";
import { approveLetter, draftLetter, editLetter, exportLetter, messageOf, type CaseDetail } from "../lib/api";
import { dateTime } from "../lib/format";
import { Icon } from "./icons";
import { Button, Callout, Tag } from "./ui";

export default function LetterPanel({ caseDetail, onChange }: { caseDetail: CaseDetail; onChange: () => Promise<void> | void }) {
  const letter = caseDetail.letter;
  const [body, setBody] = useState(letter?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const approved = letter?.status === "approved";
  const canDraft = caseDetail.flags.some((f) => f.status === "accepted" && (f.severity === "error" || f.severity === "outlier"));
  const dirty = letter !== null && body !== letter.body;

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await onChange();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function download(format: "txt" | "docx") {
    if (!letter) return;
    setError(null);
    setDownloading(true);
    try {
      const { blob, filename } = await exportLetter(letter.id, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      await onChange();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section aria-labelledby="letter-heading" className="space-y-4 rounded-lg border border-line bg-canvas p-5 shadow-card">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 id="letter-heading" className="text-base font-semibold">Dispute letter</h3>
          {approved && <Tag tone="green" dot>Approved{letter.approved_at ? ` ${dateTime(letter.approved_at)}` : ""}</Tag>}
          {letter && !approved && <Tag tone="purple" dot>Draft</Tag>}
        </div>
        <p className="text-sm text-ink-2">
          Built only from accepted billing errors and price outliers. Price outliers ask for an itemized justification; they are not claimed as errors.
        </p>
        <p className="text-sm text-ink-2">A person approves every letter. Nothing is sent anywhere: you download the letter.</p>
      </div>
      {!approved && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant={letter ? "secondary" : "primary"} disabled={busy || !canDraft || dirty} onClick={() => run(() => draftLetter(caseDetail.id))}>
            {letter ? "Redraft from accepted flags" : "Draft dispute letter"}
          </Button>
          {dirty && <span className="text-sm text-ink-2">Save your edits before redrafting.</span>}
          {!canDraft && <span className="text-sm text-ink-2">Accept at least one billing error or price outlier to draft a letter.</span>}
        </div>
      )}
      {letter && (
        <>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-2">
            Letter text
            <div className="rounded-md bg-side p-3 sm:p-5">
              <textarea
                value={body}
                readOnly={approved}
                onChange={(e) => setBody(e.target.value)}
                rows={18}
                maxLength={20000}
                className="mx-auto block w-full max-w-3xl rounded-sm border border-line bg-canvas px-6 py-6 font-serif text-[15px] leading-relaxed font-normal text-ink shadow-card sm:px-10 sm:py-8 read-only:text-ink-2"
              />
            </div>
          </label>
          {approved ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button disabled={downloading} onClick={() => download("txt")}><Icon name="download" />Download .txt</Button>
              <Button disabled={downloading} onClick={() => download("docx")}><Icon name="download" />Download .docx</Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy || !dirty} onClick={() => run(() => editLetter(letter.id, body))}>Save edits</Button>
              <Button
                variant="primary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    if (dirty) await editLetter(letter.id, body);
                    await approveLetter(letter.id);
                  })
                }
              >
                Approve letter
              </Button>
            </div>
          )}
        </>
      )}
      {error && <Callout kind="error">{error}</Callout>}
    </section>
  );
}
