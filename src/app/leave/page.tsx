"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useHRAuth } from "@/context/HRAuthContext";

export default function LeavePage() {
  const { api } = useHRAuth();
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [orgUnits, setOrgUnits] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [balances, setBalances] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState("");

  const [code, setCode] = useState("CL");
  const [name, setName] = useState("Casual Leave");
  const [quota, setQuota] = useState(12);
  const [description, setDescription] = useState("");
  const [maxConsec, setMaxConsec] = useState("");
  const [isPaid, setIsPaid] = useState(true);
  const [requiresDoc, setRequiresDoc] = useState(false);
  const [isRestricted, setIsRestricted] = useState(false);

  const [editingType, setEditingType] = useState<any | null>(null);
  const [editCode, setEditCode] = useState("");
  const [editName, setEditName] = useState("");
  const [editQuota, setEditQuota] = useState(12);
  const [editActive, setEditActive] = useState(true);

  const [ruleLeaveTypeID, setRuleLeaveTypeID] = useState("");
  const [ruleScope, setRuleScope] = useState<"designation" | "department" | "company" | "employee">("designation");
  const [ruleTargetID, setRuleTargetID] = useState("");
  const [ruleQuota, setRuleQuota] = useState(6);
  const [ruleEligible, setRuleEligible] = useState(true);
  const [ruleNotes, setRuleNotes] = useState("");

  const [grantEmpID, setGrantEmpID] = useState("");
  const [grantTypeID, setGrantTypeID] = useState("");
  const [grantDays, setGrantDays] = useState(182);
  const [grantNotes, setGrantNotes] = useState("Maternity leave allocation");

  const [empID, setEmpID] = useState("");
  const [leaveTypeID, setLeaveTypeID] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("Personal");
  const [attachmentURL, setAttachmentURL] = useState("");

  const departments = useMemo(() => orgUnits.filter((u) => u.unit_type === "department"), [orgUnits]);
  const designations = useMemo(() => orgUnits.filter((u) => u.unit_type === "designation"), [orgUnits]);

  const loadBalances = useCallback(
    async (targetEmpID: string) => {
      if (!targetEmpID) {
        setBalances([]);
        return;
      }
      try {
        const year = new Date(startDate || Date.now()).getFullYear();
        const b = await api.getLeaveBalances(targetEmpID, year);
        setBalances(b || []);
      } catch {
        setBalances([]);
      }
    },
    [api, startDate]
  );

  const load = useCallback(
    async (filter = statusFilter) => {
      try {
        const [types, rules, emps, units, reqs] = await Promise.all([
          api.listLeaveTypes(true),
          api.listLeavePolicies(),
          api.listEmployees({ activeOnly: true }),
          api.listOrgUnits(),
          api.listLeaveRequests(filter || undefined),
        ]);
        setLeaveTypes(types || []);
        setPolicies(rules || []);
        setEmployees(emps || []);
        setOrgUnits(units || []);
        setRequests(reqs || []);

        const activeTypes = (types || []).filter((t: any) => t.is_active);
        if (activeTypes.length) {
          setRuleLeaveTypeID((p) => p || activeTypes[0].leave_type_id);
          setGrantTypeID((p) => p || activeTypes[0].leave_type_id);
          setLeaveTypeID((p) => p || activeTypes[0].leave_type_id);
        }
        if (emps?.length) {
          setEmpID((p) => p || emps[0].employee_id);
          setGrantEmpID((p) => p || emps[0].employee_id);
        }
      } catch (e: any) {
        setErrMsg(e.message || "Failed to load leave data");
      }
    },
    [api, statusFilter]
  );

  useEffect(() => {
    void load(statusFilter);
  }, [load, statusFilter]);

  useEffect(() => {
    if (empID) void loadBalances(empID);
  }, [empID, loadBalances]);

  const createType = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    try {
      const res = await api.createLeaveType({
        code,
        name,
        description: description || undefined,
        is_paid: isPaid,
        annual_quota: Number(quota),
        requires_document: requiresDoc,
        max_consecutive_days: maxConsec ? Number(maxConsec) : undefined,
        is_restricted: isRestricted,
      });
      await load();
      if (empID) await loadBalances(empID);
      setMsg(`Leave Type "${res.code}" created.`);
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const saveEditType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingType) return;
    try {
      await api.updateLeaveType(editingType.leave_type_id, {
        code: editCode,
        name: editName,
        annual_quota: Number(editQuota),
        is_active: editActive,
      });
      setEditingType(null);
      await load();
      setMsg("Leave Type updated.");
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const savePolicyRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.saveLeavePolicy({
        leave_type_id: ruleLeaveTypeID,
        scope_type: ruleScope,
        department_id: ruleScope === "department" ? ruleTargetID : undefined,
        designation_id: ruleScope === "designation" ? ruleTargetID : undefined,
        employee_id: ruleScope === "employee" ? ruleTargetID : undefined,
        annual_quota: Number(ruleQuota),
        is_eligible: ruleEligible,
        notes: ruleNotes || undefined,
      });
      await load();
      setMsg("Leave policy rule saved.");
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const grantSpecialLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.grantSpecialLeave({
        employee_id: grantEmpID,
        leave_type_id: grantTypeID,
        days: Number(grantDays),
        notes: grantNotes || undefined,
      });
      await load();
      if (empID) await loadBalances(empID);
      setMsg("Special leave granted.");
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const applyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.applyLeave({
        employee_id: empID,
        leave_type_id: leaveTypeID,
        start_date: startDate,
        end_date: endDate,
        reason,
        attachment_url: attachmentURL || undefined,
      });
      setAttachmentURL("");
      await load();
      await loadBalances(empID);
      setMsg("Leave request submitted.");
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const activeLeaveTypes = leaveTypes.filter((t) => t.is_active);

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold text-slate-900">
          Leave Management &amp; Policies
        </h1>
        {msg && <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-sm font-semibold text-indigo-800">{msg}</div>}
        {errMsg && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm font-semibold text-red-700">{errMsg}</div>}

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-lg font-bold">1. Leave Types</h2>
            <form onSubmit={createType} className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <input className="rounded-xl border px-3 py-2 text-sm" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code" required />
                <input className="rounded-xl border px-3 py-2 text-sm" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" required />
                <input type="number" step="0.5" className="rounded-xl border px-3 py-2 text-sm" value={quota} onChange={(e) => setQuota(Number(e.target.value))} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input className="col-span-2 rounded-xl border px-3 py-2 text-sm" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Policy rules" />
                <input type="number" className="rounded-xl border px-3 py-2 text-sm" value={maxConsec} onChange={(e) => setMaxConsec(e.target.value)} placeholder="Max days" />
              </div>
              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-1"><input type="checkbox" checked={isPaid} onChange={(e) => setIsPaid(e.target.checked)} />Paid</label>
                <label className="flex items-center gap-1"><input type="checkbox" checked={requiresDoc} onChange={(e) => setRequiresDoc(e.target.checked)} />Doc req</label>
                <label className="flex items-center gap-1"><input type="checkbox" checked={isRestricted} onChange={(e) => setIsRestricted(e.target.checked)} />Restricted</label>
              </div>
              <button className="w-full rounded-xl bg-[#49B9DF] py-2.5 text-sm font-bold text-white">Create Leave Type</button>
            </form>

            <div className="divide-y divide-slate-100 text-xs">
              {leaveTypes.map((t) => (
                <div key={t.leave_type_id} className="py-2">
                  {editingType?.leave_type_id === t.leave_type_id ? (
                    <form onSubmit={saveEditType} className="flex flex-wrap gap-2 bg-slate-50 p-2 rounded-xl">
                      <input className="w-20 rounded border px-2 py-1" value={editCode} onChange={(e) => setEditCode(e.target.value)} required />
                      <input className="flex-1 rounded border px-2 py-1" value={editName} onChange={(e) => setEditName(e.target.value)} required />
                      <input type="number" className="w-16 rounded border px-2 py-1" value={editQuota} onChange={(e) => setEditQuota(Number(e.target.value))} />
                      <label className="flex items-center gap-1"><input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} />Active</label>
                      <button className="rounded bg-indigo-600 px-2.5 py-1 text-white font-bold">Save</button>
                      <button type="button" onClick={() => setEditingType(null)} className="rounded border px-2 py-1">Cancel</button>
                    </form>
                  ) : (
                    <div className="flex justify-between items-center">
                      <span><b>{t.code}</b> — {t.name} ({t.annual_quota}/yr)</span>
                      <button type="button" onClick={() => { setEditingType(t); setEditCode(t.code); setEditName(t.name); setEditQuota(t.annual_quota); setEditActive(t.is_active); }} className="text-indigo-600 font-bold">Edit</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-lg font-bold">2. Apply Leave</h2>
            <form onSubmit={applyLeave} className="space-y-3">
              <select className="w-full rounded-xl border px-3 py-2 text-sm" value={empID} onChange={(e) => setEmpID(e.target.value)} required>
                {employees.map((e) => <option key={e.employee_id} value={e.employee_id}>{e.employee_code} — {e.full_name}</option>)}
              </select>
              <select className="w-full rounded-xl border px-3 py-2 text-sm" value={leaveTypeID} onChange={(e) => setLeaveTypeID(e.target.value)} required>
                {(balances.length > 0 ? balances : activeLeaveTypes).map((b: any) => (
                  <option key={b.leave_type_id} value={b.leave_type_id}>
                    {"leave_type_code" in b ? `${b.leave_type_code} — ${b.leave_type_name} (Avail: ${b.available})` : `${b.code} — ${b.name}`}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" className="rounded-xl border px-3 py-2 text-sm" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                <input type="date" className="rounded-xl border px-3 py-2 text-sm" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input className="rounded-xl border px-3 py-2 text-sm" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" />
                <input className="rounded-xl border px-3 py-2 text-sm" value={attachmentURL} onChange={(e) => setAttachmentURL(e.target.value)} placeholder="Doc URL (optional)" />
              </div>
              <button className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white">Submit Leave Request</button>
            </form>

            {balances.length > 0 && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                {balances.map((b) => (
                  <div key={b.leave_type_id} className="rounded-xl bg-slate-50 p-2.5 border">
                    <b>{b.leave_type_code}</b>: {b.available} / {b.allocated}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-lg font-bold">3. Scoped Leave Rules</h2>
            <form onSubmit={savePolicyRule} className="grid grid-cols-2 gap-2">
              <select className="rounded-xl border px-3 py-2 text-sm" value={ruleLeaveTypeID} onChange={(e) => setRuleLeaveTypeID(e.target.value)}>
                {activeLeaveTypes.map((t) => <option key={t.leave_type_id} value={t.leave_type_id}>{t.code} — {t.name}</option>)}
              </select>
              <select className="rounded-xl border px-3 py-2 text-sm" value={ruleScope} onChange={(e) => { setRuleScope(e.target.value as any); setRuleTargetID(""); }}>
                <option value="designation">Designation</option>
                <option value="department">Department</option>
                <option value="company">Company</option>
                <option value="employee">Employee</option>
              </select>
              {ruleScope !== "company" && (
                <select className="col-span-2 rounded-xl border px-3 py-2 text-sm" value={ruleTargetID} onChange={(e) => setRuleTargetID(e.target.value)} required>
                  <option value="">Select target...</option>
                  {ruleScope === "designation" && designations.map((d) => <option key={d.org_unit_id} value={d.org_unit_id}>{d.name}</option>)}
                  {ruleScope === "department" && departments.map((d) => <option key={d.org_unit_id} value={d.org_unit_id}>{d.name}</option>)}
                  {ruleScope === "employee" && employees.map((e) => <option key={e.employee_id} value={e.employee_id}>{e.employee_code} — {e.full_name}</option>)}
                </select>
              )}
              <input type="number" step="0.5" className="rounded-xl border px-3 py-2 text-sm" value={ruleQuota} onChange={(e) => setRuleQuota(Number(e.target.value))} />
              <input className="rounded-xl border px-3 py-2 text-sm" value={ruleNotes} onChange={(e) => setRuleNotes(e.target.value)} placeholder="Notes" />
              <label className="col-span-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={ruleEligible} onChange={(e) => setRuleEligible(e.target.checked)} /> Eligible</label>
              <button className="col-span-2 rounded-xl bg-slate-900 py-2 text-sm font-bold text-white">Save Policy Rule</button>
            </form>
            <div className="divide-y divide-slate-100 text-xs">
              {policies.map((p) => (
                <div key={p.rule_id} className="py-2 flex justify-between">
                  <span><b>{p.leave_type_code}</b> ({p.scope_type}) → {p.annual_quota}d</span>
                  <button type="button" onClick={() => void api.deleteLeavePolicy(p.rule_id).then(() => load())} className="text-rose-600 font-bold">Remove</button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-lg font-bold">4. Special Employee Leave Grant</h2>
            <form onSubmit={grantSpecialLeave} className="space-y-2">
              <select className="w-full rounded-xl border px-3 py-2 text-sm" value={grantEmpID} onChange={(e) => setGrantEmpID(e.target.value)}>
                {employees.map((e) => <option key={e.employee_id} value={e.employee_id}>{e.employee_code} — {e.full_name}</option>)}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <select className="col-span-2 rounded-xl border px-3 py-2 text-sm" value={grantTypeID} onChange={(e) => setGrantTypeID(e.target.value)}>
                  {activeLeaveTypes.map((t) => <option key={t.leave_type_id} value={t.leave_type_id}>{t.code} — {t.name}</option>)}
                </select>
                <input type="number" step="0.5" className="rounded-xl border px-3 py-2 text-sm" value={grantDays} onChange={(e) => setGrantDays(Number(e.target.value))} />
              </div>
              <input className="w-full rounded-xl border px-3 py-2 text-sm" value={grantNotes} onChange={(e) => setGrantNotes(e.target.value)} />
              <button className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white">Grant Leave Balance</button>
            </form>
          </section>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-bold">Leave Requests ({requests.length})</h2>
            <select className="rounded-xl border px-3 py-1.5 text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Status</th><th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((req) => (
                  <tr key={req.request_id}>
                    <td className="py-2 font-bold">{req.employee_name || req.employee_id}</td>
                    <td>{req.leave_type_code || req.leave_type_name}</td>
                    <td className="text-xs">{req.start_date} → {req.end_date}</td>
                    <td>{req.total_days}</td>
                    <td className="capitalize font-semibold">{req.status}</td>
                    <td className="text-right space-x-2">
                      {req.status === "pending" && (
                        <>
                          <button onClick={() => void api.reviewLeave(req.request_id, true).then(() => load())} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white">Approve</button>
                          <button onClick={() => void api.reviewLeave(req.request_id, false).then(() => load())} className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white">Reject</button>
                          <button onClick={() => void api.cancelLeave(req.request_id).then(() => load())} className="rounded-lg border px-2.5 py-1 text-xs font-bold">Cancel</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
