"use client";

import { useCallback, useEffect, useState } from "react";
import type { HashId, HashScope } from "@/config/navigation";
import { hashHref, resolveHash } from "@/lib/hash-routing";

interface UseHashRouteResult<S extends HashScope> {
  activeHash: HashId<S>;
  selectHash: (hash: HashId<S>) => void;
}

/**
 * Menyinkronkan tab aktif dengan location.hash. Nilai awal adalah fallback
 * agar markup server dan klien sama, lalu hash URL dibaca setelah mount.
 */
export function useHashRoute<S extends HashScope>(
  scope: S,
  fallback: HashId<S>,
): UseHashRouteResult<S> {
  const [activeHash, setActiveHash] = useState<HashId<S>>(fallback);

  const syncFromLocation = useCallback(() => {
    setActiveHash(resolveHash(scope, window.location.hash, fallback));
  }, [scope, fallback]);

  useEffect(() => {
    syncFromLocation();
    window.addEventListener("hashchange", syncFromLocation);
    window.addEventListener("popstate", syncFromLocation);
    return () => {
      window.removeEventListener("hashchange", syncFromLocation);
      window.removeEventListener("popstate", syncFromLocation);
    };
  }, [syncFromLocation]);

  const selectHash = useCallback(
    (hash: HashId<S>) => {
      const next = resolveHash(scope, hash, fallback);
      setActiveHash(next);
      if (window.location.hash !== `#${next}`) {
        window.history.pushState(
          null,
          "",
          `${hashHref(window.location.pathname, next)}${window.location.search}`,
        );
      }
    },
    [scope, fallback],
  );

  return { activeHash, selectHash };
}
