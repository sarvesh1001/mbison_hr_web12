"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PlatformShell } from "../../../components/PlatformShell";
import { usePlatformAuth } from "../../../context/PlatformAuthContext";
import {
  hasPlatformPerm,
  PLATFORM_PERMS,
  type PlatformAdminRole,
  type PlatformAdminUser,
  platformFetch,
} from "../../../lib/platformApi";

type StatusFilter = "all" | "active" | "inactive";

export default function PlatformAdminsPage() {
  const { actor } = usePlatformAuth();
  const [admins, setAdmins] = useState<PlatformAdminUser[]>([]);
  const [roles, setRoles] = useState<PlatformAdminRole[]>([]);

  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [roleFilter, setRoleFilter] = useState("");

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [updatingAdminId, setUpdatingAdminId] = useState<string | null>(null);

  const canManageAdmins = hasPlatformPerm(
    actor?.permissions,
    PLATFORM_PERMS.ADMIN_USER_MANAGE
  );
  const canViewAdmins = hasPlatformPerm(
    actor?.permissions,
    PLATFORM_PERMS.ADMIN_USER_VIEW
  );

  const loadAll = useCallback(async () => {
    if (!actor) return;
    setLoading(true);
    setErr("");
    try {
      const qs = new URLSearchParams({ limit: "100", offset: "0" });
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter !== "all") {
        qs.set("is_active", statusFilter === "active" ? "true" : "false");
      }
      if (roleFilter) qs.set("role_id", roleFilter);

      const [adminRes, roleRes] = await Promise.all([
        platformFetch<{ items: PlatformAdminUser[] }>(
          `/api/v1/platform/admins?${qs.toString()}`
        ),
        platformFetch<PlatformAdminRole[]>("/api/v1/platform/admin-roles"),
      ]);
      setAdmins(adminRes.items ?? []);
      setRoles(roleRes ?? []);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to load admins");
    } finally {
      setLoading(false);
    }
  }, [actor, search, statusFilter, roleFilter]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadAll(), search.trim() ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [loadAll, search]);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    if (!roleId) {
      setErr("Please select an admin role.");
      return;
    }
    setCreating(true);
    try {
      await platformFetch("/api/v1/platform/admins", {
        method: "POST",
        body: JSON.stringify({
          username: username.trim(),
          full_name: fullName.trim(),
          phone: phone.trim(),
          password,
          admin_role_id: roleId,
        }),
      });
      setUsername("");
      setFullName("");
      setPhone("");
      setPassword("");
      setRoleId("");
      setMsg("Platform admin created successfully.");
      await loadAll();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to create admin");
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (admin: PlatformAdminUser) => {
    if (admin.role.name === "super_admin") return;
    const next = !admin.is_active;
    if (
      !window.confirm(
        `Are you sure you want to ${next ? "activate" : "deactivate"} ${admin.full_name}?`
      )
    )
      return;

    setUpdatingAdminId(admin.id);
    setErr("");
    setMsg("");
    try {
      await platformFetch(`/api/v1/platform/admins/${admin.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: next }),
      });
      setMsg(`${admin.full_name} ${next ? "activated" : "deactivated"}.`);
      await loadAll();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to update admin");
    } finally {
      setUpdatingAdminId(null);
    }
  };

  if (actor && !canViewAdmins) {
    return (
      <PlatformShell>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700">
          You do not have permission to view platform administrators.
        </div>
      </PlatformShell>
    );
  }

  return (
    <PlatformShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Platform Admins &amp; Roles
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage platform administrator accounts, access and roles.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        {msg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
            {msg}
          </div>
        )}
        {err && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
            {err}
          </div>
        )}

        {canManageAdmins && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="font-bold text-slate-900 mb-3">
              Create Platform Admin
            </h2>
            <form
              onSubmit={handleCreateAdmin}
              className="flex flex-wrap items-end gap-3"
            >
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                className="w-36 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+9198..."
                className="w-36 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-36 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                required
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
                className="min-w-36 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Role...</option>
                {roles
                  .filter((r) => r.name !== "super_admin")
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </select>
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {creating ? "Creating..." : "+ Add Admin"}
              </button>
            </form>
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or username..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">All Accounts</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Roles</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Username / Phone</th>
                <th className="px-4 py-3 text-left">Role</th>
                <th className="px-4 py-3 text-left">Created</th>
                <th className="px-4 py-3 text-right">Status</th>
                {canManageAdmins && <th className="px-4 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {admins.map((admin) => (
                <tr key={admin.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {admin.full_name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <div>{admin.username}</div>
                    <div className="text-xs text-slate-400">
                      {admin.phone ?? "—"}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold capitalize">
                      {admin.role.name.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(admin.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        admin.is_active
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {admin.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  {canManageAdmins && (
                    <td className="px-4 py-3 text-right">
                      {admin.role.name === "super_admin" ? (
                        <span className="text-xs font-semibold text-slate-400">
                          Protected
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleToggleStatus(admin)}
                          disabled={updatingAdminId !== null}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                            admin.is_active
                              ? "bg-red-50 text-red-700"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {admin.is_active ? "Deactivate" : "Activate"}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </PlatformShell>
  );
}