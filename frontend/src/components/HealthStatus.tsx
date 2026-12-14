import { useEffect, useState } from "react";
import { checkHealth } from "../api/health";

type State =
  { kind: "loading" } | { kind: "ok" } | { kind: "error"; message: string };

export function HealthStatus() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    checkHealth(controller.signal)
      .then(() => {
        setState({ kind: "ok" });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const message =
          error instanceof Error ? error.message : "Health check failed.";
        setState({ kind: "error", message });
      });
    return () => {
      controller.abort();
    };
  }, []);

  return (
    <p className={`health health-${state.kind}`} role="status">
      {state.kind === "loading" && "Checking API"}
      {state.kind === "ok" && "API and database connected"}
      {state.kind === "error" && state.message}
    </p>
  );
}
