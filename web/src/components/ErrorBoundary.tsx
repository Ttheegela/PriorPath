import { Component, type ReactNode } from "react";
import { Button, Card } from "./ui";

export default class ErrorBoundary extends Component<{ onBack: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error("Screen render failed", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Card role="alert" className="max-w-xl space-y-3 p-5">
        <div>
          <p className="font-semibold">Something went wrong on this screen.</p>
          <p className="mt-1 text-sm text-ink-2">Your data is safe. Go back to the cases, or reload the page to try again.</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => {
              this.props.onBack();
              this.setState({ failed: false });
            }}
          >
            Back to cases
          </Button>
          <Button variant="primary" onClick={() => window.location.reload()}>Reload</Button>
        </div>
      </Card>
    );
  }
}
