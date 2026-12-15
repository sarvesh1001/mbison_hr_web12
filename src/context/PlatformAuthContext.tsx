"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  createPlatformApi,
  MbisonHrApiClient,
  type PlatformApi,
} from "@mbison-hr/api-client";
import type { ActorSummary } from "@mbison-hr/shared-types";
import { getOrCreatePlatformDeviceId, PLATFORM_KEYS } from "../lib/platformApi";

interface PlatformAuthContextValue {
  ready: boolean;
  actor: ActorSummary | null;
  api: PlatformApi;
  completeLogin: (
    accessToken: string,
    refreshToken: string,
    loggedActor: ActorSummary
  ) => void;
  logout: () => Promise<void>;
}

const PlatformAuthContext = createContext<PlatformAuthContextValue | null>(null);

export function PlatformAuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [actor, setActor] = useState<ActorSummary | null>(null);

  const clearStorage = useCallback(() => {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(PLATFORM_KEYS.ACCESS);
    window.localStorage.removeItem(PLATFORM_KEYS.REFRESH);
    window.localStorage.removeItem(PLATFORM_KEYS.ACTOR);
  }, []);

  const client = useMemo(
    () =>
      new MbisonHrApiClient({
        getAccessToken: () =>
          typeof window !== "undefined"
            ? window.localStorage.getItem(PLATFORM_KEYS.ACCESS)
            : null,
        getRefreshToken: () =>
          typeof window !== "undefined"
            ? window.localStorage.getItem(PLATFORM_KEYS.REFRESH)
            : null,
        getDeviceId: getOrCreatePlatformDeviceId,
        onTokensRefreshed: (access, refresh, refreshedActor) => {
          if (typeof window === "undefined") return;
          window.localStorage.setItem(PLATFORM_KEYS.ACCESS, access);
          if (refresh) window.localStorage.setItem(PLATFORM_KEYS.REFRESH, refresh);
          if (refreshedActor) {
            window.localStorage.setItem(
              PLATFORM_KEYS.ACTOR,
              JSON.stringify(refreshedActor)
            );
          }
        },
        onAuthExpired: () => {
          clearStorage();
          setActor(null);
        },
      }),
    [clearStorage]
  );

  const api = useMemo(() => createPlatformApi(client), [client]);

  useEffect(() => {
    let cancelled = false;
    const restoreSession = async () => {
      if (typeof window === "undefined") return;
      setReady(false);

      const accessToken = window.localStorage.getItem(PLATFORM_KEYS.ACCESS);
      const refreshToken = window.localStorage.getItem(PLATFORM_KEYS.REFRESH);
      const rawActor = window.localStorage.getItem(PLATFORM_KEYS.ACTOR);

      if (!accessToken && !refreshToken) {
        clearStorage();
        setActor(null);
        setReady(true);
        return;
      }

      try {
        if (!accessToken && refreshToken) {
          const refreshed = await client.refreshSession();
          if (!refreshed) {
            clearStorage();
            setActor(null);
            return;
          }
        }
        const me = await api.me();
        if (cancelled) return;
        if (me.actor_type !== "platform_admin") {
          clearStorage();
          setActor(null);
          return;
        }
        setActor(me);
        window.localStorage.setItem(PLATFORM_KEYS.ACTOR, JSON.stringify(me));
      } catch {
        if (cancelled) return;
        if (refreshToken && rawActor) {
          try {
            const cached = JSON.parse(rawActor) as ActorSummary;
            setActor(cached.actor_type === "platform_admin" ? cached : null);
          } catch {
            clearStorage();
            setActor(null);
          }
        } else {
          clearStorage();
          setActor(null);
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    };
    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, [api, client, clearStorage]);

  const completeLogin = useCallback(
    (accessToken: string, refreshToken: string, loggedActor: ActorSummary) => {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(PLATFORM_KEYS.ACCESS, accessToken);
        if (refreshToken) {
          window.localStorage.setItem(PLATFORM_KEYS.REFRESH, refreshToken);
        }
        window.localStorage.setItem(
          PLATFORM_KEYS.ACTOR,
          JSON.stringify(loggedActor)
        );
      }
      setActor(loggedActor);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {}
    clearStorage();
    setActor(null);
  }, [api, clearStorage]);

  return (
    <PlatformAuthContext.Provider
      value={{ ready, actor, api, completeLogin, logout }}
    >
      {children}
    </PlatformAuthContext.Provider>
  );
}

export function usePlatformAuth(): PlatformAuthContextValue {
  const ctx = useContext(PlatformAuthContext);
  if (!ctx) {
    throw new Error("usePlatformAuth must be used inside PlatformAuthProvider");
  }
  return ctx;
}
