import { ApiError, MbisonHrApiClient } from "@mbison-hr/api-client";

const STORAGE_KEY = "mbison_hr_session_v1";
const DEVICE_KEY = "mbison_hr_device_id";

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  companyUuid?: string;
  username: string;
  roleName: string;
  permissions: string[];
}

export { ApiError };

export function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "ssr";
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id =
      "web-hr-" +
      (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function loadSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(s: StoredSession | null) {
  if (typeof window === "undefined") return;
  if (!s) localStorage.removeItem(STORAGE_KEY);
  else localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

const sharedClient = new MbisonHrApiClient({
  getAccessToken: () => loadSession()?.accessToken ?? null,
  getRefreshToken: () => loadSession()?.refreshToken ?? null,
  getDeviceId: getOrCreateDeviceId,
  getCompanyUuid: () => loadSession()?.companyUuid ?? null,
  onTokensRefreshed: (accessToken, refreshToken, actor) => {
    const cur = loadSession();
    saveSession({
      accessToken,
      refreshToken: refreshToken || cur?.refreshToken || "",
      companyUuid: actor?.company_uuid ?? cur?.companyUuid,
      username: actor?.username ?? cur?.username ?? "",
      roleName: actor?.role_name ?? cur?.roleName ?? "",
      permissions: actor?.permissions ?? cur?.permissions ?? [],
    });
  },
  onAuthExpired: () => saveSession(null),
});

export async function apiFetch<T>(
  path: string,
  opts: RequestInit & { skipAuth?: boolean; isFormData?: boolean } = {}
): Promise<T> {
  return sharedClient.request<T>(path, opts);
}