"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createHRApi, type HRApi, MbisonHrApiClient } from "@mbison-hr/api-client";
import { hasAnyPerm as checkAnyPerm, hasPerm as checkPerm } from "@mbison-hr/permissions";
import type { AccessSummary, LoginResponse } from "@mbison-hr/shared-types";
import {
  getOrCreateDeviceId,
  loadSession,
  saveSession,
  type StoredSession,
} from "@/lib/apiClient";

interface AuthCtx {
  session: StoredSession | null;
  access: AccessSummary | null;
  loading: boolean;
  locale: "en" | "hi";
  toggleLocale: () => void;
  api: HRApi;
  login: (identifier: string, password: string, companyUuid?: string) => Promise<LoginResponse>;
  selectCompany: (selectionToken: string, companyUuid: string) => Promise<LoginResponse>;
  refreshAccess: () => Promise<void>;
  forceTokenRefresh: () => Promise<void>;
  logout: () => Promise<void>;
  hasPerm: (perm: string) => boolean;
  hasAnyPerm: (perms: string[]) => boolean;
}

const HRAuthContext = createContext<AuthCtx | null>(null);

export function HRAuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(null);
  const [access, setAccess] = useState<AccessSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [locale, setLocale] = useState<"en" | "hi">("en");

  const client = useMemo(
    () =>
      new MbisonHrApiClient({
        getAccessToken: () => loadSession()?.accessToken ?? null,
        getRefreshToken: () => loadSession()?.refreshToken ?? null,
        getDeviceId: getOrCreateDeviceId,
        getCompanyUuid: () => loadSession()?.companyUuid ?? null,
        onTokensRefreshed: (accessToken, refreshToken, actor) => {
          const cur = loadSession();
          const next: StoredSession = {
            accessToken,
            refreshToken: refreshToken || cur?.refreshToken || "",
            companyUuid: actor?.company_uuid ?? cur?.companyUuid,
            username: actor?.username ?? cur?.username ?? "",
            roleName: actor?.role_name ?? cur?.roleName ?? "",
            permissions: actor?.permissions ?? cur?.permissions ?? [],
          };
          saveSession(next);
          setSession(next);
        },
        onAuthExpired: () => {
          saveSession(null);
          setSession(null);
          setAccess(null);
        },
      }),
    []
  );

  const api = useMemo(() => createHRApi(client), [client]);

  const refreshAccess = useCallback(async () => {
    const s = loadSession();
    if (!s) {
      setAccess(null);
      return;
    }
    try {
      const a = await api.getMyAccess();
      setAccess(a);
    } catch {
      setAccess(null);
    }
  }, [api]);

  useEffect(() => {
    const s = loadSession();
    setSession(s);
    if (s) {
      refreshAccess().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [refreshAccess]);

  const persistLogin = async (data: LoginResponse) => {
    if (data.tokens && data.actor) {
      const s: StoredSession = {
        accessToken: data.tokens.access_token,
        refreshToken: data.tokens.refresh_token,
        companyUuid: data.actor.company_uuid,
        username: data.actor.username,
        roleName: data.actor.role_name,
        permissions: data.actor.permissions || [],
      };
      saveSession(s);
      setSession(s);
      await refreshAccess();
    }
    return data;
  };

  const login = async (identifier: string, password: string, companyUuid?: string) => {
    const data = await api.login({
      identifier,
      password,
      company_uuid: companyUuid || undefined,
      device: {
        device_id: getOrCreateDeviceId(),
        platform: "web",
        device_name:
          typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 60) : "HR Web",
      },
    });
    return persistLogin(data);
  };

  const selectCompany = async (selectionToken: string, companyUuid: string) => {
    const data = await api.selectCompany(selectionToken, companyUuid);
    return persistLogin(data);
  };

  const forceTokenRefresh = async () => {
    await client.refreshSession();
    setSession(loadSession());
    await refreshAccess();
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    saveSession(null);
    setSession(null);
    setAccess(null);
  };

  const activePerms = useMemo(
    () => (access?.permissions?.length ? access.permissions : session?.permissions || []),
    [access?.permissions, session?.permissions]
  );

  const hasPerm = useCallback((p: string) => checkPerm(activePerms, p), [activePerms]);
  const hasAnyPerm = useCallback((ps: string[]) => checkAnyPerm(activePerms, ps), [activePerms]);
  const toggleLocale = useCallback(
    () => setLocale((l) => (l === "en" ? "hi" : "en")),
    []
  );

  return (
    <HRAuthContext.Provider
      value={{
        session,
        access,
        loading,
        locale,
        toggleLocale,
        api,
        login,
        selectCompany,
        refreshAccess,
        forceTokenRefresh,
        logout,
        hasPerm,
        hasAnyPerm,
      }}
    >
      {children}
    </HRAuthContext.Provider>
  );
}

export function useHRAuth() {
  const ctx = useContext(HRAuthContext);
  if (!ctx) throw new Error("useHRAuth must be used inside HRAuthProvider");
  return ctx;
}