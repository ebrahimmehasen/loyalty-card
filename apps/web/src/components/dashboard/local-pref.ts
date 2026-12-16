"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "local-pref";

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** قيمة صغيرة محفوظة في localStorage ومتزامنة بين التابات (اختيار الفرع، الصوت) */
export function useLocalPref(key: string, fallback: string): [string, (v: string) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key) ?? fallback,
    () => fallback,
  );
  const set = useCallback(
    (v: string) => {
      localStorage.setItem(key, v);
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [value, set];
}
