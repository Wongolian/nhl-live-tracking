"use client";

import { useSyncExternalStore } from "react";

export interface LocalStorageStoreOptions<T> {
  storageKey: string;
  changeEvent: string;
  serverSnapshot: T;
  parse: (raw: string | null) => T;
  /** Return `null` to remove the key from `localStorage`. Defaults to `JSON.stringify`. */
  serialize?: (value: T) => string | null;
}

export interface LocalStorageStore<T> {
  getSnapshot: () => T;
  getServerSnapshot: () => T;
  set: (value: T) => void;
  useStore: () => T;
}

/**
 * Creates a React 19 `useSyncExternalStore`-compatible client `localStorage` store
 * with SSR snapshot support, cross-tab `storage` + same-tab `CustomEvent` syncing,
 * and referentially stable snapshot caching.
 */
export function createLocalStorageStore<T>({
  storageKey,
  changeEvent,
  serverSnapshot,
  parse,
  serialize = (value) => JSON.stringify(value),
}: LocalStorageStoreOptions<T>): LocalStorageStore<T> {
  let hasCached = false;
  let cachedRaw: string | null = null;
  let cachedValue: T = serverSnapshot;

  function getSnapshot(): T {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (hasCached && raw === cachedRaw) {
        return cachedValue;
      }
      hasCached = true;
      cachedRaw = raw;
      cachedValue = parse(raw);
      return cachedValue;
    } catch {
      return hasCached ? cachedValue : serverSnapshot;
    }
  }

  function getServerSnapshot(): T {
    return serverSnapshot;
  }

  function subscribe(callback: () => void): () => void {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === storageKey) callback();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(changeEvent, callback);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(changeEvent, callback);
    };
  }

  function set(value: T): void {
    try {
      const serialized = serialize(value);
      if (serialized === null) {
        window.localStorage.removeItem(storageKey);
      } else {
        window.localStorage.setItem(storageKey, serialized);
      }
      hasCached = true;
      cachedRaw = serialized;
      cachedValue = value;
    } catch {
      hasCached = true;
      cachedValue = value;
    }
    window.dispatchEvent(new Event(changeEvent));
  }

  function useStore(): T {
    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  }

  return { getSnapshot, getServerSnapshot, set, useStore };
}
