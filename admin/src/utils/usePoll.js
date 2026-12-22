import { useEffect, useState, useCallback, useRef } from "react";

// Keep the last successful result visible while refreshing.
export default function usePoll(fn, ms = 5000) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const latest = useRef(0);
  const busy = useRef(false);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    busy.current = true;
    setPending(true);
    try {
      const result = await fn();
      if (request !== latest.current) return;
      setData(result);
      setError("");
    } catch (e) {
      if (request === latest.current) setError(e.message || "Request failed");
    } finally {
      if (request === latest.current) {
        busy.current = false;
        setPending(false);
      }
    }
  }, [fn]);

  useEffect(() => {
    reload();
    const t = setInterval(() => {
      if (!busy.current) reload();
    }, ms);
    return () => {
      clearInterval(t);
      latest.current++;
    };
  }, [reload, ms]);

  return { data, error, pending, reload };
}
