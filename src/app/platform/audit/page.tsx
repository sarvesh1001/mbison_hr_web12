"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PlatformShell } from "../../../components/PlatformShell";
import { usePlatformAuth } from "../../../context/PlatformAuthContext";
import { type AuditLogRow, platformFetch } from "../../../lib/platformApi";

type AuditSource = "hr" | "auth";

export default function PlatformAuditPage() {
  const { actor } = usePlatformAuth();
  const [source, setSource] = useState<AuditSource>("hr");
  const [rows, setRows] = useState<AuditLogRow[]>([]);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const loadAll = useCallback(async () => {
    if (!actor) return;
    setErr("");
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: "50", offset: "0" });
      if (search.trim()) qs.set("search", search.trim());
      if (actionFilter.trim()) qs.set("action", actionFilter.trim());
      if (entityFilter.trim()) qs.set("entity_type", entityFilter.trim());

      const base =
        source === "hr" ? "/api/v1/platform/hr/audit" : "/api/v1/platform/audit";

      const res = await platformFetch<
        AuditLogRow[] | { items: AuditLogRow[] }
      >(`${base}?${qs.toString()}`);

      setRows(Array.isArray(res) ? res : res.items ?? []);
      setExpandedId(null);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to load audit log");
    } finally {
      setLoading(false);
    }
  }, [actor, source, search, actionFilter, entityFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  return (
    <PlatformShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Platform Audit Log
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Review HR activity and Auth/Identity platform logs.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSource("hr")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                source === "hr"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700"
              }`}
            >
              HR Logs
            </button>
            <button
              type="button"
              onClick={() => setSource("auth")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                source === "auth"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700"
              }`}
            >
              Auth &amp; Identity Logs
            </button>
          </div>
        </div>

        {err && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
            {err}
          </div>
        )}

        <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, entity, ID..."
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-3">
            <input
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              placeholder="Action (e.g. hr.onboarding.activate)"
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
            />
            <input
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              placeholder="Entity Type (e.g. hr_company)"
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
            />
            <button
              onClick={() => void loadAll()}
              disabled={loading}
              className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-sm font-bold disabled:opacity-50"
            >
              {loading ? "Loading..." : "Refresh"}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-50 border-b uppercase text-slate-500">
              <tr>
                <th className="px-3 py-3 text-left">ID</th>
                <th className="px-3 py-3 text-left">Time</th>
                <th className="px-3 py-3 text-left">Action</th>
                <th className="px-3 py-3 text-left">Entity</th>
                <th className="px-3 py-3 text-left">Company</th>
                <th className="px-3 py-3 text-left">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const expanded = expandedId === r.id;
                return (
                  <React.Fragment key={r.id}>
                    <tr className={expanded ? "bg-indigo-50/40" : ""}>
                      <td className="px-3 py-3 font-mono">{r.id}</td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {new Date(r.created_at).toLocaleString()}
                      </td>
                      <td className="px-3 py-3 font-bold text-indigo-700">
                        {r.action}
                      </td>
                      <td className="px-3 py-3">
                        {r.entity_type} {r.entity_id ? `(${r.entity_id})` : ""}
                      </td>
                      <td className="px-3 py-3">
                        {r.company_id ?? "Platform"}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          onClick={() =>
                            setExpandedId(expanded ? null : r.id)
                          }
                          className="px-2.5 py-1 rounded border border-indigo-200 text-indigo-700 font-bold"
                        >
                          {expanded ? "Hide ▲" : "View ▼"}
                        </button>
                      </td>
                    </tr>
                    {expanded && (
                      <tr>
                        <td colSpan={6} className="p-4 bg-slate-50">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <pre className="bg-white border rounded-lg p-3 overflow-x-auto max-h-80">
                              {r.before_json
                                ? JSON.stringify(r.before_json, null, 2)
                                : "No before_json"}
                            </pre>
                            <pre className="bg-white border rounded-lg p-3 overflow-x-auto max-h-80">
                              {r.after_json
                                ? JSON.stringify(r.after_json, null, 2)
                                : "No after_json"}
                            </pre>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-8 text-center text-slate-400"
                  >
                    No audit records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </PlatformShell>
  );
}