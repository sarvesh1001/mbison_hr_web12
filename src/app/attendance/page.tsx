"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useHRAuth } from "@/context/HRAuthContext";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function StatusBadge({ status, dirty }: { status: string; dirty?: boolean }) {
  const styles: Record<string, string> = {
    present: "bg-emerald-100 text-emerald-800",
    absent: "bg-rose-100 text-rose-800",
    half_day: "bg-amber-100 text-amber-800",
    late: "bg-orange-100 text-orange-800",
    on_leave: "bg-sky-100 text-sky-800",
    holiday: "bg-purple-100 text-purple-800",
    weekly_off: "bg-slate-100 text-slate-700",
    incomplete: "bg-yellow-100 text-yellow-800",
    exempt: "bg-violet-100 text-violet-800",
    unmarked: "bg-slate-100 text-slate-500",
  };
  const labelMap: Record<string, string> = {
    present: "😊 Present",
    absent: "🔴 Absent",
    half_day: "🌓 Half Day",
    late: "⏰ Late",
    exempt: "⚡ Exempt",
    unmarked: "Unmarked",
    on_leave: "On Leave",
    holiday: "Holiday",
    weekly_off: "Weekly Off",
    incomplete: "Incomplete",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        styles[status] || "bg-slate-100 text-slate-700"
      }`}
    >
      {labelMap[status] || status.replace(/_/g, " ")}
      {dirty ? " *" : ""}
    </span>
  );
}

const inputCls =
  "w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-sm focus:border-indigo-500 focus:outline-none";

export default function AttendancePage() {
  const { api } = useHRAuth();
  const today = new Date().toISOString().slice(0, 10);

  const [tab, setTab] = useState<"rollcall" | "shifts" | "policies" | "import">("rollcall");
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);

  const [rosterDate, setRosterDate] = useState(today);
  const [rosterDeptID, setRosterDeptID] = useState("");
  const [rosterLocID, setRosterLocID] = useState("");
  const [roster, setRoster] = useState<any[]>([]);
  const [draftMarks, setDraftMarks] = useState<Record<string, { status: string; notes: string }>>({});
  const [savingRoster, setSavingRoster] = useState(false);

  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [summaries, setSummaries] = useState<any[]>([]);

  const [editingShift, setEditingShift] = useState<any | null>(null);
  const [shiftName, setShiftName] = useState("General Shift");
  const [shiftStart, setShiftStart] = useState("09:30:00");
  const [shiftEnd, setShiftEnd] = useState("18:30:00");
  const [shiftOvernight, setShiftOvernight] = useState(false);
  const [shiftBreakMins, setShiftBreakMins] = useState("60");
  const [shiftExpectedMins, setShiftExpectedMins] = useState("480");
  const [shiftGraceLate, setShiftGraceLate] = useState("15");
  const [shiftEarlyExit, setShiftEarlyExit] = useState("10");
  const [shiftHalfDayMins, setShiftHalfDayMins] = useState("240");
  const [shiftFullDayMins, setShiftFullDayMins] = useState("420");
  const [shiftAllowOT, setShiftAllowOT] = useState(true);
  const [shiftOTThreshold, setShiftOTThreshold] = useState("30");
  const [shiftMaxOT, setShiftMaxOT] = useState("");
  const [shiftWeeklyOff, setShiftWeeklyOff] = useState<number[]>([0]);
  const [shiftIsDefault, setShiftIsDefault] = useState(false);

  const [holidayDate, setHolidayDate] = useState(today);
  const [holidayName, setHolidayName] = useState("");
  const [holidayIsPaid, setHolidayIsPaid] = useState(true);

  const [policyScope, setPolicyScope] = useState<"company" | "department" | "designation" | "employee">("employee");
  const [policyTarget, setPolicyTarget] = useState("");
  const [policyAttRequired, setPolicyAttRequired] = useState(true);
  const [policyShiftID, setPolicyShiftID] = useState("");
  const [policyAllowedLate, setPolicyAllowedLate] = useState("");
  const [policyEarlyExit, setPolicyEarlyExit] = useState("");
  const [policyAllowOT, setPolicyAllowOT] = useState<"" | "yes" | "no">("");
  const [policyOTThreshold, setPolicyOTThreshold] = useState("");
  const [policyMaxOT, setPolicyMaxOT] = useState("");
  const [policySingleLateMax, setPolicySingleLateMax] = useState("");
  const [policyWeeklyOff, setPolicyWeeklyOff] = useState<number[]>([]);
  const [policyNotes, setPolicyNotes] = useState("");

  const [effEmpID, setEffEmpID] = useState("");
  const [effDate, setEffDate] = useState(today);
  const [effConfig, setEffConfig] = useState<any | null>(null);
  const [effLoading, setEffLoading] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [corrEmpID, setCorrEmpID] = useState("");
  const [corrType, setCorrType] = useState("check_in");
  const [corrTime, setCorrTime] = useState(`${today}T09:30:00Z`);
  const [corrReason, setCorrReason] = useState("Manual admin fix");

  const [delFrom, setDelFrom] = useState(today);
  const [delTo, setDelTo] = useState(today);
  const [delEmpID, setDelEmpID] = useState("");
  const [delLoading, setDelLoading] = useState(false);

  const loadRefs = useCallback(async () => {
    try {
      const [units, desigs, locs, emps, sh, hols, pols] = await Promise.all([
        api.listOrgUnits({ unitType: "department" }),
        api.listOrgUnits({ unitType: "designation" }).catch(() => []),
        api.listLocations(false).catch(() => []),
        api.listEmployees({ activeOnly: true }),
        api.listShifts(),
        api.listHolidays(),
        api.listAttendancePolicies(),
      ]);
      setDepartments(units || []);
      setDesignations(desigs || []);
      setLocations(locs || []);
      setEmployees(emps || []);
      setShifts(sh || []);
      setHolidays(hols || []);
      setPolicies(pols || []);
      if (emps?.length) {
        setCorrEmpID((p) => p || emps[0].employee_id);
        setEffEmpID((p) => p || emps[0].employee_id);
      }
    } catch (e: any) {
      setErrMsg(e.message || "Failed to load reference data");
    }
  }, [api]);

  const loadRoster = useCallback(
    async (dt = rosterDate, dept = rosterDeptID, loc = rosterLocID) => {
      try {
        const items = await api.listRoster({
          date: dt,
          department_id: dept || undefined,
          work_location_id: loc || undefined,
        });
        setRoster(items || []);
        setDraftMarks({});
      } catch (e: any) {
        setErrMsg(e.message);
      }
    },
    [api, rosterDate, rosterDeptID, rosterLocID]
  );

  const loadSummaries = useCallback(async () => {
    try {
      const s = await api.listSummaries({
        from,
        to,
        department_id: rosterDeptID || undefined,
        work_location_id: rosterLocID || undefined,
      });
      setSummaries(s || []);
    } catch (e: any) {
      setErrMsg(e.message);
    }
  }, [api, from, to, rosterDeptID, rosterLocID]);

  useEffect(() => {
    void loadRefs();
    void loadSummaries();
  }, [loadRefs, loadSummaries]);

  useEffect(() => {
    void loadRoster(rosterDate, rosterDeptID, rosterLocID);
  }, [loadRoster, rosterDate, rosterDeptID, rosterLocID]);

  const setEmployeeDraft = (empID: string, status: string, notes?: string) => {
    setDraftMarks((prev) => ({
      ...prev,
      [empID]: { status, notes: notes ?? prev[empID]?.notes ?? "" },
    }));
  };

  const markAllUnmarked = () => {
    const next = { ...draftMarks };
    for (const r of roster) {
      if (r.is_payroll_locked || next[r.employee_id] || r.status !== "unmarked") continue;
      next[r.employee_id] = { status: r.attendance_required ? "present" : "exempt", notes: "" };
    }
    setDraftMarks(next);
  };

  const saveRosterMarks = async () => {
    const entries = Object.entries(draftMarks).map(([employee_id, v]) => ({
      employee_id,
      status: v.status,
      notes: v.notes,
    }));
    if (entries.length === 0) return;
    setSavingRoster(true);
    setMsg("");
    setErrMsg("");
    try {
      const res = await api.manualMarkAttendance({ date: rosterDate, finalize: true, entries });
      setMsg(`Saved manual attendance for ${res.marked} employee(s) on ${rosterDate}.`);
      await Promise.all([loadRoster(), loadSummaries()]);
    } catch (e: any) {
      setErrMsg(e.message);
    } finally {
      setSavingRoster(false);
    }
  };

  const resolvePeriod = async (finalize: boolean) => {
    setMsg("");
    setErrMsg("");
    try {
      const res = await api.resolvePeriod(from, to, finalize);
      setMsg(`Resolved ${res.resolved_summaries} daily summaries.`);
      await Promise.all([loadRoster(), loadSummaries()]);
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const rosterCounts = useMemo(() => {
    let present = 0, absent = 0, half = 0, exempt = 0, unmarked = 0;
    for (const r of roster) {
      const st = draftMarks[r.employee_id]?.status || r.status;
      if (st === "present" || st === "late") present++;
      else if (st === "absent") absent++;
      else if (st === "half_day") half++;
      else if (st === "exempt") exempt++;
      else if (st === "unmarked") unmarked++;
    }
    return { present, absent, half, exempt, unmarked };
  }, [roster, draftMarks]);

  const saveShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    try {
      const payload: any = {
        name: shiftName,
        start_time: shiftStart,
        end_time: shiftEnd,
        is_overnight: shiftOvernight,
        break_minutes: Number(shiftBreakMins || 0),
        expected_minutes: Number(shiftExpectedMins || 0),
        grace_late_minutes: Number(shiftGraceLate || 0),
        early_exit_grace_mins: Number(shiftEarlyExit || 0),
        half_day_min_minutes: Number(shiftHalfDayMins || 0),
        full_day_min_minutes: Number(shiftFullDayMins || 0),
        allow_overtime: shiftAllowOT,
        overtime_threshold_mins: Number(shiftOTThreshold || 0),
        weekly_off_days: shiftWeeklyOff,
        is_default: shiftIsDefault,
      };
      if (shiftMaxOT === "") {
        if (editingShift) payload.clear_max_overtime = true;
      } else {
        payload.max_overtime_mins_per_day = Number(shiftMaxOT);
      }

      if (editingShift) {
        await api.updateShift(editingShift.shift_id, payload);
        setMsg("Shift updated.");
      } else {
        await api.createShift(payload);
        setMsg("Shift created.");
      }
      setEditingShift(null);
      await loadRefs();
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const addHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    try {
      await api.createHoliday({
        holiday_date: holidayDate,
        name: holidayName.trim(),
        is_paid: holidayIsPaid,
      });
      setMsg(`Holiday "${holidayName}" added.`);
      setHolidayName("");
      await loadRefs();
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const savePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    const payload: any = {
      scope_type: policyScope,
      attendance_required: policyAttRequired,
    };
    if (policyScope === "department") payload.department_id = policyTarget;
    if (policyScope === "designation") payload.designation_id = policyTarget;
    if (policyScope === "employee") payload.employee_id = policyTarget;
    if (policyShiftID) payload.shift_id = policyShiftID;
    if (policyAllowedLate !== "") payload.allowed_late_minutes = Number(policyAllowedLate);
    if (policyEarlyExit !== "") payload.early_exit_grace_mins = Number(policyEarlyExit);
    if (policyAllowOT !== "") payload.allow_overtime = policyAllowOT === "yes";
    if (policyOTThreshold !== "") payload.overtime_threshold_mins = Number(policyOTThreshold);
    if (policyMaxOT !== "") payload.max_overtime_mins_per_day = Number(policyMaxOT);
    if (policySingleLateMax !== "") payload.single_late_max_mins = Number(policySingleLateMax);
    if (policyWeeklyOff.length > 0) payload.weekly_off_days = policyWeeklyOff;
    if (policyNotes.trim()) payload.notes = policyNotes.trim();
    try {
      await api.saveAttendancePolicy(payload);
      setMsg("Attendance policy saved.");
      await loadRefs();
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const uploadFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setMsg("");
    setErrMsg("");
    try {
      const res = await api.importAttendanceFile(file);
      setMsg(`File imported: ${res.imported} new, ${res.duplicates} duplicates, ${res.failed} failed (total ${res.total})`);
      setFile(null);
      await Promise.all([loadRoster(), loadSummaries()]);
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const addCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    try {
      await api.addAttendanceCorrection({
        employee_id: corrEmpID,
        event_type: corrType,
        event_time: corrTime,
        reason: corrReason,
      });
      setMsg("Correction punch added & day resolved!");
      await Promise.all([loadRoster(), loadSummaries()]);
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const deletePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirm(`Delete unlocked attendance from ${delFrom} to ${delTo}?`)) return;
    setDelLoading(true);
    setMsg("");
    setErrMsg("");
    try {
      const res = await api.deleteAttendancePeriod({
        from: delFrom,
        to: delTo,
        employee_id: delEmpID || undefined,
      });
      setMsg(`Deleted ${res.events_deleted} events and ${res.summaries_deleted} summaries.`);
      await Promise.all([loadRoster(), loadSummaries()]);
    } catch (e: any) {
      setErrMsg(e.message);
    } finally {
      setDelLoading(false);
    }
  };

  const pendingChangesCount = Object.keys(draftMarks).length;

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Attendance Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Roll-call, shift templates, hierarchical attendance policies, imports, and corrections.
          </p>
        </div>

        {msg && <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-sm font-semibold text-indigo-800">{msg}</div>}
        {errMsg && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm font-semibold text-red-700">{errMsg}</div>}

        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-200/60 p-1.5 md:grid-cols-4">
          {(
            [
              ["rollcall", "Roll-Call & Summaries"],
              ["shifts", "Shifts & Holidays"],
              ["policies", "Attendance Policies"],
              ["import", "File Import & Corrections"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                tab === id ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:bg-white/60"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "rollcall" && (
          <>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">Manual Attendance Roll-Call</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <input type="date" className="rounded-xl border px-2.5 py-1.5 text-sm" value={rosterDate} onChange={(e) => setRosterDate(e.target.value)} />
                  <select className="rounded-xl border px-2.5 py-1.5 text-sm" value={rosterDeptID} onChange={(e) => setRosterDeptID(e.target.value)}>
                    <option value="">All Departments</option>
                    {departments.map((d) => <option key={d.org_unit_id} value={d.org_unit_id}>{d.name}</option>)}
                  </select>
                  <select className="rounded-xl border px-2.5 py-1.5 text-sm" value={rosterLocID} onChange={(e) => setRosterLocID(e.target.value)}>
                    <option value="">All Sites</option>
                    {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                  <button type="button" onClick={markAllUnmarked} className="rounded-xl border border-emerald-600 px-3 py-1.5 text-xs font-bold text-emerald-700">
                    Mark Unmarked
                  </button>
                  <button
                    type="button"
                    disabled={savingRoster || pendingChangesCount === 0}
                    onClick={saveRosterMarks}
                    className="rounded-xl bg-[#49B9DF] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    Save ({pendingChangesCount})
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700">Present: {rosterCounts.present}</span>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-700">Half: {rosterCounts.half}</span>
                <span className="rounded-full bg-rose-50 px-2.5 py-1 font-bold text-rose-700">Absent: {rosterCounts.absent}</span>
                <span className="rounded-full bg-violet-50 px-2.5 py-1 font-bold text-violet-700">Exempt: {rosterCounts.exempt}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 font-bold text-slate-600">Unmarked: {rosterCounts.unmarked}</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2">Employee</th>
                      <th>Dept / Site</th>
                      <th>Punches</th>
                      <th>Status</th>
                      <th>Mark</th>
                      <th>Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {roster.map((r) => {
                      const draft = draftMarks[r.employee_id];
                      const effectiveStatus = draft?.status || r.status;
                      return (
                        <tr key={r.employee_id} className={draft ? "bg-indigo-50/40" : ""}>
                          <td className="py-2.5 font-bold text-slate-900">
                            {r.full_name}
                            <div className="text-xs font-normal text-slate-500">{r.employee_code}</div>
                          </td>
                          <td className="text-xs text-slate-600">{r.department_name || "—"}</td>
                          <td className="text-xs">{r.punch_count}</td>
                          <td><StatusBadge status={effectiveStatus} dirty={Boolean(draft)} /></td>
                          <td>
                            {r.is_payroll_locked ? (
                              <span className="text-xs text-slate-400">Locked</span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {(["present", "half_day", "absent", "late"] as const).map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => setEmployeeDraft(r.employee_id, st)}
                                    className={`rounded-lg border px-2 py-1 text-xs font-bold ${
                                      effectiveStatus === st ? "bg-slate-900 text-white border-slate-900" : "bg-slate-50 text-slate-700"
                                    }`}
                                  >
                                    {st.replace("_", " ")}
                                  </button>
                                ))}
                              </div>
                            )}
                          </td>
                          <td>
                            <input
                              className="w-32 rounded-lg border px-2 py-1 text-xs"
                              value={draft?.notes ?? r.notes ?? ""}
                              onChange={(e) => setEmployeeDraft(r.employee_id, effectiveStatus === "unmarked" ? "present" : effectiveStatus, e.target.value)}
                              placeholder="Note"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">Daily Summaries</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <input type="date" className="rounded-xl border px-3 py-1.5 text-sm" value={from} onChange={(e) => setFrom(e.target.value)} />
                  <input type="date" className="rounded-xl border px-3 py-1.5 text-sm" value={to} onChange={(e) => setTo(e.target.value)} />
                  <button onClick={() => void loadSummaries()} className="rounded-xl border px-3 py-1.5 text-sm font-bold">Refresh</button>
                  <button onClick={() => void resolvePeriod(false)} className="rounded-xl bg-indigo-600 px-4 py-1.5 text-sm font-bold text-white">Resolve</button>
                  <button onClick={() => void resolvePeriod(true)} className="rounded-xl bg-emerald-600 px-4 py-1.5 text-sm font-bold text-white">Resolve &amp; Finalize</button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b uppercase text-slate-500">
                    <tr>
                      <th className="py-2">Date</th><th>Employee</th><th>Status</th><th>Worked</th><th>Late</th><th>OT</th><th>Payable</th><th>Locked</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summaries.map((s) => (
                      <tr key={s.summary_id}>
                        <td className="py-2">{s.attendance_date}</td>
                        <td className="font-bold">{s.employee_name || s.employee_id}</td>
                        <td><StatusBadge status={s.status} /></td>
                        <td>{s.worked_minutes}m</td>
                        <td>{s.late_minutes}m</td>
                        <td>{s.overtime_minutes}m</td>
                        <td>{s.payable_fraction}</td>
                        <td>{s.is_payroll_locked ? "Yes" : "No"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {tab === "shifts" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <form onSubmit={saveShift} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">{editingShift ? `Edit Shift: ${editingShift.name}` : "Create Shift"}</h2>
                {editingShift && <button type="button" onClick={() => setEditingShift(null)} className="text-xs underline">Cancel</button>}
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <input className={`col-span-2 ${inputCls}`} value={shiftName} onChange={(e) => setShiftName(e.target.value)} required placeholder="Shift Name" />
                <input type="time" step="1" className={inputCls} value={shiftStart} onChange={(e) => setShiftStart(e.target.value)} required />
                <input type="time" step="1" className={inputCls} value={shiftEnd} onChange={(e) => setShiftEnd(e.target.value)} required />
                <label className="col-span-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={shiftOvernight} onChange={(e) => setShiftOvernight(e.target.checked)} /> Overnight</label>
                <label className="col-span-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={shiftIsDefault} onChange={(e) => setShiftIsDefault(e.target.checked)} /> Default Shift</label>
                <input type="number" className={inputCls} value={shiftBreakMins} onChange={(e) => setShiftBreakMins(e.target.value)} placeholder="Break mins" />
                <input type="number" className={inputCls} value={shiftExpectedMins} onChange={(e) => setShiftExpectedMins(e.target.value)} placeholder="Expected mins" />
                <input type="number" className={inputCls} value={shiftGraceLate} onChange={(e) => setShiftGraceLate(e.target.value)} placeholder="Grace late" />
                <input type="number" className={inputCls} value={shiftEarlyExit} onChange={(e) => setShiftEarlyExit(e.target.value)} placeholder="Early exit" />
                <input type="number" className={inputCls} value={shiftHalfDayMins} onChange={(e) => setShiftHalfDayMins(e.target.value)} placeholder="Half day mins" />
                <input type="number" className={inputCls} value={shiftFullDayMins} onChange={(e) => setShiftFullDayMins(e.target.value)} placeholder="Full day mins" />
                <input type="number" className={inputCls} value={shiftOTThreshold} onChange={(e) => setShiftOTThreshold(e.target.value)} placeholder="OT threshold" />
                <input type="number" className={inputCls} value={shiftMaxOT} onChange={(e) => setShiftMaxOT(e.target.value)} placeholder="Max OT" />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((l, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setShiftWeeklyOff((p) => (p.includes(idx) ? p.filter((x) => x !== idx) : [...p, idx]))}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${shiftWeeklyOff.includes(idx) ? "bg-indigo-600 text-white" : ""}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <button className="w-full rounded-xl bg-slate-900 py-2 text-sm font-bold text-white">
                {editingShift ? "Update Shift" : "Save Shift"}
              </button>
            </form>

            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 text-xs">
                <h3 className="font-bold text-sm">Existing Shifts</h3>
                {shifts.map((s) => (
                  <div key={s.shift_id} className="flex justify-between rounded-lg bg-slate-50 p-2">
                    <span><b>{s.name}</b> ({s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)})</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingShift(s);
                        setShiftName(s.name);
                        setShiftStart(s.start_time);
                        setShiftEnd(s.end_time);
                        setShiftOvernight(s.is_overnight);
                        setShiftWeeklyOff(s.weekly_off_days || [0]);
                        setShiftIsDefault(s.is_default);
                      }}
                      className="text-indigo-600 font-bold"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={addHoliday} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 text-xs">
                <h3 className="font-bold text-sm">Holidays</h3>
                <input type="date" className={inputCls} value={holidayDate} onChange={(e) => setHolidayDate(e.target.value)} required />
                <input className={inputCls} placeholder="Holiday name" value={holidayName} onChange={(e) => setHolidayName(e.target.value)} required />
                <label className="flex items-center gap-2"><input type="checkbox" checked={holidayIsPaid} onChange={(e) => setHolidayIsPaid(e.target.checked)} /> Paid</label>
                <button className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white">Add Holiday</button>
                <div className="pt-2 space-y-1">
                  {holidays.map((h) => (
                    <div key={h.holiday_id} className="flex justify-between bg-slate-50 p-2 rounded-lg">
                      <span>{h.holiday_date} • {h.name}</span>
                      <button type="button" onClick={() => void api.deleteHoliday(h.holiday_id).then(loadRefs)} className="text-rose-600 font-bold">Delete</button>
                    </div>
                  ))}
                </div>
              </form>
            </div>
          </div>
        )}

        {tab === "policies" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <form onSubmit={savePolicy} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold">Attendance Policy Override</h2>
              <div className="grid grid-cols-2 gap-3">
                <select className={inputCls} value={policyScope} onChange={(e) => { setPolicyScope(e.target.value as any); setPolicyTarget(""); }}>
                  <option value="company">Company</option>
                  <option value="department">Department</option>
                  <option value="designation">Designation</option>
                  <option value="employee">Employee</option>
                </select>
                {policyScope !== "company" && (
                  <select className={inputCls} value={policyTarget} onChange={(e) => setPolicyTarget(e.target.value)} required>
                    <option value="">Select target…</option>
                    {policyScope === "department" && departments.map((d) => <option key={d.org_unit_id} value={d.org_unit_id}>{d.name}</option>)}
                    {policyScope === "designation" && designations.map((d) => <option key={d.org_unit_id} value={d.org_unit_id}>{d.name}</option>)}
                    {policyScope === "employee" && employees.map((e) => <option key={e.employee_id} value={e.employee_id}>{e.employee_code} — {e.full_name}</option>)}
                  </select>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={policyAttRequired} onChange={(e) => setPolicyAttRequired(e.target.checked)} />
                Attendance Required (uncheck for Exempt)
              </label>
              <select className={inputCls} value={policyShiftID} onChange={(e) => setPolicyShiftID(e.target.value)}>
                <option value="">Inherit Shift</option>
                {shifts.map((s) => <option key={s.shift_id} value={s.shift_id}>{s.name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" className={inputCls} value={policyAllowedLate} onChange={(e) => setPolicyAllowedLate(e.target.value)} placeholder="Allowed late mins" />
                <input type="number" className={inputCls} value={policyEarlyExit} onChange={(e) => setPolicyEarlyExit(e.target.value)} placeholder="Early exit mins" />
                <select className={inputCls} value={policyAllowOT} onChange={(e) => setPolicyAllowOT(e.target.value as any)}>
                  <option value="">OT: Inherit</option><option value="yes">OT: Yes</option><option value="no">OT: No</option>
                </select>
                <input type="number" className={inputCls} value={policyOTThreshold} onChange={(e) => setPolicyOTThreshold(e.target.value)} placeholder="OT threshold" />
                <input type="number" className={inputCls} value={policyMaxOT} onChange={(e) => setPolicyMaxOT(e.target.value)} placeholder="Max daily OT" />
                <input type="number" className={inputCls} value={policySingleLateMax} onChange={(e) => setPolicySingleLateMax(e.target.value)} placeholder="Late > X => Half Day" />
              </div>
              <button className="w-full rounded-xl bg-[#49B9DF] py-2.5 text-sm font-bold text-white">Save Policy</button>
            </form>

            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 text-xs">
                <h3 className="font-bold text-sm">Active Policies ({policies.length})</h3>
                {policies.map((p) => (
                  <div key={p.policy_id} className="flex justify-between rounded-lg bg-slate-50 p-2">
                    <span><b>{p.scope_type}</b>: {p.department_name || p.designation_name || p.employee_name || "Company"} ({p.attendance_required ? "Required" : "Exempt"})</span>
                    <button type="button" onClick={() => void api.deleteAttendancePolicy(p.policy_id).then(loadRefs)} className="text-rose-600 font-bold">Delete</button>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 text-xs">
                <h3 className="font-bold text-sm">Effective Policy Checker</h3>
                <select className={inputCls} value={effEmpID} onChange={(e) => setEffEmpID(e.target.value)}>
                  {employees.map((e) => <option key={e.employee_id} value={e.employee_id}>{e.employee_code} — {e.full_name}</option>)}
                </select>
                <input type="date" className={inputCls} value={effDate} onChange={(e) => setEffDate(e.target.value)} />
                <button
                  type="button"
                  disabled={effLoading}
                  onClick={async () => {
                    setEffLoading(true);
                    try {
                      setEffConfig(await api.getEffectiveAttendancePolicy(effEmpID, effDate));
                    } finally {
                      setEffLoading(false);
                    }
                  }}
                  className="w-full rounded-xl bg-slate-900 py-2 text-xs font-bold text-white"
                >
                  {effLoading ? "Checking..." : "Show Effective Rules"}
                </button>
                {effConfig && (
                  <pre className="rounded-xl bg-slate-50 p-3 text-[11px] overflow-x-auto">
                    {JSON.stringify(effConfig, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === "import" && (
          <div className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              <form onSubmit={uploadFile} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-lg font-bold">Method 5: Upload .dat / .csv</h2>
                <input type="file" accept=".dat,.txt,.csv" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-xs" />
                <button disabled={!file} className="w-full rounded-xl bg-[#49B9DF] py-2.5 text-sm font-bold text-white disabled:opacity-50">
                  Upload &amp; Import
                </button>
              </form>

              <form onSubmit={addCorrection} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-lg font-bold">Manual Correction Punch</h2>
                <select className={inputCls} value={corrEmpID} onChange={(e) => setCorrEmpID(e.target.value)} required>
                  {employees.map((e) => <option key={e.employee_id} value={e.employee_id}>{e.employee_code} — {e.full_name}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select className={inputCls} value={corrType} onChange={(e) => setCorrType(e.target.value)}>
                    <option value="check_in">Check In</option><option value="check_out">Check Out</option>
                  </select>
                  <input type="datetime-local" step="1" className={inputCls} value={corrTime.replace("Z", "")} onChange={(e) => setCorrTime(`${e.target.value}Z`)} />
                </div>
                <input className={inputCls} value={corrReason} onChange={(e) => setCorrReason(e.target.value)} placeholder="Reason" />
                <button className="w-full rounded-xl bg-amber-600 py-2.5 text-sm font-bold text-white">Add Correction</button>
              </form>
            </div>

            <form onSubmit={deletePeriod} className="rounded-2xl border-2 border-rose-200 bg-white p-5 space-y-3">
              <h2 className="text-lg font-bold text-rose-900">Delete Attendance (Period)</h2>
              <div className="grid gap-3 md:grid-cols-3">
                <input type="date" className={inputCls} value={delFrom} onChange={(e) => setDelFrom(e.target.value)} required />
                <input type="date" className={inputCls} value={delTo} onChange={(e) => setDelTo(e.target.value)} required />
                <select className={inputCls} value={delEmpID} onChange={(e) => setDelEmpID(e.target.value)}>
                  <option value="">ALL Employees</option>
                  {employees.map((e) => <option key={e.employee_id} value={e.employee_id}>{e.employee_code} — {e.full_name}</option>)}
                </select>
              </div>
              <button disabled={delLoading} className="rounded-xl bg-rose-600 px-5 py-2 text-sm font-bold text-white">
                {delLoading ? "Deleting..." : "Delete Attendance Period"}
              </button>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
