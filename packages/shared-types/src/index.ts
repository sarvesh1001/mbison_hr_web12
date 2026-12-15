export const HR_PERMS = {
    ONBOARDING_MANAGE: "hr.onboarding.manage",
    SETTINGS_VIEW: "hr.settings.view",
    SETTINGS_MANAGE: "hr.settings.manage",
    BILLING_VIEW: "hr.billing.view",
    BILLING_MANAGE: "hr.billing.manage",
    USER_VIEW: "hr.user.view",
    USER_MANAGE: "hr.user.manage",
    LOCATION_VIEW: "hr.location.view",
    LOCATION_MANAGE: "hr.location.manage",
    ORG_MANAGE: "hr.org.manage",
    EMPLOYEE_VIEW: "hr.employee.view",
    EMPLOYEE_CREATE: "hr.employee.create",
    EMPLOYEE_UPDATE: "hr.employee.update",
    EMPLOYEE_EXIT: "hr.employee.exit",
    ATTENDANCE_SELF_PUNCH: "attendance.self.punch",
    ATTENDANCE_TEAM_PUNCH: "attendance.team.punch",
    ATTENDANCE_VIEW: "attendance.view",
    ATTENDANCE_CORRECT: "attendance.correct",
    ATTENDANCE_IMPORT: "attendance.import",
    ATTENDANCE_DEVICE_MANAGE: "attendance.device.manage",
    ATTENDANCE_BIOMETRIC_MANAGE: "attendance.biometric.manage",
    ATTENDANCE_SCHEDULE_MANAGE: "attendance.schedule.manage",
    LEAVE_SELF_APPLY: "leave.self.apply",
    LEAVE_VIEW: "leave.view",
    LEAVE_APPROVE: "leave.approve",
    LEAVE_POLICY_MANAGE: "leave.policy.manage",
    PAYROLL_VIEW: "payroll.view",
    PAYROLL_RUN: "payroll.run",
    PAYROLL_APPROVE: "payroll.approve",
    PAYROLL_PAY: "payroll.pay",
    PAYROLL_COMPONENT_MANAGE: "payroll.component.manage",
    PAYROLL_SALARY_MANAGE: "payroll.salary.manage",
    PAYROLL_LOAN_FINE_MANAGE: "payroll.loan_fine.manage",
    AUDIT_VIEW: "hr.audit.view",
  } as const;
  
  export const PLATFORM_PERMS = {
    COMPANY_VIEW: "platform.company.view",
    COMPANY_CREATE: "platform.company.create",
    ADMIN_USER_VIEW: "platform.admin_user.view",
    ADMIN_USER_MANAGE: "platform.admin_user.manage",
    DEVICE_REVOKE: "platform.device.revoke",
    AUDIT_VIEW: "platform.audit.view",
  } as const;
  
  export interface TokenPair {
    access_token: string;
    refresh_token: string;
    token_type: string;
    expires_in: number;
  }
  
  export interface CompanyBrief {
    company_uuid: string;
    name: string;
    slug: string;
    status: string;
    role_name?: string;
  }
  
  export interface ActorSummary {
    actor_type: string;
    id: string;
    username: string;
    role_name: string;
    company_uuid?: string;
    primary_location_id?: number;
    location_scope?: string;
    permissions: string[];
  }
  
  export interface LoginResponse {
    requires_company_selection?: boolean;
    selection_token?: string;
    companies?: CompanyBrief[];
    tokens?: TokenPair;
    access_token?: string;
    refresh_token?: string;
    actor?: ActorSummary;
  }
  
  export interface AccessSummary {
    hr_activated: boolean;
    subscription_status?: string;
    plan_code?: string;
    has_hr_profile: boolean;
    role_name?: string;
    employee_id?: string;
    permissions: string[];
  }
  
  export interface NotificationItem {
    id: string;
    type: string;
    title: string;
    body: string;
    is_read: boolean;
    created_at: string;
  }
  
  export interface DashboardTodayData {
    kpis: {
      date: string;
      total_active_employees: number;
      present_count: number;
      late_count: number;
      half_day_count: number;
      absent_count: number;
      on_leave_count: number;
      exempt_count: number;
      holiday_weekly_off_count: number;
      unmarked_count: number;
      pending_leave_requests: number;
      offline_devices_count: number;
    };
    department_breakdown: {
      department_name: string;
      total: number;
      present: number;
      late: number;
      half_day: number;
      absent: number;
      on_leave: number;
      exempt: number;
      unmarked: number;
    }[];
    absent_or_unmarked: {
      employee_id: string;
      employee_code: string;
      full_name: string;
      department_name?: string;
      location_name?: string;
      status: string;
    }[];
    late_employees: {
      employee_id: string;
      employee_code: string;
      full_name: string;
      department_name?: string;
      late_minutes: number;
    }[];
    on_leave_employees: {
      employee_id: string;
      employee_code: string;
      full_name: string;
      leave_type_name?: string;
    }[];
    latest_payroll_run?: {
      run_id: string;
      period_start: string;
      period_end: string;
      status: string;
      total_net: number;
    };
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
  
  export interface HRLocation {
    id: number;
    company_id: number;
    name: string;
    code?: string;
    timezone: string;
    address?: string;
    is_default: boolean;
    is_active: boolean;
  }
  
  export interface PlatformDevice {
    id: string;
    device_name?: string;
    platform: string;
    last_seen_at: string;
    revoked_at?: string;
  }
  
  export interface CompanyUserSummary {
    user_id: string;
    username: string;
    full_name: string;
    phone: string;
    is_owner: boolean;
    is_active: boolean;
    last_login?: string;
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

  export interface OrgUnitRow {
    org_unit_id: string;
    parent_id?: string;
    unit_type: string;
    name: string;
    code?: string;
    is_active: boolean;
  }
  
  export interface HRWorkLocation {
    id: number;
    name: string;
    code?: string;
    timezone: string;
    address?: string;
    geofence_radius_m: number;
    is_default: boolean;
    is_active: boolean;
  }
  
  export interface EmployeeRow {
    employee_id: string;
    user_id?: string;
    employee_code: string;
    biometric_code?: string;
    full_name: string;
    has_phone?: boolean;
    email?: string;
    department_id?: string;
    designation_id?: string;
    work_location_id?: number;
    hire_date: string;
    exit_date?: string;
    employment_status: string;
    is_active: boolean;
  }
  
  export interface AttendanceDeviceRow {
    device_id: string;
    source_type: string;
    device_name: string;
    serial_number?: string;
    work_location_id?: number;
    last_seen_at?: string;
  }
  
  export interface ImportJob {
    job_id: string;
    status: "queued" | "processing" | "completed" | "partial" | "failed";
    total_rows: number;
    created_count: number;
    failed_count: number;
    errors?: { row: number; employee_code?: string; error: string }[];
  }