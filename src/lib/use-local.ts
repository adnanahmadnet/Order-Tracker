"use client";

import { useSyncExternalStore } from "react";

// A value kept in this browser (localStorage) that several components can read and change, without a hydration error:
// the server and the first draw see `null`, then the stored value arrives.
const EVENT = "local-value";

function watch(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** The stored text (null = nothing stored, or not known yet on the server). */
export function useLocal(key: string): string | null {
  return useSyncExternalStore(
    watch,
    () => read(key),
    () => null,
  );
}

/** Store a value (null or "" removes it) and tell every reader. */
export function setLocal(key: string, value: string | null) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // private mode: nothing is kept
  }
  window.dispatchEvent(new Event(EVENT));
}
