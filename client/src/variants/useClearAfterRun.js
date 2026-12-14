import { useEffect, useRef } from "react";

// Calls clear() `delay` ms after a run ends (done, blocked, stopped, error...). Shared by the variants.
export function useClearAfterRun(status, clear, delay = 3000) {
  const wasRunning = useRef(false);
  useEffect(() => {
    if (status === "running") { wasRunning.current = true; return; }
    if (!wasRunning.current || status === "idle") return;
    wasRunning.current = false;
    const t = setTimeout(clear, delay);
    return () => clearTimeout(t);
  }, [status]);
}
