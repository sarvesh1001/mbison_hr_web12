"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PlatformShell } from "../../components/PlatformShell";
import { usePlatformAuth } from "../../context/PlatformAuthContext";
import {
  hasPlatformPerm,
  type HRCompanyRow,
  PLATFORM_PERMS,
  platformFetch,
} from "../../lib/platformApi";

interface AuthCompanyRow {
  company_id: number;
  company_uuid: string;
  name: string;
  slug: string;
  status: string;
  plan?: string | null;
  owner_user_id?: string | null;
  owner_username?: string | null;
  created_at: string;
}

export default function PlatformCompaniesPage() {
  const { actor } = usePlatformAuth();
  const [hrCompanies, setHrCompanies] = useState<HRCompanyRow[]>([]);
  const [authCompanies, setAuthCompanies] = useState<AuthCompanyRow[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [activatingId, setActivatingId] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [gstin, setGstin] = useState("");
  const [ownerUsername, setOwnerUsername] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerPass, setOwnerPass] = useState("");

  const loadCompanies = useCallback(async () => {
    if (!actor) return;
    setErr("");
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter) qs.set("status", statusFilter);
      qs.set("limit", "50");
      qs.set("offset", "0");

      const authQs = new URLSearchParams();
      if (search.trim()) authQs.set("search", search.trim());

      const [hrRes, authRes] = await Promise.all([
        platformFetch<{ items: HRCompanyRow[]; total: number }>(
          `/api/v1/platform/hr/companies?${qs.toString()}`
        ),
        platformFetch<AuthCompanyRow[]>(
          `/api/v1/platform/identity/companies?${authQs.toString()}`
        ).catch(() => [] as AuthCompanyRow[]),
      ]);

      setHrCompanies(hrRes.items ?? []);
      setTotal(hrRes.total ?? 0);
      setAuthCompanies(Array.isArray(authRes) ? authRes : []);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to load companies");
    }
  }, [actor, search, statusFilter]);

  useEffect(() => {
    void loadCompanies();
  }, [loadCompanies]);

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    setCreating(true);
    try {
      const created = await platformFetch<{
        company_id: number;
        company_uuid: string;
        name: string;
        slug: string;
        owner_user_id: string;
      }>("/api/v1/platform/identity/companies", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim().toLowerCase(),
          gstin: gstin.trim() || undefined,
          contact_name: ownerName.trim(),
          contact_phone: ownerPhone.trim(),
          owner: {
            username: ownerUsername.trim(),
            full_name: ownerName.trim(),
            phone: ownerPhone.trim(),
            password: ownerPass,
          },
        }),
      });

      await platformFetch("/api/v1/platform/hr/companies/provision", {
        method: "POST",
        body: JSON.stringify({
          company_id: created.company_id,
          company_uuid: created.company_uuid,
          owner_user_id: created.owner_user_id,
          company_name: created.name,
          company_slug: created.slug,
          timezone: "Asia/Kolkata",
          default_site_name: "Head Office",
          trial_days: 14,
        }),
      });

      setMsg(
        `Company "${created.name}" (#${created.company_id}) created with 14-day HR Pro trial! Owner "${ownerUsername.trim()}" can log in at /login.`
      );
      setShowCreate(false);
      setName("");
      setSlug("");
      setGstin("");
      setOwnerUsername("");
      setOwnerName("");
      setOwnerPhone("");
      setOwnerPass("");
      await loadCompanies();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to create company");
    } finally {
      setCreating(false);
    }
  };

  const handleActivateHR = async (c: AuthCompanyRow) => {
    if (!c.owner_user_id) {
      setErr(`Company #${c.company_id} has no owner user_id in Auth.`);
      return;
    }
    setActivatingId(c.company_id);
    setErr("");
    setMsg("");
    try {
      await platformFetch("/api/v1/platform/hr/companies/provision", {
        method: "POST",
        body: JSON.stringify({
          company_id: c.company_id,
          company_uuid: c.company_uuid,
          owner_user_id: c.owner_user_id,
          company_name: c.name,
          company_slug: c.slug,
          timezone: "Asia/Kolkata",
          default_site_name: "Head Office",
          trial_days: 14,
        }),
      });
      setMsg(`14-day HR Pro trial activated for "${c.name}" (#${c.company_id}).`);
      await loadCompanies();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to activate HR");
    } finally {
      setActivatingId(null);
    }
  };

  const hrIds = new Set(hrCompanies.map((c) => c.company_id));

  const pendingAuthCompanies = !statusFilter
    ? authCompanies.filter(
        (c) => !hrIds.has(c.company_id) && !c.plan
      )
    : [];
  return (
    <PlatformShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              HR Companies &amp; Factories ({total})
            </h1>
            <p className="text-sm text-slate-500">
              Onboard companies, manage HR Pro (₹600/mo) subscriptions, manual
              UPI payments, and devices
            </p>
          </div>
          {hasPlatformPerm(actor?.permissions, PLATFORM_PERMS.COMPANY_CREATE) && (
            <button
              onClick={() => setShowCreate(true)}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold"
            >
              + Create Company
            </button>
          )}
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
            {msg}
          </div>
        )}
        {err && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
            {err}
          </div>
        )}

        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap gap-3 items-center">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or slug..."
            className="flex-1 min-w-[200px] px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="trial">Trial</option>
            <option value="active">Active</option>
            <option value="past_due">Past Due</option>
            <option value="expired">Expired</option>
          </select>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Company</th>
                <th className="px-4 py-3 text-left">Plan</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Staff / Devices</th>
                <th className="px-4 py-3 text-left">Period End</th>
                <th className="px-4 py-3 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hrCompanies.map((c) => (
                <tr key={c.company_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">
                      #{c.company_id} • {c.name}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {c.slug}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold text-xs uppercase">
                      {c.plan_code}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${
                        c.status === "active"
                          ? "bg-emerald-100 text-emerald-700"
                          : c.status === "trial"
                          ? "bg-blue-100 text-blue-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700">
                    {c.active_employees} staff • {c.active_devices} dev
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {c.current_period_end
                      ? new Date(c.current_period_end).toLocaleDateString()
                      : c.trial_ends_at
                      ? new Date(c.trial_ends_at).toLocaleDateString()
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/platform/companies/${c.company_id}`}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                    >
                      Open →
                    </Link>
                  </td>
                </tr>
              ))}

              {pendingAuthCompanies.map((c) => (
                <tr key={`auth-${c.company_id}`} className="bg-amber-50/40">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">
                      #{c.company_id} • {c.name}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {c.slug}
                      {c.owner_username ? ` • owner: @${c.owner_username}` : ""}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-bold text-xs uppercase">
                      {c.plan || "auth only"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-xs font-bold uppercase">
                      HR Not Activated
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-slate-400">—</td>
                  <td className="px-4 py-3 text-xs text-slate-400">—</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={activatingId === c.company_id}
                      onClick={() => void handleActivateHR(c)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {activatingId === c.company_id
                        ? "Activating..."
                        : "Activate 14d HR Trial"}
                    </button>
                  </td>
                </tr>
              ))}

              {hrCompanies.length === 0 && pendingAuthCompanies.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    No companies found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-slate-950/60 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <form
            onSubmit={handleCreateCompany}
            className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 my-8"
          >
            <h2 className="text-xl font-extrabold text-slate-900">
              Create New Company &amp; Owner
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  Company Name
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!slug) {
                      setSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/^-|-$/g, "")
                      );
                    }
                  }}
                  placeholder="Mbison Test Factory"
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  Slug (unique)
                </label>
                <input
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="mbison-test-factory"
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  GSTIN (optional)
                </label>
                <input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  placeholder="GSTIN"
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="border-t pt-3">
              <div className="text-xs font-extrabold uppercase text-indigo-600 mb-2">
                Owner Account (Logs in at /login)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={ownerUsername}
                  onChange={(e) => setOwnerUsername(e.target.value)}
                  placeholder="Username (e.g. ramesh)"
                  className="border rounded-lg px-3 py-2 text-sm"
                />
                <input
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Full Name"
                  className="border rounded-lg px-3 py-2 text-sm"
                />
                <input
                  required
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  placeholder="Phone (+919876543210)"
                  className="border rounded-lg px-3 py-2 text-sm"
                />
                <input
                  required
                  type="password"
                  value={ownerPass}
                  onChange={(e) => setOwnerPass(e.target.value)}
                  placeholder="Password"
                  className="border rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-3">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 font-bold text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm disabled:opacity-50"
              >
                {creating ? "Creating..." : "Create Company & Start Trial"}
              </button>
            </div>
          </form>
        </div>
      )}
    </PlatformShell>
  );
}