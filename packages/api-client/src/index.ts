import type {
    AccessSummary,
    ActorSummary,
    AuditLogRow,
    CompanyUserSummary,
    DashboardTodayData,
    HRCompanyRow,
    HRCoupon,
    HRInvoice,
    HRLocation,
    HRPayment,
    HRPlan,
    HRSubscription,
    LoginResponse,
    NotificationItem,
    PlatformAdminRole,
    PlatformAdminUser,
    PlatformDevice,
  } from "@mbison-hr/shared-types";
  
  export class ApiError extends Error {
    constructor(
      public code: string,
      message: string,
      public status: number
    ) {
      super(message);
    }
  }
  
  export interface ApiClientConfig {
    getAccessToken: () => string | null;
    getRefreshToken: () => string | null;
    getDeviceId: () => string;
    getCompanyUuid?: () => string | null;
    onTokensRefreshed?: (
      accessToken: string,
      refreshToken: string,
      actor?: ActorSummary
    ) => void;
    onAuthExpired?: () => void;
  }
  
  export class MbisonHrApiClient {
    private refreshPromise: Promise<string | null> | null = null;
  
    constructor(private cfg: ApiClientConfig) {}
  
    async refreshSession(): Promise<string | null> {
      if (this.refreshPromise) return this.refreshPromise;
      this.refreshPromise = (async () => {
        const refreshToken = this.cfg.getRefreshToken();
        if (!refreshToken) return null;
        try {
          const res = await fetch("/api/v1/auth/refresh", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Device-ID": this.cfg.getDeviceId(),
            },
            body: JSON.stringify({ refresh_token: refreshToken }),
          });
          const json = await res.json().catch(() => null);
          const access =
            json?.data?.tokens?.access_token ?? json?.data?.access_token;
          const nextRefresh =
            json?.data?.tokens?.refresh_token ?? json?.data?.refresh_token ?? "";
          if (!res.ok || !json?.success || !access) {
            this.cfg.onAuthExpired?.();
            return null;
          }
          this.cfg.onTokensRefreshed?.(access, nextRefresh, json?.data?.actor);
          return access as string;
        } catch {
          return null;
        } finally {
          this.refreshPromise = null;
        }
      })();
      return this.refreshPromise;
    }
  
    async request<T>(
        path: string,
        opts: RequestInit & {
          skipAuth?: boolean;
          isFormData?: boolean;
          responseType?: "json" | "blob" | "text";
        } = {}
      ): Promise<T> {
        const isForm = opts.isFormData || (typeof FormData !== "undefined" && opts.body instanceof FormData);
    
        const send = async (token: string | null) => {
          const headers = new Headers(opts.headers || {});
          if (!isForm && opts.body && !headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
          headers.set("X-Device-ID", this.cfg.getDeviceId());
          if (!opts.skipAuth && token) {
            headers.set("Authorization", `Bearer ${token}`);
            const companyUuid = this.cfg.getCompanyUuid?.();
            if (companyUuid) headers.set("X-Company-ID", companyUuid);
          }
          return fetch(path, { ...opts, headers });
        };
    
        let res = await send(this.cfg.getAccessToken());
        if (res.status === 401 && !opts.skipAuth && this.cfg.getRefreshToken()) {
          const refreshed = await this.refreshSession();
          if (refreshed) res = await send(refreshed);
        }
    
        const ct = res.headers.get("Content-Type") || "";
        if (opts.responseType === "blob" || ct.includes("application/pdf") || ct.includes("text/csv")) {
          if (!res.ok) throw new ApiError("DOWNLOAD_ERROR", `Failed to download (${res.status})`, res.status);
          return (await res.blob()) as unknown as T;
        }
    
        if (opts.responseType === "text") {
          const txt = await res.text();
          if (!res.ok) throw new ApiError("TEXT_ERROR", txt || `HTTP ${res.status}`, res.status);
          return txt as unknown as T;
        }
    
        const text = await res.text();
        if (!ct.includes("application/json")) {
          throw new ApiError(
            "NON_JSON_RESPONSE",
            `Non-JSON response from ${path} (HTTP ${res.status}): ${text.slice(0, 140)}`,
            res.status
          );
        }
    
        let json: any;
        try {
          json = JSON.parse(text);
        } catch {
          throw new ApiError("INVALID_JSON", `Malformed JSON from ${path}`, res.status);
        }
    
        if (!res.ok || json.success === false) {
          throw new ApiError(
            json?.error?.code || "REQUEST_FAILED",
            json?.error?.message || json?.detail || `HTTP ${res.status}`,
            res.status
          );
        }
        return (json.data !== undefined ? json.data : json) as T;
      }
      }
  
      export function createHRApi(client: MbisonHrApiClient) {
        return {
          // ── Auth & Onboarding ──────────────────────────────────────────────────
          login: (body: {
            identifier: string;
            password: string;
            company_uuid?: string;
            device: { device_id: string; platform: string; device_name?: string };
          }) =>
            client.request<LoginResponse>("/api/v1/auth/login", {
              method: "POST",
              skipAuth: true,
              body: JSON.stringify({ ...body, app: "hr" }),
            }),
      
          selectCompany: (selectionToken: string, companyUuid: string) =>
            client.request<LoginResponse>("/api/v1/auth/select-company", {
              method: "POST",
              skipAuth: true,
              body: JSON.stringify({ selection_token: selectionToken, company_uuid: companyUuid }),
            }),
      
          logout: () => client.request("/api/v1/auth/logout", { method: "POST" }),
      
          changePassword: (currentPassword: string, newPassword: string) =>
            client.request("/api/v1/auth/password/change", {
              method: "POST",
              body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
            }),
      
          getMyAccess: () => client.request<AccessSummary>("/api/v1/hr/me/access"),
      
          activateHR: (body: {
            company_name: string;
            default_site_name: string;
            plan_code?: string;
            timezone?: string;
          }) =>
            client.request<AccessSummary>("/api/v1/hr/onboarding", {
              method: "POST",
              body: JSON.stringify({
                ...body,
                plan_code: body.plan_code || "hr_pro",
                timezone: body.timezone || "Asia/Kolkata",
              }),
            }),
      
          // ── Dashboard & Notifications ──────────────────────────────────────────
          getTodayDashboard: (date: string) =>
            client.request<DashboardTodayData>(`/api/v1/hr/dashboard/today?date=${encodeURIComponent(date)}`),
      
          unreadCount: () =>
            client.request<{ unread_count: number }>("/api/v1/hr/notifications/unread-count"),
      
          listNotifications: (limit = 20) =>
            client.request<{ items: NotificationItem[]; unread_count: number }>(
              `/api/v1/hr/notifications?limit=${limit}`
            ),
      
          markNotificationRead: (id: string) =>
            client.request(`/api/v1/hr/notifications/${id}/read`, { method: "POST" }),
      
          markAllNotificationsRead: () =>
            client.request("/api/v1/hr/notifications/read-all", { method: "POST" }),
      
          // ── Billing ────────────────────────────────────────────────────────────
          getBillingOverview: () => client.request<any>("/api/v1/hr/billing/overview"),
          listBillingInvoices: () => client.request<HRInvoice[]>("/api/v1/hr/billing/invoices"),
          listBillingPayments: () => client.request<HRPayment[]>("/api/v1/hr/billing/payments"),
          previewCoupon: (body: {
            code: string;
            plan_code: string;
            billing_cycle: "monthly" | "yearly";
            base_amount: number;
          }) =>
            client.request<any>("/api/v1/hr/billing/coupons/preview", {
              method: "POST",
              body: JSON.stringify(body),
            }),
          checkoutSubscription: (body: {
            plan_code: string;
            billing_cycle: "monthly" | "yearly";
            coupon_code?: string;
          }) =>
            client.request<any>("/api/v1/hr/billing/checkout", {
              method: "POST",
              body: JSON.stringify(body),
            }),
          verifyRazorpay: (body: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) =>
            client.request("/api/v1/hr/billing/verify", {
              method: "POST",
              body: JSON.stringify(body),
            }),
      
          // ── Locations & Org ────────────────────────────────────────────────────
          listLocations: (includeInactive = false) =>
            client.request<any[]>(`/api/v1/hr/locations${includeInactive ? "?include_inactive=true" : ""}`),
          createLocation: (body: any) =>
            client.request("/api/v1/hr/locations", { method: "POST", body: JSON.stringify(body) }),
          updateLocation: (id: number, body: any) =>
            client.request(`/api/v1/hr/locations/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      
          listOrgUnits: (params?: { includeInactive?: boolean; unitType?: string }) => {
            const qs = new URLSearchParams();
            if (params?.includeInactive) qs.set("include_inactive", "true");
            if (params?.unitType) qs.set("unit_type", params.unitType);
            const q = qs.toString();
            return client.request<any[]>(`/api/v1/hr/org-units${q ? `?${q}` : ""}`);
          },
          createOrgUnit: (body: any) =>
            client.request("/api/v1/hr/org-units", { method: "POST", body: JSON.stringify(body) }),
          updateOrgUnit: (id: string, body: any) =>
            client.request(`/api/v1/hr/org-units/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      
          // ── Employees ──────────────────────────────────────────────────────────
          listEmployees: (params?: { q?: string; activeOnly?: boolean }) => {
            const qs = new URLSearchParams();
            if (params?.q) qs.set("q", params.q);
            if (params?.activeOnly) qs.set("active_only", "true");
            const q = qs.toString();
            return client.request<any[]>(`/api/v1/hr/employees${q ? `?${q}` : ""}`);
          },
          createEmployee: (body: any) =>
            client.request("/api/v1/hr/employees", { method: "POST", body: JSON.stringify(body) }),
          updateEmployee: (id: string, body: any) =>
            client.request(`/api/v1/hr/employees/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
          exitEmployee: (id: string, exitDate: string) =>
            client.request(`/api/v1/hr/employees/${id}/exit`, {
              method: "POST",
              body: JSON.stringify({ exit_date: exitDate }),
            }),
          bulkImportEmployees: (csv: string) =>
            client.request<{ job: any; poll_after_ms: number }>("/api/v1/hr/employees/bulk", {
              method: "POST",
              body: JSON.stringify({ csv }),
            }),
          getBulkImportJob: (jobID: string) =>
            client.request<any>(`/api/v1/hr/employees/bulk/${jobID}`),
      
          // ── Biometric Devices & Kiosk ──────────────────────────────────────────
          listAttendanceDevices: () => client.request<any[]>("/api/v1/attendance/devices"),
          registerAttendanceDevice: (body: any) =>
            client.request("/api/v1/attendance/devices", { method: "POST", body: JSON.stringify(body) }),
          issueDeviceToken: (deviceID: string) =>
            client.request<{ device_token: string }>(`/api/v1/attendance/devices/${deviceID}/tokens`, {
              method: "POST",
            }),
          simulateAdmsPunch: (sn: string, body: string) =>
            client.request<string>(`/iclock/cdata?SN=${encodeURIComponent(sn)}&table=ATTLOG`, {
              method: "POST",
              skipAuth: true,
              responseType: "text",
              headers: { "Content-Type": "text/plain" },
              body,
            }),
          kioskPunch: (deviceToken: string, body: any) =>
            client.request<any>("/api/v1/attendance-device/events/punch", {
              method: "POST",
              skipAuth: true,
              headers: { "X-Device-Token": deviceToken },
              body: JSON.stringify(body),
            }),
          kioskBatchIngest: (deviceToken: string, events: any[]) =>
            client.request<any>("/api/v1/attendance-device/batch/ingest", {
              method: "POST",
              skipAuth: true,
              headers: { "X-Device-Token": deviceToken },
              body: JSON.stringify({ events }),
            }),
      
          // ── Attendance, Shifts, Holidays, Policies ─────────────────────────────
          listRoster: (params: { date: string; department_id?: string; work_location_id?: string }) => {
            const qs = new URLSearchParams({ date: params.date });
            if (params.department_id) qs.set("department_id", params.department_id);
            if (params.work_location_id) qs.set("work_location_id", params.work_location_id);
            return client.request<any[]>(`/api/v1/attendance/roster?${qs.toString()}`);
          },
          manualMarkAttendance: (body: any) =>
            client.request<{ marked: number }>("/api/v1/attendance/manual-mark", {
              method: "POST",
              body: JSON.stringify(body),
            }),
          listSummaries: (params: { from: string; to: string; department_id?: string; work_location_id?: string }) => {
            const qs = new URLSearchParams({ from: params.from, to: params.to });
            if (params.department_id) qs.set("department_id", params.department_id);
            if (params.work_location_id) qs.set("work_location_id", params.work_location_id);
            return client.request<any[]>(`/api/v1/attendance/summaries?${qs.toString()}`);
          },
          resolvePeriod: (startDate: string, endDate: string, finalize: boolean) =>
            client.request<{ resolved_summaries: number }>("/api/v1/attendance/resolve/period", {
              method: "POST",
              body: JSON.stringify({ start_date: startDate, end_date: endDate, finalize }),
            }),
          importAttendanceFile: (file: File) => {
            const fd = new FormData();
            fd.append("file", file);
            return client.request<{ total: number; imported: number; duplicates: number; failed: number }>(
              "/api/v1/attendance/import",
              { method: "POST", body: fd, isFormData: true }
            );
          },
          addAttendanceCorrection: (body: any) =>
            client.request("/api/v1/attendance/corrections", { method: "POST", body: JSON.stringify(body) }),
          deleteAttendancePeriod: (params: { from: string; to: string; employee_id?: string }) => {
            const qs = new URLSearchParams({ from: params.from, to: params.to });
            if (params.employee_id) qs.set("employee_id", params.employee_id);
            return client.request<{ events_deleted: number; summaries_deleted: number }>(
              `/api/v1/attendance/period?${qs.toString()}`,
              { method: "DELETE" }
            );
          },
      
          listShifts: () => client.request<any[]>("/api/v1/attendance/shifts"),
          createShift: (body: any) =>
            client.request("/api/v1/attendance/shifts", { method: "POST", body: JSON.stringify(body) }),
          updateShift: (id: string, body: any) =>
            client.request(`/api/v1/attendance/shifts/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      
          listHolidays: () => client.request<any[]>("/api/v1/attendance/holidays"),
          createHoliday: (body: any) =>
            client.request("/api/v1/attendance/holidays", { method: "POST", body: JSON.stringify(body) }),
          deleteHoliday: (id: string) =>
            client.request(`/api/v1/attendance/holidays/${id}`, { method: "DELETE" }),
      
          listAttendancePolicies: () => client.request<any[]>("/api/v1/attendance/policies"),
          saveAttendancePolicy: (body: any) =>
            client.request("/api/v1/attendance/policies", { method: "POST", body: JSON.stringify(body) }),
          deleteAttendancePolicy: (id: string) =>
            client.request(`/api/v1/attendance/policies/${id}`, { method: "DELETE" }),
          getEffectiveAttendancePolicy: (employeeID: string, date: string) =>
            client.request<any>(
              `/api/v1/attendance/policies/effective?employee_id=${encodeURIComponent(employeeID)}&date=${encodeURIComponent(date)}`
            ),
      
          // ── Leave ──────────────────────────────────────────────────────────────
          listLeaveTypes: (includeInactive = true) =>
            client.request<any[]>(`/api/v1/hr/leave/types${includeInactive ? "?include_inactive=true" : ""}`),
          createLeaveType: (body: any) =>
            client.request<any>("/api/v1/hr/leave/types", { method: "POST", body: JSON.stringify(body) }),
          updateLeaveType: (id: string, body: any) =>
            client.request(`/api/v1/hr/leave/types/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
          listLeavePolicies: () => client.request<any[]>("/api/v1/hr/leave/policies"),
          saveLeavePolicy: (body: any) =>
            client.request("/api/v1/hr/leave/policies", { method: "POST", body: JSON.stringify(body) }),
          deleteLeavePolicy: (id: string) =>
            client.request(`/api/v1/hr/leave/policies/${id}`, { method: "DELETE" }),
          grantSpecialLeave: (body: any) =>
            client.request("/api/v1/hr/leave/grants", { method: "POST", body: JSON.stringify(body) }),
          getLeaveBalances: (employeeID: string, year: number) =>
            client.request<any[]>(
              `/api/v1/hr/leave/balances?employee_id=${encodeURIComponent(employeeID)}&year=${year}`
            ),
          listLeaveRequests: (status?: string) =>
            client.request<any[]>(
              `/api/v1/hr/leave/requests${status ? `?status=${encodeURIComponent(status)}` : ""}`
            ),
          applyLeave: (body: any) =>
            client.request("/api/v1/hr/leave/requests", { method: "POST", body: JSON.stringify(body) }),
          reviewLeave: (id: string, approve: boolean, note?: string) =>
            client.request(`/api/v1/hr/leave/requests/${id}/review`, {
              method: "POST",
              body: JSON.stringify({ approve, note: note || (approve ? "Approved" : "Rejected") }),
            }),
          cancelLeave: (id: string) =>
            client.request(`/api/v1/hr/leave/requests/${id}/cancel`, { method: "POST" }),
      
          // ── Payroll ────────────────────────────────────────────────────────────
          listSalaryStructures: () => client.request<any[]>("/api/v1/hr/payroll/salary-structures"),
          saveSalaryStructure: (body: any) =>
            client.request("/api/v1/hr/payroll/salary-structures", { method: "POST", body: JSON.stringify(body) }),
          listUnassignedSalaries: () => client.request<any[]>("/api/v1/hr/payroll/salary-structures/unassigned"),
          listSalaryTemplates: () => client.request<any[]>("/api/v1/hr/payroll/salary-templates"),
          saveSalaryTemplate: (body: any) =>
            client.request("/api/v1/hr/payroll/salary-templates", { method: "POST", body: JSON.stringify(body) }),
          deleteSalaryTemplate: (id: string) =>
            client.request(`/api/v1/hr/payroll/salary-templates/${id}`, { method: "DELETE" }),
          listPayrollComponents: () => client.request<any[]>("/api/v1/hr/payroll/components"),
          createPayrollComponent: (body: any) =>
            client.request("/api/v1/hr/payroll/components", { method: "POST", body: JSON.stringify(body) }),
      
          listPayrollRuns: () => client.request<any[]>("/api/v1/hr/payroll/runs"),
          createPayrollRun: (periodStart: string, periodEnd: string) =>
            client.request<any>("/api/v1/hr/payroll/runs", {
              method: "POST",
              body: JSON.stringify({ period_start: periodStart, period_end: periodEnd }),
            }),
          listPayrollRunItems: (runID: string) =>
            client.request<any[]>(`/api/v1/hr/payroll/runs/${runID}/items`),
          payrollRunAction: (runID: string, action: "execute" | "approve" | "mark-paid" | "cancel") =>
            client.request(`/api/v1/hr/payroll/runs/${runID}/${action}`, { method: "POST" }),
          deletePayrollRun: (runID: string) =>
            client.request(`/api/v1/hr/payroll/runs/${runID}`, { method: "DELETE" }),
          getPayslipPdf: (runID: string, employeeID: string) =>
            client.request<Blob>(`/api/v1/hr/payroll/runs/${runID}/payslips/${employeeID}/pdf`, {
              responseType: "blob",
            }),
      
          listPayrollRules: () => client.request<any[]>("/api/v1/hr/payroll/rules"),
          createPayrollRule: (body: any) =>
            client.request("/api/v1/hr/payroll/rules", { method: "POST", body: JSON.stringify(body) }),
          listFines: () => client.request<any[]>("/api/v1/hr/payroll/fines"),
          createFine: (body: any) =>
            client.request("/api/v1/hr/payroll/fines", { method: "POST", body: JSON.stringify(body) }),
          listLoans: () => client.request<any[]>("/api/v1/hr/payroll/loans"),
          createLoan: (body: any) =>
            client.request("/api/v1/hr/payroll/loans", { method: "POST", body: JSON.stringify(body) }),
          // ── Employee Khatabook ─────────────────────────────────────────────────
    listKhatabookOverview: (q?: string) =>
        client.request<any>(
          `/api/v1/hr/khatabook${q ? `?q=${encodeURIComponent(q)}` : ""}`
        ),
      getEmployeeKhatabook: (employeeID: string) =>
        client.request<any>(`/api/v1/hr/khatabook/employees/${employeeID}`),
      saveKhatabookSettings: (employeeID: string, body: any) =>
        client.request(`/api/v1/hr/khatabook/employees/${employeeID}/settings`, {
          method: "PUT",
          body: JSON.stringify(body),
        }),
      createKhatabookEntry: (employeeID: string, body: any) =>
        client.request(`/api/v1/hr/khatabook/employees/${employeeID}/entries`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateKhatabookEntry: (entryID: string, body: any) =>
        client.request(`/api/v1/hr/khatabook/entries/${entryID}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      deleteKhatabookEntry: (entryID: string) =>
        client.request(`/api/v1/hr/khatabook/entries/${entryID}`, {
          method: "DELETE",
        }),
      postKhatabookInterest: (employeeID: string, body?: any) =>
        client.request(`/api/v1/hr/khatabook/employees/${employeeID}/interest/post`, {
          method: "POST",
          body: JSON.stringify(body || {}),
        }),
          // ── Reports ────────────────────────────────────────────────────────────
          getDailyReport: (qs: string) => client.request<any[]>(`/api/v1/hr/reports/daily?${qs}`),
          getMonthlyMuster: (qs: string) => client.request<any>(`/api/v1/hr/reports/monthly-muster?${qs}`),
          getEmployeeReport: (employeeID: string, month: string) =>
            client.request<any>(`/api/v1/hr/reports/employee/${employeeID}?month=${encodeURIComponent(month)}`),
          getPayrollReport: (runID: string) =>
            client.request<any>(`/api/v1/hr/reports/payroll?run_id=${encodeURIComponent(runID)}`),
          downloadReportBlob: (path: string) =>
            client.request<Blob>(path, { responseType: "blob" }),
        };
      }  
  export function createPlatformApi(client: MbisonHrApiClient) {
    return {
      login: (body: {
        identifier: string;
        password: string;
        device: { device_id: string; platform: string; device_name?: string };
      }) =>
        client.request<LoginResponse>("/api/v1/auth/login", {
          method: "POST",
          skipAuth: true,
          body: JSON.stringify({ ...body, actor_type: "platform_admin" }),
        }),
  
      me: () => client.request<ActorSummary>("/api/v1/auth/me"),
      logout: () => client.request("/api/v1/auth/logout", { method: "POST" }),
  
      listHRCompanies: (params?: { search?: string; status?: string; limit?: number; offset?: number }) => {
        const qs = new URLSearchParams();
        if (params?.search) qs.set("search", params.search);
        if (params?.status) qs.set("status", params.status);
        qs.set("limit", String(params?.limit ?? 50));
        qs.set("offset", String(params?.offset ?? 0));
        return client.request<{ items: HRCompanyRow[]; total: number }>(
          `/api/v1/platform/hr/companies?${qs.toString()}`
        );
      },
  
      listAuthCompanies: (search?: string) => {
        const qs = new URLSearchParams();
        if (search) qs.set("search", search);
        return client.request<any[]>(`/api/v1/platform/identity/companies?${qs.toString()}`);
      },
  
      createCompany: (body: any) =>
        client.request<{
          company_id: number;
          company_uuid: string;
          name: string;
          slug: string;
          owner_user_id: string;
        }>("/api/v1/platform/identity/companies", {
          method: "POST",
          body: JSON.stringify(body),
        }),
  
      provisionHRCompany: (body: {
        company_id: number;
        company_uuid: string;
        owner_user_id: string;
        company_name: string;
        company_slug: string;
        timezone?: string;
        default_site_name?: string;
        trial_days?: number;
      }) =>
        client.request<HRCompanyRow>("/api/v1/platform/hr/companies/provision", {
          method: "POST",
          body: JSON.stringify(body),
        }),
  
      getCompany: (companyID: string | number) =>
        client.request<{ company: HRCompanyRow; subscription: HRSubscription | null }>(
          `/api/v1/platform/hr/companies/${companyID}`
        ),
  
      extendTrial: (companyID: string | number, days = 7) =>
        client.request(`/api/v1/platform/hr/companies/${companyID}/subscription/extend-trial`, {
          method: "POST",
          body: JSON.stringify({ days }),
        }),
  
      renewSubscription: (companyID: string | number, billingCycle: "monthly" | "yearly") =>
        client.request(`/api/v1/platform/hr/companies/${companyID}/subscription/renew`, {
          method: "POST",
          body: JSON.stringify({ billing_cycle: billingCycle }),
        }),
  
      cancelSubscription: (companyID: string | number, reason: string) =>
        client.request(`/api/v1/platform/hr/companies/${companyID}/subscription/cancel`, {
          method: "POST",
          body: JSON.stringify({ immediate: true, reason }),
        }),
  
      reactivateSubscription: (companyID: string | number) =>
        client.request(`/api/v1/platform/hr/companies/${companyID}/subscription/reactivate`, {
          method: "POST",
          body: JSON.stringify({}),
        }),
  
      listInvoices: (companyID: string | number) =>
        client.request<HRInvoice[]>(`/api/v1/platform/hr/companies/${companyID}/invoices`),
  
      listPayments: (companyID: string | number) =>
        client.request<HRPayment[]>(`/api/v1/platform/hr/companies/${companyID}/payments`),
  
      recordManualPayment: (companyID: string | number, body: any) =>
        client.request(`/api/v1/platform/hr/companies/${companyID}/payments/manual`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
  
      listLocations: (companyID: string | number) =>
        client.request<HRLocation[]>(`/api/v1/platform/hr/companies/${companyID}/locations`),
  
      createLocation: (companyID: string | number, body: any) =>
        client.request<HRLocation>(`/api/v1/platform/hr/companies/${companyID}/locations`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
  
      listCompanyDevices: (companyUUID: string) =>
        client.request<PlatformDevice[]>(`/api/v1/platform/companies/${companyUUID}/devices`),
  
      revokeDevice: (deviceID: string, reason: string) =>
        client.request(`/api/v1/platform/devices/${deviceID}/revoke`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        }),
  
      listCompanyUsers: (companyUUID: string) =>
        client.request<CompanyUserSummary[]>(`/api/v1/platform/identity/companies/${companyUUID}/users`),
  
      updateCompanyUser: (companyUUID: string, userID: string, body: any) =>
        client.request(`/api/v1/platform/identity/companies/${companyUUID}/users/${userID}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
  
      resetOwnerPassword: (companyUUID: string, newPassword: string) =>
        client.request(`/api/v1/platform/identity/companies/${companyUUID}/owner/reset-password`, {
          method: "POST",
          body: JSON.stringify({ new_password: newPassword, must_change_password: true }),
        }),
  
      listPlans: () => client.request<HRPlan[]>("/api/v1/platform/hr/plans"),
      listCoupons: () => client.request<HRCoupon[]>("/api/v1/platform/hr/coupons"),
      createCoupon: (body: any) =>
        client.request<HRCoupon>("/api/v1/platform/hr/coupons", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateCouponStatus: (couponID: string, isActive: boolean) =>
        client.request(`/api/v1/platform/hr/coupons/${couponID}/status`, {
          method: "PATCH",
          body: JSON.stringify({ is_active: isActive }),
        }),
  
      listAdmins: (qs: string) =>
        client.request<{ items: PlatformAdminUser[] }>(`/api/v1/platform/admins?${qs}`),
      listAdminRoles: () =>
        client.request<PlatformAdminRole[]>("/api/v1/platform/admin-roles"),
      createAdmin: (body: any) =>
        client.request("/api/v1/platform/admins", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateAdmin: (id: string, body: any) =>
        client.request(`/api/v1/platform/admins/${id}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
  
      listAuditLogs: (source: "hr" | "auth", qs: string) =>
        client.request<AuditLogRow[] | { items: AuditLogRow[] }>(
          `${source === "hr" ? "/api/v1/platform/hr/audit" : "/api/v1/platform/audit"}?${qs}`
        ),
    };
  }
  
  export type HRApi = ReturnType<typeof createHRApi>;
  export type PlatformApi = ReturnType<typeof createPlatformApi>;