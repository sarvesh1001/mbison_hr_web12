"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useHRAuth } from "@/context/HRAuthContext";

interface OptionDept { org_unit_id: string; name: string; }
interface OptionLoc { id: number; name: string; }
interface OptionEmp { employee_id: string; employee_code: string; full_name: string; }
interface OptionRun { run_id: string; period_start: string; period_end: string; status: string; }

export default function ReportsPage() {
  const { api } = useHRAuth();
  const today = new Date().toISOString().slice(0, 10);
  const thisMonth = today.slice(0, 7);

  const [tab, setTab] = useState<"daily" | "muster" | "person" | "payroll">("daily");
  const [depts, setDepts] = useState<OptionDept[]>([]);
  const [locs, setLocs] = useState<OptionLoc[]>([]);
  const [emps, setEmps] = useState<OptionEmp[]>([]);
  const [runs, setRuns] = useState<OptionRun[]>([]);

  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(thisMonth);
  const [deptID, setDeptID] = useState("");
  const [locID, setLocID] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedEmpID, setSelectedEmpID] = useState("");
  const [selectedRunID, setSelectedRunID] = useState("");

  const [dailyRows, setDailyRows] = useState<any[]>([]);
  const [muster, setMuster] = useState<{ month: string; days_in_month: number; rows: any[] } | null>(null);
  const [personReport, setPersonReport] = useState<any | null>(null);
  const [payrollMIS, setPayrollMIS] = useState<any | null>(null);

  useEffect(() => {
    Promise.all([
      api.listOrgUnits({ unitType: "department" }),
      api.listLocations(false),
      api.listEmployees({ activeOnly: true }),
      api.listPayrollRuns(),
    ])
      .then(([d, l, e, r]) => {
        setDepts(d || []);
        setLocs(l || []);
        setEmps(e || []);
        setRuns(r || []);
        if (e?.length) setSelectedEmpID(e[0].employee_id);
        if (r?.length) setSelectedRunID(r[0].run_id);
      })
      .catch(() => {});
  }, [api]);

  const loadDaily = useCallback(async () => {
    const qs = new URLSearchParams({ date });
    if (deptID) qs.set("department_id", deptID);
    if (locID) qs.set("work_location_id", locID);
    if (statusFilter) qs.set("status", statusFilter);
    setDailyRows((await api.getDailyReport(qs.toString())) || []);
  }, [api, date, deptID, locID, statusFilter]);

  const loadMuster = useCallback(async () => {
    const qs = new URLSearchParams({ month });
    if (deptID) qs.set("department_id", deptID);
    if (locID) qs.set("work_location_id", locID);
    setMuster(await api.getMonthlyMuster(qs.toString()));
  }, [api, month, deptID, locID]);

  const loadPerson = useCallback(async () => {
    if (!selectedEmpID) return;
    setPersonReport(await api.getEmployeeReport(selectedEmpID, month));
  }, [api, selectedEmpID, month]);

  const loadPayrollMIS = useCallback(async () => {
    if (!selectedRunID) return;
    setPayrollMIS(await api.getPayrollReport(selectedRunID));
  }, [api, selectedRunID]);

  useEffect(() => {
    if (tab === "daily") void loadDaily();
    if (tab === "muster") void loadMuster();
    if (tab === "person" && selectedEmpID) void loadPerson();
    if (tab === "payroll" && selectedRunID) void loadPayrollMIS();
  }, [tab, selectedEmpID, selectedRunID, loadDaily, loadMuster, loadPerson, loadPayrollMIS]);

  const downloadCSV = async (path: string, filename: string) => {
    const blob = await api.downloadReportBlob(path);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">
            MIS &amp; Person Reports
          </h1>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["daily", "Daily Attendance MIS"],
                ["muster", "Monthly Muster Roll"],
                ["person", "Person 360° Report"],
                ["payroll", "Payroll Register MIS"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold border ${
                  tab === k
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {tab === "daily" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex flex-wrap gap-2">
                <input
                  type="date"
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
                <select
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                  value={deptID}
                  onChange={(e) => setDeptID(e.target.value)}
                >
                  <option value="">All Departments</option>
                  {depts.map((d) => (
                    <option key={d.org_unit_id} value={d.org_unit_id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <select
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                  value={locID}
                  onChange={(e) => setLocID(e.target.value)}
                >
                  <option value="">All Sites</option>
                  {locs.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
                <select
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="absent">Absent</option>
                  <option value="unmarked">Unmarked</option>
                  <option value="late">Late</option>
                  <option value="present">Present</option>
                  <option value="half_day">Half Day</option>
                  <option value="on_leave">On Leave</option>
                  <option value="exempt">Exempt</option>
                </select>
              </div>
              <button
                onClick={() => {
                  const qs = new URLSearchParams({ date, format: "csv" });
                  if (deptID) qs.set("department_id", deptID);
                  if (locID) qs.set("work_location_id", locID);
                  if (statusFilter) qs.set("status", statusFilter);
                  void downloadCSV(
                    `/api/v1/hr/reports/daily?${qs.toString()}`,
                    `daily_mis_${date}.csv`
                  );
                }}
                className="rounded-xl border border-indigo-600 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
              >
                Export CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="py-2">Code</th>
                    <th>Name</th>
                    <th>Dept / Site</th>
                    <th>Status</th>
                    <th>Worked</th>
                    <th>Late</th>
                    <th>OT</th>
                    <th>Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailyRows.map((r) => (
                    <tr key={r.employee_id}>
                      <td className="py-2 font-bold">{r.employee_code}</td>
                      <td>{r.full_name}</td>
                      <td>
                        {r.department_name || "—"} • {r.location_name || "—"}
                      </td>
                      <td className="capitalize font-semibold">
                        {r.status.replace("_", " ")}
                      </td>
                      <td>{r.worked_minutes}m</td>
                      <td>{r.late_minutes}m</td>
                      <td>{r.overtime_minutes}m</td>
                      <td>{r.payable_fraction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === "muster" && muster && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex flex-wrap gap-2">
                <input
                  type="month"
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                />
                <select
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                  value={deptID}
                  onChange={(e) => setDeptID(e.target.value)}
                >
                  <option value="">All Departments</option>
                  {depts.map((d) => (
                    <option key={d.org_unit_id} value={d.org_unit_id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={() => {
                  const qs = new URLSearchParams({ month, format: "csv" });
                  if (deptID) qs.set("department_id", deptID);
                  if (locID) qs.set("work_location_id", locID);
                  void downloadCSV(
                    `/api/v1/hr/reports/monthly-muster?${qs.toString()}`,
                    `muster_${month}.csv`
                  );
                }}
                className="rounded-xl border border-indigo-600 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
              >
                Export Muster CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-2">Employee</th>
                    {Array.from({ length: muster.days_in_month }, (_, i) => (
                      <th key={i} className="px-1 text-center">
                        {i + 1}
                      </th>
                    ))}
                    <th className="pl-2">Pay</th>
                    <th>Abs</th>
                    <th>OT(h)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {muster.rows.map((r) => (
                    <tr key={r.employee_id}>
                      <td className="py-1.5 pr-2 font-bold whitespace-nowrap">
                        {r.employee_code} • {r.full_name}
                      </td>
                      {r.daily_codes.map((c: string, i: number) => (
                        <td key={i} className="px-1 text-center font-mono">
                          {c}
                        </td>
                      ))}
                      <td className="pl-2 font-bold">
                        {r.payable_days.toFixed(1)}
                      </td>
                      <td className="text-rose-700">{r.absent_days}</td>
                      <td>{r.overtime_hours.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === "person" && (
          <section className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap gap-3">
              <select
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                value={selectedEmpID}
                onChange={(e) => setSelectedEmpID(e.target.value)}
              >
                {emps.map((e) => (
                  <option key={e.employee_id} value={e.employee_id}>
                    {e.employee_code} — {e.full_name}
                  </option>
                ))}
              </select>
              <input
                type="month"
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </div>

            {personReport && (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                  <h2 className="font-bold text-lg">
                    {personReport.profile.full_name} (
                    {personReport.profile.employee_code})
                  </h2>
                  <div className="text-xs text-slate-600 space-y-1">
                    <div>
                      Dept: {personReport.profile.department_name || "—"} •
                      Designation:{" "}
                      {personReport.profile.designation_name || "—"}
                    </div>
                    <div>
                      Site: {personReport.profile.location_name || "—"} • Hired:{" "}
                      {personReport.profile.hire_date}
                    </div>
                    {personReport.monthly_gross != null && (
                      <div>
                        Monthly Gross: <b>INR {personReport.monthly_gross}</b>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-2 pt-2 text-center text-xs">
                    <div className="rounded-xl bg-emerald-50 p-2">
                      <b>{personReport.muster_summary.present_days}</b>
                      <div>Present</div>
                    </div>
                    <div className="rounded-xl bg-rose-50 p-2">
                      <b>{personReport.muster_summary.absent_days}</b>
                      <div>Absent</div>
                    </div>
                    <div className="rounded-xl bg-amber-50 p-2">
                      <b>{personReport.muster_summary.half_days}</b>
                      <div>Half</div>
                    </div>
                    <div className="rounded-xl bg-indigo-50 p-2">
                      <b>
                        {personReport.muster_summary.payable_days.toFixed(1)}
                      </b>
                      <div>Payable</div>
                    </div>
                  </div>
                  <h3 className="font-bold text-sm pt-2">Leave Balances</h3>
                  <div className="text-xs space-y-1">
                    {personReport.leave_balances.map((b: any) => (
                      <div key={b.code} className="flex justify-between">
                        <span>
                          {b.code} — {b.name}
                        </span>
                        <span>
                          Avail: {b.available} / {b.allocated}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                  <h3 className="font-bold">
                    Daily Attendance ({personReport.month})
                  </h3>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {personReport.daily_logs.map((d: any) => (
                      <div key={d.date} className="py-1.5 flex justify-between">
                        <span>{d.date}</span>
                        <span className="capitalize font-semibold">
                          {d.status.replace("_", " ")}
                        </span>
                        <span>
                          {d.worked_minutes}m • Late {d.late_minutes}m • OT{" "}
                          {d.overtime_minutes}m
                        </span>
                      </div>
                    ))}
                  </div>
                  <h3 className="font-bold pt-2">Recent Payslips</h3>
                  <div className="divide-y divide-slate-100 text-xs">
                    {personReport.payslips.map((p: any) => (
                      <div
                        key={p.run_id}
                        className="py-1.5 flex justify-between"
                      >
                        <span>
                          {p.period_start} → {p.period_end} ({p.status})
                        </span>
                        <span className="font-bold">
                          Net INR {p.net_amount.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {tab === "payroll" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                value={selectedRunID}
                onChange={(e) => setSelectedRunID(e.target.value)}
              >
                {runs.map((r) => (
                  <option key={r.run_id} value={r.run_id}>
                    {r.period_start} → {r.period_end} ({r.status})
                  </option>
                ))}
              </select>
              {selectedRunID && (
                <button
                  onClick={() =>
                    void downloadCSV(
                      `/api/v1/hr/reports/payroll?run_id=${encodeURIComponent(
                        selectedRunID
                      )}&format=csv`,
                      "payroll_register.csv"
                    )
                  }
                  className="rounded-xl border border-indigo-600 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
                >
                  Export Payroll CSV
                </button>
              )}
            </div>
            {payrollMIS && (
              <>
                <div className="grid gap-3 md:grid-cols-3 text-xs">
                  {payrollMIS.department_summary.map((d: any) => (
                    <div
                      key={d.department_name}
                      className="rounded-xl bg-slate-50 p-3"
                    >
                      <div className="font-bold text-slate-900">
                        {d.department_name} ({d.employee_count})
                      </div>
                      <div className="text-slate-600 mt-1">
                        Net: <b>INR {d.total_net.toFixed(2)}</b> (Gross:{" "}
                        {d.total_gross.toFixed(2)})
                      </div>
                    </div>
                  ))}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 uppercase text-slate-500">
                      <tr>
                        <th className="py-2">Code</th>
                        <th>Name</th>
                        <th>Department</th>
                        <th>Payable</th>
                        <th>Gross</th>
                        <th>Deductions</th>
                        <th>Net Pay</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payrollMIS.rows.map((r: any) => (
                        <tr key={r.employee_id}>
                          <td className="py-2 font-bold">{r.employee_code}</td>
                          <td>{r.employee_name}</td>
                          <td>{r.department_name}</td>
                          <td>
                            {r.payable_days} / {r.total_days}
                          </td>
                          <td>INR {r.gross_amount.toFixed(2)}</td>
                          <td>INR {r.deductions.toFixed(2)}</td>
                          <td className="font-bold">
                            INR {r.net_amount.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}