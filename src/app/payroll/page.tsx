"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useHRAuth } from "@/context/HRAuthContext";

export default function PayrollPage() {
  const { api } = useHRAuth();
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
  const defaultPeriodStart = `${y}-${m}-01`;

  const [tab, setTab] = useState<"runs" | "salaries" | "rules" | "fines_loans">("runs");
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [payrollComponents, setPayrollComponents] = useState<any[]>([]);
  const [salaries, setSalaries] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [unassigned, setUnassigned] = useState<any[]>([]);
  const [runs, setRuns] = useState<any[]>([]);
  const [selectedRun, setSelectedRun] = useState<any | null>(null);
  const [runItems, setRunItems] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  const [fines, setFines] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);

  const salaryFormRef = useRef<HTMLFormElement | null>(null);
  const [salaryScope, setSalaryScope] = useState<"employee" | "designation" | "department" | "company">("employee");
  const [salaryTargetID, setSalaryTargetID] = useState("");
  const [salaryTemplateName, setSalaryTemplateName] = useState("");
  const [salaryEffectiveFrom, setSalaryEffectiveFrom] = useState(defaultPeriodStart);
  const [salaryComponents, setSalaryComponents] = useState<{ code: string; amount: number }[]>([
    { code: "BASIC", amount: 0 },
    { code: "HRA", amount: 0 },
  ]);
  const [salaryPF, setSalaryPF] = useState(true);
  const [salaryESI, setSalaryESI] = useState(false);
  const [salaryPT, setSalaryPT] = useState(true);

  const [newCompCode, setNewCompCode] = useState("");
  const [newCompType, setNewCompType] = useState<"earning" | "deduction" | "employer_contribution">("earning");
  const [newCompDesc, setNewCompDesc] = useState("");
  const [newCompTaxable, setNewCompTaxable] = useState(true);

  const [periodStart, setPeriodStart] = useState(defaultPeriodStart);
  const [periodEnd, setPeriodEnd] = useState(`${y}-${m}-${String(lastDay).padStart(2, "0")}`);

  const [ruleType, setRuleType] = useState("overtime");
  const [ruleCode, setRuleCode] = useState("OT_PAY");
  const [calcType, setCalcType] = useState("multiplier");
  const [basedOn, setBasedOn] = useState("hourly");
  const [threshMins, setThreshMins] = useState(30);
  const [ruleVal, setRuleVal] = useState(1.5);

  const [fineEmpID, setFineEmpID] = useState("");
  const [fineDate, setFineDate] = useState(now.toISOString().slice(0, 10));
  const [fineAmount, setFineAmount] = useState(500);
  const [fineReason, setFineReason] = useState("");

  const [loanEmpID, setLoanEmpID] = useState("");
  const [loanPrincipal, setLoanPrincipal] = useState(10000);
  const [loanEMI, setLoanEMI] = useState(2000);
  const [loanTotalEMIs, setLoanTotalEMIs] = useState(5);

  const selectRun = useCallback(
    async (r: any) => {
      setSelectedRun(r);
      try {
        setRunItems((await api.listPayrollRunItems(r.run_id)) || []);
      } catch {
        setRunItems([]);
      }
    },
    [api]
  );

  const loadAll = useCallback(async () => {
    try {
      const [emps, depts, desigs, sals, tmpls, unass, rns, rls, fns, lns, comps] =
        await Promise.all([
          api.listEmployees({ activeOnly: true }),
          api.listOrgUnits({ unitType: "department" }).catch(() => []),
          api.listOrgUnits({ unitType: "designation" }).catch(() => []),
          api.listSalaryStructures(),
          api.listSalaryTemplates().catch(() => []),
          api.listUnassignedSalaries().catch(() => []),
          api.listPayrollRuns(),
          api.listPayrollRules(),
          api.listFines(),
          api.listLoans(),
          api.listPayrollComponents().catch(() => []),
        ]);
      setEmployees(emps || []);
      setDepartments(depts || []);
      setDesignations(desigs || []);
      setSalaries(sals || []);
      setTemplates(tmpls || []);
      setUnassigned(unass || []);
      setRuns(rns || []);
      setRules(rls || []);
      setFines(fns || []);
      setLoans(lns || []);
      setPayrollComponents(comps || []);
      if (emps?.length) {
        setFineEmpID((p) => p || emps[0].employee_id);
        setLoanEmpID((p) => p || emps[0].employee_id);
      }
      if (rns?.length) {
        setSelectedRun((prev: any) => {
          const target = prev ? rns.find((x: any) => x.run_id === prev.run_id) || rns[0] : rns[0];
          void selectRun(target);
          return target;
        });
      }
    } catch (e: any) {
      setErrMsg(e.message);
    }
  }, [api, selectRun]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const totalGross = useMemo(
    () => salaryComponents.reduce((s, c) => s + (Number(c.amount) || 0), 0),
    [salaryComponents]
  );

  const handleAssignSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    const clean = salaryComponents
      .map((c) => ({ code: c.code.trim().toUpperCase(), amount: Number(c.amount) || 0 }))
      .filter((c) => c.code && c.amount > 0);
    try {
      if (salaryScope === "employee") {
        await api.saveSalaryStructure({
          employee_id: salaryTargetID,
          effective_from: salaryEffectiveFrom,
          monthly_gross: totalGross,
          components: clean,
          pf_enabled: salaryPF,
          esi_enabled: salaryESI,
          pt_enabled: salaryPT,
        });
      } else {
        await api.saveSalaryTemplate({
          scope_type: salaryScope,
          department_id: salaryScope === "department" ? salaryTargetID : undefined,
          designation_id: salaryScope === "designation" ? salaryTargetID : undefined,
          name: salaryTemplateName.trim() || `Default ${salaryScope}`,
          monthly_gross: totalGross,
          components: clean,
          pf_enabled: salaryPF,
          esi_enabled: salaryESI,
          pt_enabled: salaryPT,
        });
      }
      setMsg("Salary saved!");
      await loadAll();
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const openPayslipPDF = async (runID: string, employeeID: string) => {
    try {
      const blob = await api.getPayslipPdf(runID, employeeID);
      window.open(URL.createObjectURL(blob), "_blank", "noopener,noreferrer");
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const activeTemplates = templates.filter((t) => t.is_active);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">
            Payroll &amp; Payslips
          </h1>
          <div className="flex flex-wrap gap-2">
            {(["runs", "salaries", "rules", "fines_loans"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold border ${
                  tab === t ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                {t === "runs" ? "Payroll Runs" : t === "salaries" ? "Salary Structures" : t === "rules" ? "OT / Late Rules" : "Fines & Loans"}
              </button>
            ))}
          </div>
        </div>

        {msg && <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-sm font-semibold text-indigo-800">{msg}</div>}
        {errMsg && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm font-semibold text-red-700">{errMsg}</div>}

        {tab === "runs" && (
          <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-3">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await api.createPayrollRun(periodStart, periodEnd);
                    setSelectedRun(res);
                    await loadAll();
                    setMsg("Payroll draft run created.");
                  } catch (err: any) {
                    setErrMsg(err.message);
                  }
                }}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <h2 className="font-bold">Create Payroll Run</h2>
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" className="rounded-xl border px-3 py-2 text-sm" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
                  <input type="date" className="rounded-xl border px-3 py-2 text-sm" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
                </div>
                <button className="w-full rounded-xl bg-[#49B9DF] py-2.5 text-sm font-bold text-white">Create Draft Run</button>
              </form>

              <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex justify-between mb-3">
                  <h2 className="font-bold">Payroll Runs ({runs.length})</h2>
                  <button onClick={() => void loadAll()} className="text-xs font-bold text-indigo-600">Refresh</button>
                </div>
                <div className="divide-y divide-slate-100 text-sm">
                  {runs.map((r) => (
                    <div key={r.run_id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <button onClick={() => void selectRun(r)} className="text-left">
                        <div className="font-bold">{r.period_start} → {r.period_end}</div>
                        <div className="text-xs text-slate-500">Status: <b className="uppercase">{r.status}</b> • Net: INR {r.total_net.toFixed(2)}</div>
                      </button>
                      <div className="flex flex-wrap gap-1.5">
                        {(r.status === "draft" || r.status === "calculated" || r.status === "failed") && (
                          <button onClick={() => void api.payrollRunAction(r.run_id, "execute").then(() => setTimeout(loadAll, 2000))} className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white">Execute</button>
                        )}
                        {r.status === "calculated" && (
                          <button onClick={() => void api.payrollRunAction(r.run_id, "approve").then(loadAll)} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white">Approve &amp; Lock</button>
                        )}
                        {r.status === "approved" && (
                          <button onClick={() => void api.payrollRunAction(r.run_id, "mark-paid").then(loadAll)} className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-bold text-white">Mark Paid</button>
                        )}
                        {r.status !== "approved" && r.status !== "paid" && (
                          <button onClick={() => confirm("Delete run?") && void api.deletePayrollRun(r.run_id).then(loadAll)} className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700">Delete</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {selectedRun && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="font-bold mb-3">Run Breakdown ({selectedRun.period_start} → {selectedRun.period_end})</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-slate-500">
                      <tr><th className="py-2">Employee</th><th>Days</th><th>Gross</th><th>Deductions</th><th>Net Pay</th><th className="text-right">Payslip</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {runItems.map((it) => (
                        <tr key={it.item_id}>
                          <td className="py-2 font-bold">{it.employee_name} ({it.employee_code})</td>
                          <td>{it.payable_days} / {it.total_days}</td>
                          <td>INR {it.gross_amount.toFixed(2)}</td>
                          <td>INR {it.deductions.toFixed(2)}</td>
                          <td className="font-bold">INR {it.net_amount.toFixed(2)}</td>
                          <td className="text-right">
                            <button onClick={() => void openPayslipPDF(selectedRun.run_id, it.employee_id)} className="rounded-lg border border-indigo-600 px-2.5 py-1 text-xs font-bold text-indigo-700">PDF Payslip</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "salaries" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <form ref={salaryFormRef} onSubmit={handleAssignSalary} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-bold">Assign Salary</h2>
              <select className="w-full rounded-xl border px-3 py-2 text-sm" value={salaryScope} onChange={(e) => { setSalaryScope(e.target.value as any); setSalaryTargetID(""); }}>
                <option value="employee">Specific Employee</option>
                <option value="designation">Designation</option>
                <option value="department">Department</option>
                <option value="company">Company Default</option>
              </select>
              {salaryScope !== "company" && (
                <select className="w-full rounded-xl border px-3 py-2 text-sm" value={salaryTargetID} onChange={(e) => setSalaryTargetID(e.target.value)} required>
                  <option value="">Select…</option>
                  {salaryScope === "employee" && employees.map((e) => <option key={e.employee_id} value={e.employee_id}>{e.employee_code} — {e.full_name}</option>)}
                  {salaryScope === "designation" && designations.map((d) => <option key={d.org_unit_id} value={d.org_unit_id}>{d.name}</option>)}
                  {salaryScope === "department" && departments.map((d) => <option key={d.org_unit_id} value={d.org_unit_id}>{d.name}</option>)}
                </select>
              )}
              {salaryScope === "employee" ? (
                <input type="date" className="w-full rounded-xl border px-3 py-2 text-sm" value={salaryEffectiveFrom} onChange={(e) => setSalaryEffectiveFrom(e.target.value)} />
              ) : (
                <input className="w-full rounded-xl border px-3 py-2 text-sm" value={salaryTemplateName} onChange={(e) => setSalaryTemplateName(e.target.value)} placeholder="Template Name" />
              )}
              <div className="rounded-xl bg-slate-50 p-3 space-y-2 border">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold uppercase text-slate-600">Components (Total: INR {totalGross})</span>
                  <button type="button" onClick={() => setSalaryComponents((p) => [...p, { code: "", amount: 0 }])} className="text-xs font-bold text-indigo-600">+ Add</button>
                </div>
                {salaryComponents.map((c, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input className="w-28 rounded-lg border px-2 py-1 text-xs uppercase font-mono" value={c.code} onChange={(e) => setSalaryComponents((p) => p.map((x, i) => (i === idx ? { ...x, code: e.target.value.toUpperCase() } : x)))} />
                    <input type="number" className="flex-1 rounded-lg border px-2 py-1 text-xs" value={c.amount || ""} onChange={(e) => setSalaryComponents((p) => p.map((x, i) => (i === idx ? { ...x, amount: Number(e.target.value) } : x)))} />
                    <button type="button" onClick={() => setSalaryComponents((p) => p.filter((_, i) => i !== idx))} className="text-rose-600 font-bold px-2">✕</button>
                  </div>
                ))}
              </div>
              <div className="flex gap-4 text-xs">
                <label className="flex items-center gap-1"><input type="checkbox" checked={salaryPF} onChange={(e) => setSalaryPF(e.target.checked)} />PF</label>
                <label className="flex items-center gap-1"><input type="checkbox" checked={salaryESI} onChange={(e) => setSalaryESI(e.target.checked)} />ESI</label>
                <label className="flex items-center gap-1"><input type="checkbox" checked={salaryPT} onChange={(e) => setSalaryPT(e.target.checked)} />PT</label>
              </div>
              <button className="w-full rounded-xl bg-[#49B9DF] py-2.5 text-sm font-bold text-white">Save Salary</button>
            </form>

            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.createPayrollComponent({
                    component_code: newCompCode.trim().toUpperCase(),
                    component_type: newCompType,
                    description: newCompDesc.trim(),
                    is_taxable: newCompTaxable,
                  });
                  setNewCompCode("");
                  setNewCompDesc("");
                  await loadAll();
                }}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2"
              >
                <h3 className="font-bold">Custom Components ({payrollComponents.length})</h3>
                <div className="grid grid-cols-2 gap-2">
                  <input className="rounded-xl border px-2.5 py-1.5 text-xs uppercase font-mono" value={newCompCode} onChange={(e) => setNewCompCode(e.target.value.toUpperCase())} placeholder="CODE" required />
                  <select className="rounded-xl border px-2.5 py-1.5 text-xs" value={newCompType} onChange={(e) => setNewCompType(e.target.value as any)}>
                    <option value="earning">Earning</option><option value="deduction">Deduction</option><option value="employer_contribution">Employer</option>
                  </select>
                </div>
                <input className="w-full rounded-xl border px-2.5 py-1.5 text-xs" value={newCompDesc} onChange={(e) => setNewCompDesc(e.target.value)} placeholder="Description" required />
                <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={newCompTaxable} onChange={(e) => setNewCompTaxable(e.target.checked)} />Taxable</label>
                <button className="w-full rounded-xl bg-slate-900 py-2 text-xs font-bold text-white">Create Component</button>
              </form>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 text-xs space-y-2">
                <h3 className="font-bold text-amber-900">Unassigned Employees ({unassigned.length})</h3>
                {unassigned.map((u) => (
                  <div key={u.employee_id} className="flex justify-between bg-white p-2 rounded-lg">
                    <span>{u.full_name} ({u.employee_code})</span>
                    <button type="button" onClick={() => { setSalaryScope("employee"); setSalaryTargetID(u.employee_id); }} className="font-bold text-indigo-600">Assign</button>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2">
                <h3 className="font-bold text-sm">Active Salaries ({salaries.length}) &amp; Templates ({activeTemplates.length})</h3>
                {salaries.map((s) => (
                  <div key={s.salary_id} className="flex justify-between py-1 border-b">
                    <span>{s.employee_name} ({s.employee_code})</span><b>INR {s.monthly_gross}</b>
                  </div>
                ))}
                {activeTemplates.map((t) => (
                  <div key={t.template_id} className="flex justify-between py-1">
                    <span>{t.name} ({t.scope_type}) • INR {t.monthly_gross}</span>
                    <button onClick={() => void api.deleteSalaryTemplate(t.template_id).then(loadAll)} className="text-rose-600 font-bold">Delete</button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "rules" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.createPayrollRule({
                  rule_type: ruleType,
                  component_code: ruleCode,
                  calculation_type: calcType,
                  based_on: basedOn,
                  threshold_mins: Number(threshMins),
                  value: Number(ruleVal),
                });
                await loadAll();
                setMsg("Payroll rule added.");
              }}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <h2 className="font-bold">Add OT / Late Rule</h2>
              <div className="grid grid-cols-2 gap-2">
                <select className="rounded-xl border px-3 py-2 text-sm" value={ruleType} onChange={(e) => setRuleType(e.target.value)}>
                  <option value="overtime">Overtime</option><option value="late">Late Deduction</option>
                </select>
                <input className="rounded-xl border px-3 py-2 text-sm" value={ruleCode} onChange={(e) => setRuleCode(e.target.value)} />
                <select className="rounded-xl border px-3 py-2 text-sm" value={calcType} onChange={(e) => setCalcType(e.target.value)}>
                  <option value="multiplier">Multiplier</option><option value="percentage">Percentage</option><option value="flat">Flat</option>
                </select>
                <select className="rounded-xl border px-3 py-2 text-sm" value={basedOn} onChange={(e) => setBasedOn(e.target.value)}>
                  <option value="hourly">Hourly</option><option value="daily">Daily</option>
                </select>
                <input type="number" className="rounded-xl border px-3 py-2 text-sm" value={threshMins} onChange={(e) => setThreshMins(Number(e.target.value))} />
                <input type="number" step="0.1" className="rounded-xl border px-3 py-2 text-sm" value={ruleVal} onChange={(e) => setRuleVal(Number(e.target.value))} />
              </div>
              <button className="w-full rounded-xl bg-[#49B9DF] py-2.5 text-sm font-bold text-white">Save Rule</button>
            </form>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2">
              <h2 className="font-bold text-sm">Active Rules ({rules.length})</h2>
              {rules.map((r) => (
                <div key={r.rule_id} className="py-1.5 border-b">
                  <b className="uppercase">{r.rule_type}</b> ({r.component_code}) • {r.calculation_type} {r.value} on {r.based_on} after {r.threshold_mins}m
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "fines_loans" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.createFine({ employee_id: fineEmpID, fine_date: fineDate, amount: Number(fineAmount), reason: fineReason });
                setFineReason("");
                await loadAll();
              }}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <h2 className="font-bold">Record Employee Fine</h2>
              <select className="w-full rounded-xl border px-3 py-2 text-sm" value={fineEmpID} onChange={(e) => setFineEmpID(e.target.value)}>
                {employees.map((e) => <option key={e.employee_id} value={e.employee_id}>{e.employee_code} — {e.full_name}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" className="rounded-xl border px-3 py-2 text-sm" value={fineDate} onChange={(e) => setFineDate(e.target.value)} />
                <input type="number" className="rounded-xl border px-3 py-2 text-sm" value={fineAmount} onChange={(e) => setFineAmount(Number(e.target.value))} />
              </div>
              <input className="w-full rounded-xl border px-3 py-2 text-sm" value={fineReason} onChange={(e) => setFineReason(e.target.value)} placeholder="Reason" />
              <button className="w-full rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white">Save Fine</button>
              <div className="text-xs divide-y">
                {fines.map((f) => <div key={f.fine_id} className="py-1.5 flex justify-between"><span>{f.employee_name} ({f.fine_date})</span><span>INR {f.amount} • {f.is_processed ? "Deducted" : "Pending"}</span></div>)}
              </div>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.createLoan({ employee_id: loanEmpID, principal: Number(loanPrincipal), emi_amount: Number(loanEMI), total_emis: Number(loanTotalEMIs) });
                await loadAll();
              }}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <h2 className="font-bold">Issue Employee Loan / Advance</h2>
              <select className="w-full rounded-xl border px-3 py-2 text-sm" value={loanEmpID} onChange={(e) => setLoanEmpID(e.target.value)}>
                {employees.map((e) => <option key={e.employee_id} value={e.employee_id}>{e.employee_code} — {e.full_name}</option>)}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" className="rounded-xl border px-3 py-2 text-sm" value={loanPrincipal} onChange={(e) => setLoanPrincipal(Number(e.target.value))} />
                <input type="number" className="rounded-xl border px-3 py-2 text-sm" value={loanEMI} onChange={(e) => setLoanEMI(Number(e.target.value))} />
                <input type="number" className="rounded-xl border px-3 py-2 text-sm" value={loanTotalEMIs} onChange={(e) => setLoanTotalEMIs(Number(e.target.value))} />
              </div>
              <button className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white">Issue Loan</button>
              <div className="text-xs divide-y">
                {loans.map((l) => <div key={l.loan_id} className="py-1.5 flex justify-between"><span>{l.employee_name} • INR {l.principal}</span><span>{l.paid_emis}/{l.total_emis} • {l.status}</span></div>)}
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
