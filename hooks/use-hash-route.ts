"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { HashId, HashScope } from "@/config/navigation";
import { cleanHashUrl, normalizePathname, resolveHash } from "@/lib/hash-routing";

interface UseHashRouteResult<S extends HashScope> {
  activeHash: HashId<S>;
  selectHash: (hash: HashId<S>) => void;
}

// history.pushState tidak memicu hashchange, jadi selectHash menyiarkan
// event ini agar useSyncExternalStore membaca ulang location.hash.
const HASH_SELECT_EVENT = "umb-care:hash-select";

function subscribe(onStoreChange: () => void): () => void {
  window.addEventListener("hashchange", onStoreChange);
  window.addEventListener("popstate", onStoreChange);
  window.addEventListener(HASH_SELECT_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("hashchange", onStoreChange);
    window.removeEventListener("popstate", onStoreChange);
    window.removeEventListener(HASH_SELECT_EVENT, onStoreChange);
  };
}

/**
 * Menyinkronkan tab aktif dengan location.hash. Snapshot server adalah
 * fallback agar markup server dan klien sama, lalu hash URL dibaca setelah
 * hidrasi lewat useSyncExternalStore.
 */
export function useHashRoute<S extends HashScope>(
  scope: S,
  fallback: HashId<S>,
): UseHashRouteResult<S> {
  const getSnapshot = useCallback(
    () => resolveHash(scope, window.location.hash, fallback),
    [scope, fallback],
  );
  const getServerSnapshot = useCallback(() => fallback, [fallback]);

  const activeHash = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // Normalisasi defensif: bila URL datang dengan trailing slash berlebih
  // (mis. "/admin/////#tiket" dari bookmark/tautan lama), bersihkan di
  // tempat tanpa reload dan tanpa menambah entri history.
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    if (normalizePathname(pathname) !== pathname) {
      window.history.replaceState(
        null,
        "",
        cleanHashUrl(pathname, search, hash),
      );
    }
  }, []);

  const selectHash = useCallback(
    (hash: HashId<S>) => {
      const next = resolveHash(scope, hash, fallback);
      if (window.location.hash !== `#${next}`) {
        window.history.pushState(
          null,
          "",
          cleanHashUrl(window.location.pathname, window.location.search, next),
        );
        window.dispatchEvent(new Event(HASH_SELECT_EVENT));
      }
    },
    [scope, fallback],
  );

  return { activeHash, selectHash };
}
