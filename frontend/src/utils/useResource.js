import { useCallback, useEffect, useRef, useState } from "react";

export function useResource(loader, key = "") {
  const ref = useRef(loader);
  ref.current = loader;
  const live = useRef(0);
  const controller = useRef(null);
  const [resource, setResource] = useState({ data: null, loading: true, error: "" });
  const refresh = useCallback(async ({ quiet = false } = {}) => {
    const version = ++live.current;
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    setResource(old => ({ ...old, loading: quiet ? old.loading : true, error: "" }));
    try {
      const data = await ref.current(ctrl.signal);
      if (live.current === version) setResource({ data, loading: false, error: "" });
      return data;
    } catch (e) {
      if (e.name !== "AbortError" && live.current === version) setResource(old => ({ ...old, loading: false, error: e.message }));
      return null;
    }
  }, []);
  useEffect(() => {
    setResource({ data: null, loading: true, error: "" });
    refresh();
    return () => { live.current++; controller.current?.abort(); };
  }, [key, refresh]);
  return { ...resource, refresh };
}
