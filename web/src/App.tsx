import { useEffect, useState, type ReactNode } from "react";
import { ensureWorkspace, messageOf, workspaceInfo } from "./lib/api";
import CaseQueue from "./components/CaseQueue";
import AuditLog from "./components/AuditLog";
import ErrorBoundary from "./components/ErrorBoundary";
import CaseDetail from "./components/CaseDetail";
import Overview from "./components/Overview";
import Onboarding from "./components/Onboarding";
import Workspace from "./components/Workspace";
import Goodbye from "./components/Goodbye";
import { Icon, type IconName } from "./components/icons";
import { Callout, Loading, cx } from "./components/ui";
import { isPlainClick, routeHref, useRoute, type Route } from "./lib/route";
import { hasOnboarded, markOnboarded, resetOnboarding, type OnboardingChoice, type SessionSummary } from "./lib/session";

const NAV: { route: Route; label: string; icon: IconName }[] = [
  { route: { name: "overview" }, label: "Overview", icon: "overview" },
  { route: { name: "cases" }, label: "Cases", icon: "cases" },
  { route: { name: "log" }, label: "Audit log", icon: "log" },
  { route: { name: "workspace" }, label: "Workspace", icon: "workspace" },
];

/** "22 h left", "40 min left". The workspace is deleted 24 hours after it is created. */
function timeLeft(expiresAt: Date | null): string | null {
  if (!expiresAt) return null;
  const min = Math.round((expiresAt.getTime() - Date.now()) / 60000);
  if (!Number.isFinite(min)) return null;
  if (min <= 0) return "expires soon";
  return min >= 60 ? `${Math.round(min / 60)} h left` : `${min} min left`;
}

export default function App() {
  const [route, navigate] = useRoute();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [welcome, setWelcome] = useState(false);
  const [ended, setEnded] = useState<SessionSummary | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    ensureWorkspace().then(
      () => {
        setReady(true);
        setWelcome(!hasOnboarded());
      },
      (e) => setError(messageOf(e)),
    );
  }, []);

  const go = (r: Route) => (e: React.MouseEvent) => {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    navigate(r);
  };

  function finishWelcome(choice: OnboardingChoice) {
    markOnboarded();
    setWelcome(false);
    if (choice === "upload") navigate({ name: "cases", upload: true });
  }

  async function restart() {
    setStarting(true);
    setError(null);
    try {
      await ensureWorkspace();
      resetOnboarding();
      navigate({ name: "overview" });
      setEnded(null);
      setWelcome(true);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setStarting(false);
    }
  }

  if (ended) return <Goodbye summary={ended} onRestart={restart} busy={starting} error={error} />;

  const active = route.name === "case" ? "cases" : route.name;
  const left = ready ? timeLeft(workspaceInfo().expiresAt) : null;

  let screen: ReactNode;
  if (route.name === "case") screen = <CaseDetail id={route.id} onBack={() => navigate({ name: "cases" })} />;
  else if (route.name === "cases") screen = <CaseQueue startUpload={route.upload} onOpen={(id) => navigate({ name: "case", id })} />;
  else if (route.name === "log") screen = <AuditLog onOpenCase={(id) => navigate({ name: "case", id })} />;
  else if (route.name === "workspace")
    screen = (
      <Workspace
        onEnded={setEnded}
        onReplayTour={() => {
          resetOnboarding();
          navigate({ name: "overview" });
          setWelcome(true);
        }}
      />
    );
  else screen = <Overview onOpenCase={(id) => navigate({ name: "case", id })} onNavigate={navigate} />;

  return (
    <div className="min-h-screen bg-canvas text-ink md:flex">
      <aside className="flex shrink-0 flex-col border-b border-line bg-side md:sticky md:top-0 md:h-screen md:self-start md:w-60 md:border-r md:border-b-0">
        <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
          <span aria-hidden="true" className="flex size-6 items-center justify-center rounded-md bg-ink text-xs font-bold text-white">P</span>
          <div className="min-w-0">
            <h1 className="text-sm leading-tight font-semibold">
              <a href="/" onClick={go({ name: "overview" })} className="hover:underline">PriorPath</a>
            </h1>
            <p className="text-xs leading-tight text-ink-3">Medical bill auditor</p>
          </div>
        </div>
        <nav aria-label="Main" className="flex gap-0.5 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
          {NAV.map(({ route: r, label, icon }) => (
            <a
              key={r.name}
              href={routeHref(r)}
              onClick={go(r)}
              aria-current={active === r.name ? "page" : undefined}
              className={cx(
                "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm whitespace-nowrap transition-colors",
                active === r.name ? "bg-hover font-medium text-ink" : "text-ink-2 hover:bg-hover hover:text-ink",
              )}
            >
              <Icon name={icon} />
              {label}
            </a>
          ))}
        </nav>
        <div className="mt-auto hidden space-y-3 border-t border-line p-4 text-xs text-ink-2 md:block">
          <div>
            <p className="flex items-center gap-1.5 font-medium text-ink">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-green" />
              Demo workspace
            </p>
            <p className="mt-0.5 text-ink-3">{left ? `Deleted automatically · ${left}` : "Deleted automatically after 24 hours"}</p>
          </div>
          <p className="flex gap-1.5 leading-snug">
            <Icon name="shield" className="mt-0.5 size-3.5" />
            <span>Synthetic demo data only. PDF page images, and the text of findings you ask to have explained, are sent to an AI model.</span>
          </p>
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-6xl px-5 py-8 md:px-10">
          {error ? (
            <Callout kind="error">Couldn't start the demo: {error}</Callout>
          ) : !ready ? (
            <Loading label="Loading…" />
          ) : (
            <ErrorBoundary key={routeHref(route)} onBack={() => navigate({ name: "cases" })}>
              {screen}
            </ErrorBoundary>
          )}
        </div>
      </main>
      {ready && welcome && <Onboarding onDone={finishWelcome} />}
    </div>
  );
}
