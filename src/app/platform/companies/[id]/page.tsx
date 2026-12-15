"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PlatformShell } from "../../../../components/PlatformShell";
import { usePlatformAuth } from "../../../../context/PlatformAuthContext";
import {
  hasPlatformPerm,
  type HRCompanyRow,
  type HRInvoice,
  type HRPayment,
  type HRSubscription,
  PLATFORM_PERMS,
  type PlatformDevice,
  platformFetch,
} from "../../../../lib/platformApi";

interface CompanyUser {
  user_id: string;
  username: string;
  full_name: string;
  phone: string;
  is_owner: boolean;
  is_active: boolean;
  last_login?: string;
}

interface HRLocation {
  id: number;
  name: string;
  code?: string;
  timezone: string;
  address?: string;
  is_default: boolean;
}

export default function PlatformCompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { actor } = usePlatformAuth();

  const [company, setCompany] = useState<HRCompanyRow | null>(null);
  const [sub, setSub] = useState<HRSubscription | null>(null);
  const [users, setUsers] = useState<CompanyUser[]>([]);
  const [locations, setLocations] = useState<HRLocation[]>([]);
  const [invoices, setInvoices] = useState<HRInvoice[]>([]);
  const [payments, setPayments] = useState<HRPayment[]>([]);
  const [devices, setDevices] = useState<PlatformDevice[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Edit user state
  const [editingUser, setEditingUser] = useState<CompanyUser | null>(null);
  const [editUsername, setEditUsername] = useState("");
  const [editFullName, setEditFullName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [savingUser, setSavingUser] = useState(false);

  // Add location state
  const [locName, setLocName] = useState("");
  const [locCode, setLocCode] = useState("");
  const [locAddress, setLocAddress] = useState("");

  // Manual payment state
  const [payAmt, setPayAmt] = useState("600");
  const [payCycle, setPayCycle] = useState<"monthly" | "yearly">("monthly");
  const [payMethod, setPayMethod] = useState("upi");
  const [payRef, setPayRef] = useState("");
  const [payRenew, setPayRenew] = useState(true);

  const loadAll = useCallback(async () => {
    if (!actor || !id) return;
    setErr("");
    try {
      const overview = await platformFetch<{
        company: HRCompanyRow;
        subscription: HRSubscription | null;
      }>(`/api/v1/platform/hr/companies/${id}`);
      setCompany(overview.company);
      setSub(overview.subscription);

      const [invs, pays, locs] = await Promise.all([
        platformFetch<HRInvoice[]>(`/api/v1/platform/hr/companies/${id}/invoices`).catch(() => []),
        platformFetch<HRPayment[]>(`/api/v1/platform/hr/companies/${id}/payments`).catch(() => []),
        platformFetch<HRLocation[]>(`/api/v1/platform/hr/companies/${id}/locations`).catch(() => []),
      ]);
      setInvoices(invs);
      setPayments(pays);
      setLocations(locs);

      if (overview.company?.company_uuid) {
        const [devs, usrs] = await Promise.all([
          platformFetch<PlatformDevice[]>(
            `/api/v1/platform/companies/${overview.company.company_uuid}/devices`
          ).catch(() => []),
          platformFetch<CompanyUser[]>(
            `/api/v1/platform/identity/companies/${overview.company.company_uuid}/users`
          ).catch(() => []),
        ]);
        setDevices(devs);
        setUsers(usrs);
      }
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to load company");
    }
  }, [actor, id]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const subAction = async (
    action: "extend-trial" | "renew" | "cancel" | "reactivate",
    body: Record<string, unknown> = {}
  ) => {
    setErr("");
    setMsg("");
    try {
      await platformFetch(
        `/api/v1/platform/hr/companies/${id}/subscription/${action}`,
        { method: "POST", body: JSON.stringify(body) }
      );
      setMsg(`Action "${action}" completed.`);
      await loadAll();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : `Failed to ${action}`);
    }
  };

  const handleResetOwnerPassword = async () => {
    if (!company?.company_uuid) return;
    const newPass = prompt("Enter new password for company owner (min 8 chars):");
    if (!newPass) return;
    setErr("");
    setMsg("");
    try {
      await platformFetch(
        `/api/v1/platform/identity/companies/${company.company_uuid}/owner/reset-password`,
        {
          method: "POST",
          body: JSON.stringify({
            new_password: newPass,
            must_change_password: true,
          }),
        }
      );
      setMsg("Owner password reset! User must change password on next login.");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Password reset failed");
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !company?.company_uuid) return;
    setErr("");
    setMsg("");
    setSavingUser(true);
    try {
      let normalizedPhone = editPhone.trim().replace(/\s+/g, "");
      if (/^[6-9]\d{9}$/.test(normalizedPhone)) {
        normalizedPhone = `+91${normalizedPhone}`;
      }
      await platformFetch(
        `/api/v1/platform/identity/companies/${company.company_uuid}/users/${editingUser.user_id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            username: editUsername.trim(),
            full_name: editFullName.trim(),
            phone: normalizedPhone,
          }),
        }
      );
      setMsg(`Updated user "${editUsername.trim()}".`);
      setEditingUser(null);
      await loadAll();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to update user");
    } finally {
      setSavingUser(false);
    }
  };

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await platformFetch(`/api/v1/platform/hr/companies/${id}/locations`, {
        method: "POST",
        body: JSON.stringify({
          name: locName.trim(),
          code: locCode.trim().toUpperCase() || undefined,
          address: locAddress.trim() || undefined,
          timezone: company?.timezone || "Asia/Kolkata",
        }),
      });
      setLocName("");
      setLocCode("");
      setLocAddress("");
      setMsg("Work location added.");
      await loadAll();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to add location");
    }
  };

  const handleManualPay = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await platformFetch(`/api/v1/platform/hr/companies/${id}/payments/manual`, {
        method: "POST",
        body: JSON.stringify({
          amount: Number(payAmt),
          method: payMethod,
          billing_cycle: payCycle,
          reference_number: payRef.trim() || undefined,
          notes: "Recorded via HR Platform Console",
          renew_subscription: payRenew,
        }),
      });
      setPayRef("");
      setMsg("Manual payment recorded.");
      await loadAll();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Manual payment failed");
    }
  };

  const handleRevokeDevice = async (deviceId: string) => {
    const reason = prompt("Reason for revoking device:", "lost or replaced");
    if (!reason) return;
    setErr("");
    try {
      await platformFetch(`/api/v1/platform/devices/${deviceId}/revoke`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      setMsg(`Device ${deviceId} revoked.`);
      await loadAll();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Revoke failed");
    }
  };

  return (
    <PlatformShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/platform"
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold"
            >
              ← Back
            </Link>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                {company ? `#${company.company_id} • ${company.name}` : "Loading..."}
              </h1>
              <div className="text-xs text-slate-500 font-mono">
                {company?.slug} • {company?.company_uuid}
              </div>
            </div>
          </div>

          {company && (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => subAction("extend-trial", { days: 7 })}
                className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                +7d Trial
              </button>
              <button
                onClick={() => subAction("renew", { billing_cycle: "monthly" })}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                Renew 30d
              </button>
              <button
                onClick={() => subAction("renew", { billing_cycle: "yearly" })}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                Renew 1yr
              </button>
              <button
                onClick={() =>
                  subAction("cancel", {
                    immediate: true,
                    reason: "Platform admin suspension",
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold"
              >
                Cancel / Suspend
              </button>
              <button
                onClick={handleResetOwnerPassword}
                className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                Reset Owner Password
              </button>
            </div>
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-slate-900">HR Subscription &amp; Usage</h2>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold uppercase">
                {company?.plan_code} • {company?.status}
              </span>
            </div>
            {company && (
              <div className="grid grid-cols-2 gap-3 text-center pt-1">
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-xs text-slate-500">Active Employees</div>
                  <div className="text-lg font-extrabold">{company.active_employees}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-xs text-slate-500">Active Biometric Devices</div>
                  <div className="text-lg font-extrabold">{company.active_devices}</div>
                </div>
              </div>
            )}
            {sub && (
              <div className="text-xs text-slate-600 space-y-1 pt-2 border-t">
                <div>
                  Cycle: <strong>{sub.billing_cycle}</strong> • Price Locked:{" "}
                  <strong>₹{sub.price_locked_in}</strong>
                </div>
                <div>
                  Period: {new Date(sub.period_start).toLocaleDateString()} →{" "}
                  {new Date(sub.period_end).toLocaleDateString()}
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={handleManualPay}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
          >
            <h2 className="font-bold text-slate-900">Record Manual Payment</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <input
                type="number"
                required
                value={payAmt}
                onChange={(e) => setPayAmt(e.target.value)}
                placeholder="Amount (₹)"
                className="border rounded-lg px-3 py-1.5 text-xs"
              />
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="border rounded-lg px-3 py-1.5 text-xs"
              >
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
              </select>
              <select
                value={payCycle}
                onChange={(e) =>
                  setPayCycle(e.target.value as "monthly" | "yearly")
                }
                className="border rounded-lg px-3 py-1.5 text-xs"
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="UPI / UTR Reference"
                className="flex-1 border rounded-lg px-3 py-1.5 text-xs"
              />
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <input
                  type="checkbox"
                  checked={payRenew}
                  onChange={(e) => setPayRenew(e.target.checked)}
                />
                Renew subscription
              </label>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
              >
                Save Payment
              </button>
            </div>
          </form>
        </div>

        {/* Users & Owner */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-slate-900">
              Users &amp; Owner ({users.length})
            </h2>
            <span className="text-xs text-slate-500">
              Username and phone are globally unique across Mbison Auth.
            </span>
          </div>

          {editingUser && (
            <form
              onSubmit={handleUpdateUser}
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <div className="text-xs font-bold text-slate-800">
                Editing {editingUser.full_name}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  placeholder="Username"
                  className="border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                />
                <input
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  placeholder="Full Name"
                  className="border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                />
                <input
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+919876543210"
                  className="border rounded-lg px-2.5 py-1.5 text-xs bg-white font-mono"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-3 py-1.5 rounded-lg border bg-white text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold disabled:opacity-50"
                >
                  {savingUser ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100 text-sm">
            {users.length === 0 ? (
              <p className="text-slate-500 text-xs">No users found.</p>
            ) : (
              users.map((u) => (
                <div
                  key={u.user_id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {u.full_name}
                      </span>
                      {u.is_owner && (
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[11px] font-bold uppercase">
                          owner
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                          u.is_active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {u.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      @{u.username} • {u.phone || "—"}
                      {u.last_login
                        ? ` • Last login: ${new Date(u.last_login).toLocaleString()}`
                        : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUser(u);
                      setEditUsername(u.username);
                      setEditFullName(u.full_name);
                      setEditPhone(u.phone);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                  >
                    Edit
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Work Locations & Bound Devices */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="font-bold text-slate-900">
              Work Locations / Sites ({locations.length})
            </h2>
            <form onSubmit={handleAddLocation} className="flex flex-wrap gap-2">
              <input
                required
                value={locName}
                onChange={(e) => setLocName(e.target.value)}
                placeholder="Site Name"
                className="border rounded-lg px-2.5 py-1.5 text-xs flex-1"
              />
              <input
                value={locCode}
                onChange={(e) => setLocCode(e.target.value)}
                placeholder="Code"
                className="border rounded-lg px-2.5 py-1.5 text-xs w-20"
              />
              <input
                value={locAddress}
                onChange={(e) => setLocAddress(e.target.value)}
                placeholder="City / Address"
                className="border rounded-lg px-2.5 py-1.5 text-xs w-32"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold"
              >
                + Add
              </button>
            </form>
            <div className="divide-y divide-slate-100 text-xs">
              {locations.map((l) => (
                <div key={l.id} className="py-2 flex justify-between">
                  <div>
                    <span className="font-bold text-slate-900">{l.name}</span>{" "}
                    {l.code && (
                      <span className="text-slate-500 font-mono">({l.code})</span>
                    )}
                  </div>
                  <span className="text-slate-500">
                    {l.address || l.timezone}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-bold text-slate-900">
              Bound User Auth Devices ({devices.length})
            </h2>
            <div className="divide-y divide-slate-100 text-xs">
              {devices.length === 0 ? (
                <p className="text-slate-500">No auth devices bound yet.</p>
              ) : (
                devices.map((d) => (
                  <div
                    key={d.id}
                    className="py-2.5 flex justify-between items-center gap-2"
                  >
                    <div>
                      <div className="font-bold text-slate-800">
                        {d.device_name || d.id} ({d.platform})
                      </div>
                      <div className="text-slate-500">
                        Last seen: {new Date(d.last_seen_at).toLocaleString()}
                      </div>
                    </div>
                    {d.revoked_at ? (
                      <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 font-bold">
                        REVOKED
                      </span>
                    ) : (
                      hasPlatformPerm(
                        actor?.permissions,
                        PLATFORM_PERMS.DEVICE_REVOKE
                      ) && (
                        <button
                          onClick={() => handleRevokeDevice(d.id)}
                          className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 font-bold hover:bg-red-100"
                        >
                          Revoke
                        </button>
                      )
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Invoices & Payments */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-bold text-slate-900">HR Invoices &amp; Payments</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead className="bg-slate-50 border-b uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left">Invoice #</th>
                  <th className="px-3 py-2 text-left">Date</th>
                  <th className="px-3 py-2 text-right">Total (₹)</th>
                  <th className="px-3 py-2 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.invoice_id}>
                    <td className="px-3 py-2 font-bold">{inv.invoice_number}</td>
                    <td className="px-3 py-2 text-slate-500">
                      {new Date(inv.invoice_date).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-2 text-right font-bold">
                      ₹{inv.total}
                    </td>
                    <td className="px-3 py-2 uppercase font-bold">
                      {inv.status}
                    </td>
                  </tr>
                ))}
                {invoices.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3 py-4 text-center text-slate-400"
                    >
                      No invoices yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {payments.length > 0 && (
            <div className="pt-2 border-t text-xs text-slate-600">
              <strong>Recent Payments:</strong>{" "}
              {payments
                .map(
                  (p) =>
                    `₹${p.amount} (${p.method ?? p.gateway ?? "manual"} • ${p.status})`
                )
                .join(" | ")}
            </div>
          )}
        </div>
      </div>
    </PlatformShell>
  );
}