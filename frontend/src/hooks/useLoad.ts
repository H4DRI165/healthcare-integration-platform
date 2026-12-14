import { useEffect, useState } from "react";

export type Load<T> =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: T };

// load must be stable (module function or useCallback), or it reruns forever.
export function useLoad<T>(load: (signal: AbortSignal) => Promise<T>): Load<T> {
  const [state, setState] = useState<Load<T>>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ kind: "ready", data });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          const message =
            error instanceof Error ? error.message : "Could not load data.";
          setState({ kind: "error", message });
        }
      });
    return () => {
      controller.abort();
    };
  }, [load]);

  return state;
}
