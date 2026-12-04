"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const STORAGE_KEY = "techstairs:favourites";
const EMPTY = "[]";

const listeners = new Set<() => void>();
let cached: string | null = null;

function readRaw(): string {
  if (typeof window === "undefined") return EMPTY;
  if (cached === null) {
    try {
      cached = window.localStorage.getItem(STORAGE_KEY) ?? EMPTY;
    } catch {
      cached = EMPTY;
    }
  }
  return cached;
}

function parse(raw: string): number[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((id): id is number => typeof id === "number") : [];
  } catch {
    return [];
  }
}

function write(ids: number[]) {
  const next = JSON.stringify(ids);
  cached = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Private browsing or full storage – keep the in-memory list for this visit.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    cached = event.newValue ?? EMPTY;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Saved ("favourite") products, kept in this browser and shared across the page. */
export function useFavourites() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => EMPTY);
  const ids = useMemo(() => parse(raw), [raw]);

  const has = useCallback((id: number) => ids.includes(id), [ids]);
  const toggle = useCallback((id: number) => {
    const current = parse(readRaw());
    write(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  }, []);

  return { ids, has, toggle, count: ids.length };
}
