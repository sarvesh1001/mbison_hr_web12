"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  EmployeeRow,
  HRWorkLocation,
  ImportJob,
  OrgUnitRow,
} from "@mbison-hr/shared-types";
import { AppShell } from "@/components/AppShell";
import { useHRAuth } from "@/context/HRAuthContext";

export default function EmployeesPage() {
  const { api } = useHRAuth();
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [locations, setLocations] = useState<HRWorkLocation[]>([]);
  const [orgUnits, setOrgUnits] = useState<OrgUnitRow[]>([]);
  const [search, setSearch] = useState("");
  const [activeOnly, setActiveOnly] = useState(true);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  const [empCode, setEmpCode] = useState("");
  const [bioCode, setBioCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [locId, setLocId] = useState("");
  const [deptId, setDeptId] = useState("");
  const [desigId, setDesigId] = useState("");
  const [hireDate, setHireDate] = useState(new Date().toISOString().slice(0, 10));
  const [createLogin, setCreateLogin] = useState(false);
  const [loginPassword, setLoginPassword] = useState("");
  const [hrRoleName, setHrRoleName] = useState("employee");

  const [editing, setEditing] = useState<EmployeeRow | null>(null);
  const [editCode, setEditCode] = useState("");
  const [editBioCode, setEditBioCode] = useState("");
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editLocId, setEditLocId] = useState("");
  const [editDeptId, setEditDeptId] = useState("");
  const [editDesigId, setEditDesigId] = useState("");
  const [editHireDate, setEditHireDate] = useState("");
  const [editStatus, setEditStatus] = useState("active");
  const [editCreateLogin, setEditCreateLogin] = useState(false);
  const [editLoginPass, setEditLoginPass] = useState("");
  const [editRoleName, setEditRoleName] = useState("employee");

  const [bulkText, setBulkText] = useState(
    "employee_code,biometric_code,full_name,phone,email,work_location,department,designation,hire_date,create_login,login_password,hr_role_name\n" +
      "EMP004,104,Sita Devi,+919800000004,sita@factory.local,HQ,Stitching,Operator,2026-04-01,false,,employee\n" +
      "EMP005,105,Mohan Lal,,,,HQ,,,false,,"
  );
  const [busy, setBusy] = useState(false);

  const departments = useMemo(
    () => orgUnits.filter((u) => u.unit_type === "department"),
    [orgUnits]
  );
  const designations = useMemo(
    () => orgUnits.filter((u) => u.unit_type === "designation"),
    [orgUnits]
  );
  const locMap = useMemo(
    () => new Map(locations.map((l) => [l.id, l.name])),
    [locations]
  );
  const unitMap = useMemo(
    () => new Map(orgUnits.map((u) => [u.org_unit_id, u.name])),
    [orgUnits]
  );

  const load = useCallback(
    async (onlyActive = activeOnly) => {
      try {
        const [emps, locs, units] = await Promise.all([
          api.listEmployees({
            q: search.trim() || undefined,
            activeOnly: onlyActive,
          }),
          api.listLocations(false),
          api.listOrgUnits(),
        ]);
        setEmployees(emps || []);
        setLocations(locs || []);
        setOrgUnits(units || []);
        setLocId((prev) => (!prev && locs?.length ? String(locs[0].id) : prev));
      } catch (e: any) {
        setErrMsg(e.message || "Failed to load employees");
      }
    },
    [api, activeOnly, search]
  );

  useEffect(() => {
    void load(activeOnly);
  }, [activeOnly, load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    setErrMsg("");
    try {
      await api.createEmployee({
        employee_code: empCode,
        biometric_code: bioCode || undefined,
        full_name: fullName,
        phone: phone || undefined,
        email: email || undefined,
        work_location_id: locId ? Number(locId) : undefined,
        department_id: deptId || undefined,
        designation_id: desigId || undefined,
        hire_date: hireDate || undefined,
        create_login: createLogin,
        login_password: createLogin ? loginPassword : undefined,
        hr_role_name: createLogin ? hrRoleName : undefined,
      });
      setEmpCode("");
      setBioCode("");
      setFullName("");
      setPhone("");
      setEmail("");
      setLoginPassword("");
      setCreateLogin(false);
      await load();
      setMsg("Employee created!");
    } catch (e: any) {
      setErrMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (emp: EmployeeRow) => {
    setEditing(emp);
    setEditCode(emp.employee_code);
    setEditBioCode(emp.biometric_code || "");
    setEditName(emp.full_name);
    setEditPhone("");
    setEditEmail(emp.email || "");
    setEditLocId(emp.work_location_id ? String(emp.work_location_id) : "");
    setEditDeptId(emp.department_id || "");
    setEditDesigId(emp.designation_id || "");
    setEditHireDate(emp.hire_date || "");
    setEditStatus(emp.employment_status || "active");
    setEditCreateLogin(false);
    setEditLoginPass("");
    setEditRoleName("employee");
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setMsg("");
    setErrMsg("");
    try {
      const body: Record<string, any> = {
        employee_code: editCode,
        biometric_code: editBioCode,
        full_name: editName,
        email: editEmail,
        hire_date: editHireDate,
        employment_status: editStatus,
        is_active: editStatus !== "exited",
      };
      if (editPhone.trim() !== "") body.phone = editPhone.trim();
      if (editLocId) body.work_location_id = Number(editLocId);
      else body.clear_location = true;

      if (editDeptId) body.department_id = editDeptId;
      else body.clear_department = true;

      if (editDesigId) body.designation_id = editDesigId;
      else body.clear_designation = true;

      if (!editing.user_id && editCreateLogin) {
        body.create_login = true;
        body.login_password = editLoginPass;
        body.hr_role_name = editRoleName;
      }

      await api.updateEmployee(editing.employee_id, body);
      setEditing(null);
      await load();
      setMsg("Employee updated.");
    } catch (e: any) {
      setErrMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleExit = async (emp: EmployeeRow) => {
    const exitDate = window.prompt(
      `Mark ${emp.full_name} (${emp.employee_code}) as exited?\nEnter exit date (YYYY-MM-DD):`,
      new Date().toISOString().slice(0, 10)
    );
    if (!exitDate) return;
    setMsg("");
    setErrMsg("");
    try {
      await api.exitEmployee(emp.employee_id, exitDate);
      await load();
      setMsg(`${emp.full_name} marked as exited (${exitDate}).`);
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const handleBulkImport = async () => {
    setBusy(true);
    setMsg("Queueing bulk import job...");
    setErrMsg("");
    try {
      const enq = await api.bulkImportEmployees(bulkText);
      let job: ImportJob = enq.job;
      setMsg(`Import queued (${job.total_rows} rows)...`);

      const pollInterval = Math.max(400, enq.poll_after_ms || 1000);
      const deadline = Date.now() + 5 * 60 * 1000;
      while (job.status === "queued" || job.status === "processing") {
        if (Date.now() > deadline) {
          setErrMsg(
            `Import is still ${job.status} after 5 minutes. Job ID: ${job.job_id}`
          );
          return;
        }
        await new Promise((r) => setTimeout(r, pollInterval));
        try {
          job = await api.getBulkImportJob(job.job_id);
        } catch {
          continue;
        }
        setMsg(
          `Import ${job.status}: ${job.created_count}/${job.total_rows} created, ${job.failed_count} failed...`
        );
      }

      await load();
      const errSummary = job.errors?.length
        ? ` • Errors: ${job.errors
            .slice(0, 5)
            .map((e) => `Row ${e.row} (${e.employee_code || "?"}): ${e.error}`)
            .join(" | ")}${
            job.errors.length > 5 ? ` …and ${job.errors.length - 5} more` : ""
          }`
        : "";
      setMsg(
        `Bulk import ${job.status}: ${job.created_count}/${job.total_rows} created${errSummary}`
      );
    } catch (e: any) {
      setErrMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkText(await file.text());
    setMsg(`Loaded ${file.name} into CSV editor. Click "Run Bulk Import" to submit.`);
  };

  const downloadSampleCsv = () => {
    const sample =
      "employee_code,biometric_code,full_name,phone,email,work_location,department,designation,hire_date,create_login,login_password,hr_role_name\n" +
      "EMP101,101,Asha Verma,+919811111101,asha@example.com,HQ,Stitching,Operator,2026-04-01,true,Welcome@123,employee\n" +
      "EMP102,102,Raju Singh,,,,HQ,,,false,,\n";
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mbison_employees_sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold text-slate-900">Employees</h1>
        {msg && (
          <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-sm font-semibold text-indigo-800">
            {msg}
          </div>
        )}
        {errMsg && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm font-semibold text-red-700">
            {errMsg}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
          >
            <h2 className="text-lg font-bold text-slate-900">Add Employee</h2>
            <div className="grid grid-cols-2 gap-3">
              <input
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Employee Code (EMP001)"
                value={empCode}
                onChange={(e) => setEmpCode(e.target.value)}
                required
              />
              <input
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Biometric Punch ID (101)"
                value={bioCode}
                onChange={(e) => setBioCode(e.target.value)}
              />
            </div>
            <input
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Phone (+91... optional)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <input
                type="email"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Email (optional)"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                value={locId}
                onChange={(e) => setLocId(e.target.value)}
              >
                <option value="">Select Location</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                value={hireDate}
                onChange={(e) => setHireDate(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                value={deptId}
                onChange={(e) => setDeptId(e.target.value)}
              >
                <option value="">Department (optional)</option>
                {departments.map((d) => (
                  <option key={d.org_unit_id} value={d.org_unit_id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <select
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                value={desigId}
                onChange={(e) => setDesigId(e.target.value)}
              >
                <option value="">Designation (optional)</option>
                {designations.map((d) => (
                  <option key={d.org_unit_id} value={d.org_unit_id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700 pt-1">
              <input
                type="checkbox"
                checked={createLogin}
                onChange={(e) => setCreateLogin(e.target.checked)}
              />
              Create Mbison App Login (leave unchecked for biometric-only workers)
            </label>

            {createLogin && (
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
                <input
                  type="password"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Initial Password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                />
                <select
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  value={hrRoleName}
                  onChange={(e) => setHrRoleName(e.target.value)}
                >
                  <option value="employee">Employee (Self-Service)</option>
                  <option value="supervisor">Supervisor</option>
                  <option value="hr_manager">HR Manager</option>
                </select>
              </div>
            )}

            <button
              disabled={busy}
              className="w-full rounded-xl bg-[#49B9DF] hover:bg-[#269BC4] py-2.5 text-sm font-bold text-white"
            >
              Save Employee
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900">
                  Bulk Import Employees (CSV)
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={downloadSampleCsv}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700"
                  >
                    Sample CSV
                  </button>
                  <label className="cursor-pointer rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                    Load .csv File
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={handleCsvFileChange}
                    />
                  </label>
                </div>
              </div>
              <textarea
                rows={8}
                className="mt-3 w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
              />
            </div>
            <button
              disabled={busy}
              onClick={handleBulkImport}
              className="mt-3 w-full rounded-xl border border-indigo-600 py-2.5 text-sm font-bold text-indigo-700 hover:bg-indigo-50"
            >
              Run Bulk Import
            </button>
          </div>
        </div>

        {editing && (
          <form
            onSubmit={handleUpdate}
            className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Edit Employee: {editing.full_name} ({editing.employee_code})
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-xs font-bold text-slate-500"
              >
                Close
              </button>
            </div>
            <div className="grid gap-3 md:grid-cols-4">
              <input className="rounded-xl border bg-white px-3 py-1.5 text-sm" value={editCode} onChange={(e) => setEditCode(e.target.value)} required placeholder="Code" />
              <input className="rounded-xl border bg-white px-3 py-1.5 text-sm" value={editBioCode} onChange={(e) => setEditBioCode(e.target.value)} placeholder="Bio Code" />
              <input className="rounded-xl border bg-white px-3 py-1.5 text-sm" value={editName} onChange={(e) => setEditName(e.target.value)} required placeholder="Full Name" />
              <input className="rounded-xl border bg-white px-3 py-1.5 text-sm" placeholder={editing.has_phone ? "Phone (blank to keep)" : "+91..."} value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
              <select className="rounded-xl border bg-white px-3 py-1.5 text-sm" value={editLocId} onChange={(e) => setEditLocId(e.target.value)}>
                <option value="">No Location</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <select className="rounded-xl border bg-white px-3 py-1.5 text-sm" value={editDeptId} onChange={(e) => setEditDeptId(e.target.value)}>
                <option value="">No Department</option>
                {departments.map((d) => <option key={d.org_unit_id} value={d.org_unit_id}>{d.name}</option>)}
              </select>
              <select className="rounded-xl border bg-white px-3 py-1.5 text-sm" value={editDesigId} onChange={(e) => setEditDesigId(e.target.value)}>
                <option value="">No Designation</option>
                {designations.map((d) => <option key={d.org_unit_id} value={d.org_unit_id}>{d.name}</option>)}
              </select>
              <select className="rounded-xl border bg-white px-3 py-1.5 text-sm" value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                <option value="active">Active</option>
                <option value="on_notice">On Notice</option>
                <option value="suspended">Suspended</option>
              </select>
              <input type="email" className="rounded-xl border bg-white px-3 py-1.5 text-sm" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="Email" />
              <input type="date" className="rounded-xl border bg-white px-3 py-1.5 text-sm" value={editHireDate} onChange={(e) => setEditHireDate(e.target.value)} />
            </div>
            {!editing.user_id && (
              <div>
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" checked={editCreateLogin} onChange={(e) => setEditCreateLogin(e.target.checked)} />
                  Provision Mbison App Login (requires +91 Phone above)
                </label>
                {editCreateLogin && (
                  <div className="mt-2 grid max-w-md grid-cols-2 gap-2">
                    <input type="password" className="rounded-xl border bg-white px-2.5 py-1.5 text-sm" placeholder="Initial Password" value={editLoginPass} onChange={(e) => setEditLoginPass(e.target.value)} required />
                    <select className="rounded-xl border bg-white px-2.5 py-1.5 text-sm" value={editRoleName} onChange={(e) => setEditRoleName(e.target.value)}>
                      <option value="employee">Employee</option>
                      <option value="supervisor">Supervisor</option>
                      <option value="hr_manager">HR Manager</option>
                    </select>
                  </div>
                )}
              </div>
            )}
            <div className="flex gap-2">
              <button disabled={busy} className="rounded-xl bg-indigo-600 px-4 py-1.5 text-sm font-bold text-white">Save Changes</button>
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl border bg-white px-4 py-1.5 text-sm font-bold">Cancel</button>
            </div>
          </form>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Directory ({employees.length})
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <input
                  type="checkbox"
                  checked={activeOnly}
                  onChange={(e) => setActiveOnly(e.target.checked)}
                />
                Active only
              </label>
              <input
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                placeholder="Search name, code, bio..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void load()}
              />
              <button
                onClick={() => void load()}
                className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-sm font-bold text-white"
              >
                Search
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">Code</th>
                  <th>Biometric ID</th>
                  <th>Name</th>
                  <th>Site / Dept</th>
                  <th>Login</th>
                  <th>Status</th>
                  <th>Employee UUID</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((e) => (
                  <tr key={e.employee_id}>
                    <td className="py-2 font-bold">{e.employee_code}</td>
                    <td>{e.biometric_code || "—"}</td>
                    <td>{e.full_name}</td>
                    <td className="text-xs text-slate-600">
                      {e.work_location_id
                        ? locMap.get(e.work_location_id) || `#${e.work_location_id}`
                        : "—"}
                      {e.department_id
                        ? ` • ${unitMap.get(e.department_id) || "Dept"}`
                        : ""}
                    </td>
                    <td>
                      {e.user_id ? (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          Linked
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Biometric only</span>
                      )}
                    </td>
                    <td className="capitalize">
                      {e.employment_status.replace("_", " ")}
                    </td>
                    <td className="font-mono text-xs text-slate-500">
                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(e.employee_id);
                          setMsg(`Copied ${e.employee_id}`);
                        }}
                        className="hover:text-indigo-600 underline"
                      >
                        {e.employee_id}
                      </button>
                    </td>
                    <td className="text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => startEdit(e)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700"
                      >
                        Edit
                      </button>
                      {e.is_active && (
                        <button
                          onClick={() => void handleExit(e)}
                          className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-700"
                        >
                          Exit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
