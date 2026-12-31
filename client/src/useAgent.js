import { useRef, useState } from "react";
import { runAgent } from "./core/runAgent.js";

// All run state, no UI. Any variant (bar, floating button, voice) can be built on this.
export function useAgent({ serverUrl, apiKey, maxSteps }) {
  const [status, setStatus] = useState("idle"); // idle | running | done | blocked | stopped | error | "stopped after N steps"
  const [steps, setSteps] = useState([]);
  const [error, setError] = useState("");
  const controller = useRef(null);
  const running = status === "running";

  // Resolves to { status, say?, error? } when the run ends. voice and conversation: see runAgent.
  async function run(goal, { voice, conversation } = {}) {
    if (running || !goal.trim()) return;
    controller.current = new AbortController();
    setSteps([]);
    setError("");
    setStatus("running");
    let say;
    try {
      const final = await runAgent({
        goal, serverUrl, apiKey, maxSteps, voice, conversation,
        signal: controller.current.signal,
        onStep: (step) => { say = step.say; setSteps((s) => [...s, step]); },
      });
      setStatus(final);
      return { status: final, say };
    } catch (e) {
      if (controller.current.signal.aborted) {
        setStatus("stopped");
        return { status: "stopped" };
      }
      setError(e.message);
      setStatus("error");
      return { status: "error", error: e.message };
    }
  }

  const stop = () => controller.current?.abort();

  return { status, steps, error, running, run, stop };
}
