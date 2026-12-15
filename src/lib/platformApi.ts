export const PLATFORM_KEYS = {
    ACCESS: "mbison_platform_access_token",
    REFRESH: "mbison_platform_refresh_token",
    DEVICE: "mbison_platform_device_id",
    ACTOR: "mbison_platform_actor",
  };
  
  export const PLATFORM_PERMS = {
    COMPANY_VIEW: "platform.company.view",
    COMPANY_CREATE: "platform.company.create",
    ADMIN_USER_VIEW: "platform.admin_user.view",
    ADMIN_USER_MANAGE: "platform.admin_user.manage",
    DEVICE_REVOKE: "platform.device.revoke",
    AUDIT_VIEW: "platform.audit.view",
  } as const;
  
  export function hasPlatformPerm(
    permissions: string[] | undefined,
    perm: string
  ): boolean {
    if (!permissions) return false;
    return permissions.includes(perm);
  }
  
  export interface PlatformActor {
    actor_type: string;
    id: string;
    username: string;
    role_name: string;
    permissions: string[];
  }
  
  export interface HRCompanyRow {
    company_id: number;
    company_uuid: string;
    name: string;
    slug: string;
    status: string;
    plan_code: string;
    subscription_status: string;
    timezone: string;
    trial_ends_at?: string;
    current_period_start?: string;
    current_period_end?: string;
    grace_period_ends_at?: string;
    active_employees: number;
    active_devices: number;
    created_at: string;
  }
  
  export interface HRPlan {
    code: string;
    name: string;
    description?: string;
    pricing_model: string;
    price_monthly_inr: number;
    price_yearly_inr: number;
    max_employees: number;
    max_devices: number;
    trial_days: number;
    features: Record<string, boolean>;
    is_public: boolean;
    is_active: boolean;
  }
  
  export interface HRSubscription {
    subscription_id: string;
    company_id: number;
    plan_code: string;
    status: string;
    billing_cycle: string;
    duration_days: number;
    period_start: string;
    period_end: string;
    price_locked_in: number;
    currency: string;
    cancel_at_period_end: boolean;
    canceled_at?: string;
    cancel_reason?: string;
  }
  
  export interface HRCoupon {
    coupon_id: string;
    code: string;
    description?: string;
    discount_type: "percent" | "fixed_amount";
    discount_value: number;
    max_redemptions?: number;
    current_redemptions: number;
    valid_from: string;
    valid_until?: string;
    applicable_plan_codes?: string[];
    min_billing_cycle?: string;
    is_active: boolean;
    created_at: string;
  }
  
  export interface HRInvoice {
    invoice_id: string;
    company_id: number;
    invoice_number: string;
    invoice_date: string;
    total: number;
    subtotal: number;
    discount_amount: number;
    status: string;
    paid_at?: string;
  }
  
  export interface HRPayment {
    payment_id: string;
    company_id: number;
    invoice_id?: string;
    amount: number;
    status: string;
    method?: string;
    gateway?: string;
    reference_number?: string;
    notes?: string;
    paid_at?: string;
    created_at: string;
  }
  
  export interface PlatformDevice {
    id: string;
    device_name?: string;
    platform: string;
    last_seen_at: string;
    revoked_at?: string;
  }
  
  export interface PlatformAdminUser {
    id: string;
    username: string;
    full_name: string;
    phone?: string;
    role: { id: string; name: string; type: number };
    is_active: boolean;
    last_login?: string;
    created_at: string;
  }
  
  export interface PlatformAdminRole {
    id: string;
    name: string;
    level: number;
    type: number;
    is_system_role: boolean;
    description?: string;
    permission_count: number;
  }
  
  export interface AuditLogRow {
    id: number;
    created_at: string;
    action: string;
    entity_type: string;
    entity_id?: string;
    company_id?: number;
    platform_admin_id?: string;
    company_user_id?: string;
    device_id?: string;
    ip_address?: string;
    user_agent?: string;
    before_json?: unknown;
    after_json?: unknown;
  }
  
  export function getOrCreatePlatformDeviceId(): string {
    if (typeof window === "undefined") return "platform-web";
    const existing = window.localStorage.getItem(PLATFORM_KEYS.DEVICE);
    if (existing) return existing;
    const fresh = `platform-web-${
      crypto.randomUUID
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2)
    }`;
    window.localStorage.setItem(PLATFORM_KEYS.DEVICE, fresh);
    return fresh;
  }
  
  let refreshInFlight: Promise<string | null> | null = null;
  
  export async function refreshPlatformToken(): Promise<string | null> {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      if (typeof window === "undefined") return null;
      const refreshToken = window.localStorage.getItem(PLATFORM_KEYS.REFRESH);
      if (!refreshToken) return null;
      try {
        const res = await fetch("/api/v1/auth/refresh", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Device-ID": getOrCreatePlatformDeviceId(),
          },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        const json = await res.json().catch(() => null);
        const access = json?.data?.tokens?.access_token ?? json?.data?.access_token;
        const nextRefresh =
          json?.data?.tokens?.refresh_token ?? json?.data?.refresh_token;
        if (!res.ok || !json?.success || !access) {
          return null;
        }
        window.localStorage.setItem(PLATFORM_KEYS.ACCESS, access);
        if (nextRefresh) {
          window.localStorage.setItem(PLATFORM_KEYS.REFRESH, nextRefresh);
        }
        if (json?.data?.actor) {
          window.localStorage.setItem(
            PLATFORM_KEYS.ACTOR,
            JSON.stringify(json.data.actor)
          );
        }
        return access as string;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
    return refreshInFlight;
  }
  
  export async function platformFetch<T>(
    path: string,
    init: RequestInit & { skipAuth?: boolean } = {}
  ): Promise<T> {
    const send = async (token: string | null) => {
      const headers = new Headers(init.headers || {});
      if (init.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      headers.set("X-Device-ID", getOrCreatePlatformDeviceId());
      if (!init.skipAuth && token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      return fetch(path, { ...init, headers });
    };
  
    let token =
      typeof window !== "undefined"
        ? window.localStorage.getItem(PLATFORM_KEYS.ACCESS)
        : null;
  
    let res = await send(token);
    if (res.status === 401 && !init.skipAuth) {
      const refreshed = await refreshPlatformToken();
      if (refreshed) {
        res = await send(refreshed);
      }
    }
  
    const text = await res.text();
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("application/json")) {
      throw new Error(
        `Non-JSON response from ${path} (HTTP ${res.status}): ${text.slice(0, 140)}`
      );
    }
  
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`Malformed JSON from ${path} (HTTP ${res.status})`);
    }
  
    if (!res.ok || !json?.success) {
      throw new Error(json?.error?.message || `HTTP ${res.status}`);
    }
    return json.data as T;
  }