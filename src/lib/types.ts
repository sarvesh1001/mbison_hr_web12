// src/lib/types.ts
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
    permissions: string[];
  }
  
  export interface LoginResponse {
    requires_company_selection?: boolean;
    selection_token?: string;
    companies?: CompanyBrief[];
    tokens?: TokenPair;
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