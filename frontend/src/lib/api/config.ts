// Single source of truth for where the FastAPI backend lives.
// Order: URL saved in this browser (Settings page) -> VITE_API_BASE_URL -> not configured.
import { useSyncExternalStore } from "react";

const STORAGE_KEY = "optopredict.apiBaseUrl";
const listeners = new Set<() => void>();

export function normalizeBaseUrl(input: string): string | null {
  const trimmed = input.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return trimmed;
  } catch {
    return null;
  }
}

export function getApiBaseUrl(): string | null {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) return saved;
    } catch {
      // storage unavailable: fall through to the env default
    }
  }
  const fromEnv = import.meta.env["VITE_API_BASE_URL"] as string | undefined;
  return fromEnv ? normalizeBaseUrl(fromEnv) : null;
}

export function setApiBaseUrl(value: string | null) {
  if (value) window.localStorage.setItem(STORAGE_KEY, value);
  else window.localStorage.removeItem(STORAGE_KEY);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Backend base URL, or null when none is set. Always null during SSR and first hydration. */
export function useApiBaseUrl(): string | null {
  return useSyncExternalStore(subscribe, getApiBaseUrl, () => null);
}
