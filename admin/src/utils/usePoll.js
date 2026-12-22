import { useEffect, useState, useCallback } from "react";

// Calls `fn` now and every `ms`. Returns { data, error, reload }.
// Polling is the simple choice until Socket.IO arrives (roadmap E5).
export default function usePoll(fn, ms = 5000) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      setData(await fn());
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, [fn]);

  useEffect(() => {
    reload();
    const t = setInterval(reload, ms);
    return () => clearInterval(t);
  }, [reload, ms]);

  return { data, error, reload };
}
