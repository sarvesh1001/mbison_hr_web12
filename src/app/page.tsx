"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { AlertTriangle, Clock, UserCheck, Users } from "lucide-react";
import type { DashboardTodayData } from "@mbison-hr/shared-types";
import { AppShell } from "@/components/AppShell";
import { EChartBox } from "@/components/EChartBox";
import { useHRAuth } from "@/context/HRAuthContext";

export default function DashboardPage() {
  const { api, access, session, forceTokenRefresh, locale } = useHRAuth();
  const [companyName, setCompanyName] = useState("");
  const [siteName, setSiteName] = useState("Head Office");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [dash, setDash] = useState<DashboardTodayData | null>(null);

  const loadDash = useCallback(
    async (dt = date) => {
      if (!access?.hr_activated) return;
      try {
        const d = await api.getTodayDashboard(dt);
        setDash(d);
      } catch {}
    },
    [access?.hr_activated, api, date]
  );

  useEffect(() => {
    void loadDash(date);
  }, [loadDash, date]);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      await api.activateHR({
        company_name: companyName.trim() || "My Company",
        default_site_name: siteName.trim() || "Head Office",
        plan_code: "hr_pro",
        timezone: "Asia/Kolkata",
      });
      await forceTokenRefresh();
      setMsg("Mbison HR Pro activated! Your 14-day free trial is ready.");
    } catch (err: any) {
      setMsg(err?.message || "Activation failed");
    } finally {
      setBusy(false);
    }
  };

  const attendancePieOption = useMemo<EChartsOption | null>(() => {
    if (!dash) return null;
    const data = [
      { name: "Present", value: dash.kpis.present_count },
      { name: "Late", value: dash.kpis.late_count },
      { name: "Half Day", value: dash.kpis.half_day_count },
      { name: "Absent", value: dash.kpis.absent_count },
      { name: "On Leave", value: dash.kpis.on_leave_count },
      { name: "Unmarked", value: dash.kpis.unmarked_count },
    ].filter((x) => x.value > 0);
    if (data.length === 0) return null;
    return {
      tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
      legend: { bottom: 0, type: "scroll" },
      series: [
        {
          type: "pie",
          radius: ["45%", "72%"],
          center: ["50%", "44%"],
          label: { show: false },
          data,
        },
      ],
    };
  }, [dash]);

  const deptBarOption = useMemo<EChartsOption | null>(() => {
    const depts = dash?.department_breakdown ?? [];
    if (depts.length === 0) return null;
    return {
      tooltip: { trigger: "axis" },
      legend: { bottom: 0 },
      grid: { left: 48, right: 16, top: 20, bottom: 48 },
      xAxis: { type: "category", data: depts.map((d) => d.department_name) },
      yAxis: { type: "value" },
      series: [
        {
          name: "Present",
          type: "bar",
          stack: "att",
          itemStyle: { color: "#10b981" },
          data: depts.map((d) => d.present),
        },
        {
          name: "Late",
          type: "bar",
          stack: "att",
          itemStyle: { color: "#f97316" },
          data: depts.map((d) => d.late),
        },
        {
          name: "Absent",
          type: "bar",
          stack: "att",
          itemStyle: { color: "#ef4444" },
          data: depts.map((d) => d.absent),
        },
      ],
    };
  }, [dash]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              {locale === "hi" ? "HR और हाज़िरी डैशबोर्ड" : "HR & Attendance Overview"}
            </h1>
            <p className="text-sm text-slate-500">
              {access?.hr_activated
                ? `${access.plan_code} (${access.subscription_status}) • ${access.role_name}`
                : `Signed in as ${session?.username}`}
            </p>
          </div>
          {access?.hr_activated && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
              <button
                onClick={() => void loadDash()}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold hover:bg-slate-50"
              >
                Refresh
              </button>
              <Link
                href="/reports"
                className="rounded-xl bg-[#49B9DF] hover:bg-[#269BC4] px-4 py-2 text-sm font-bold text-white"
              >
                Open MIS Reports →
              </Link>
            </div>
          )}
        </div>

        {msg && (
          <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-sm font-semibold text-indigo-800">
            {msg}
          </div>
        )}

        {!access?.hr_activated ? (
          <div className="max-w-lg rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div>
              <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                Mbison HR Pro • ₹600/mo • 14-Day Free Trial
              </span>
              <h2 className="text-lg font-extrabold text-slate-900 mt-2">
                Activate HR &amp; Attendance
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Includes unlimited employees, all 5 biometric modes, leave, and payroll.
              </p>
            </div>
            <form onSubmit={handleActivate} className="space-y-3">
              <input
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Company Display Name"
                required
              />
              <input
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                placeholder="Default Site / Factory Name"
                required
              />
              <button
                disabled={busy}
                className="w-full rounded-xl bg-[#49B9DF] hover:bg-[#269BC4] py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {busy ? "Activating..." : "Activate 14-Day Free Trial"}
              </button>
            </form>
          </div>
        ) : dash ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200">
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
                  <span>Active Staff</span>
                  <Users className="w-4 h-4 text-blue-600" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-2">
                  {dash.kpis.total_active_employees}
                </div>
                <Link href="/employees" className="text-xs text-blue-600 font-semibold mt-1 inline-block">
                  Manage employees →
                </Link>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200">
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
                  <span>Present Today</span>
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-extrabold text-emerald-700 mt-2">
                  {dash.kpis.present_count}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {dash.kpis.half_day_count} half-day • {dash.kpis.on_leave_count} on leave
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200">
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
                  <span>Late Arrivals</span>
                  <Clock className="w-4 h-4 text-orange-600" />
                </div>
                <div className="text-2xl font-extrabold text-orange-600 mt-2">
                  {dash.kpis.late_count}
                </div>
                <Link href="/attendance" className="text-xs text-blue-600 font-semibold mt-1 inline-block">
                  Review punches →
                </Link>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200">
                <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
                  <span>Absent / Unmarked</span>
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                </div>
                <div className="text-2xl font-extrabold text-red-600 mt-2">
                  {dash.kpis.absent_count + dash.kpis.unmarked_count}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {dash.kpis.pending_leave_requests} pending leaves • {dash.kpis.offline_devices_count} offline dev
                </div>
              </div>
            </div>

            {(attendancePieOption || deptBarOption) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {attendancePieOption && (
                  <EChartBox
                    title="Today's Workforce Breakdown"
                    option={attendancePieOption}
                    height={280}
                  />
                )}
                {deptBarOption && (
                  <EChartBox
                    title="Department-wise Attendance"
                    option={deptBarOption}
                    height={280}
                  />
                )}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-bold text-slate-900">
                    Absent / Unmarked ({dash.absent_or_unmarked.length})
                  </h2>
                  <Link href="/attendance" className="text-xs font-bold text-blue-600 hover:underline">
                    Mark Roll-Call →
                  </Link>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-sm">
                  {dash.absent_or_unmarked.length === 0 ? (
                    <p className="text-xs text-slate-500">Everyone is accounted for!</p>
                  ) : (
                    dash.absent_or_unmarked.map((p) => (
                      <div key={p.employee_id} className="flex items-center justify-between py-2">
                        <div>
                          <div className="font-bold text-slate-900">{p.full_name}</div>
                          <div className="text-xs text-slate-500">
                            {p.employee_code} • {p.department_name || "No Dept"}
                          </div>
                        </div>
                        <span
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                            p.status === "absent"
                              ? "bg-red-50 text-red-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <h2 className="font-bold text-slate-900">
                  Late Arrivals ({dash.late_employees.length}) &amp; Latest Payroll
                </h2>
                <div className="divide-y divide-slate-100 text-xs max-h-40 overflow-y-auto">
                  {dash.late_employees.length === 0 ? (
                    <p className="text-slate-500">No late arrivals today.</p>
                  ) : (
                    dash.late_employees.map((p) => (
                      <div key={p.employee_id} className="flex justify-between py-2">
                        <span className="font-semibold">
                          {p.full_name} ({p.employee_code})
                        </span>
                        <span className="font-bold text-orange-600">+{p.late_minutes}m</span>
                      </div>
                    ))
                  )}
                </div>

                {dash.latest_payroll_run && (
                  <div className="pt-3 border-t flex items-center justify-between">
                    <div>
                      <div className="text-xs text-slate-500">
                        Latest Payroll: {dash.latest_payroll_run.period_start} →{" "}
                        {dash.latest_payroll_run.period_end}
                      </div>
                      <div className="text-base font-extrabold text-slate-900">
                        ₹{dash.latest_payroll_run.total_net.toFixed(2)} ({dash.latest_payroll_run.status})
                      </div>
                    </div>
                    <Link
                      href="/payroll"
                      className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
                    >
                      Open Payroll →
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="text-sm text-slate-500">Loading dashboard metrics...</div>
        )}
      </div>
    </AppShell>
  );
}