"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useHRAuth } from "@/context/HRAuthContext";

export default function KhatabookPage() {
  const { api } = useHRAuth();
  const today = new Date().toISOString().slice(0, 10);

  const [search, setSearch] = useState("");
  const [overview, setOverview] = useState<any>(null);
  const [selectedEmpID, setSelectedEmpID] = useState("");
  const [ledger, setLedger] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  // New / Edit entry modal
  const [modalMode, setModalMode] = useState<null | "you_gave" | "you_got" | "edit">(null);
  const [editingEntryID, setEditingEntryID] = useState<string | null>(null);
  const [entryType, setEntryType] = useState<"you_gave" | "you_got">("you_gave");
  const [category, setCategory] = useState("advance");
  const [amount, setAmount] = useState("");
  const [entryDate, setEntryDate] = useState(today);
  const [paymentMode, setPaymentMode] = useState("cash");
  const [refNo, setRefNo] = useState("");
  const [notes, setNotes] = useState("");

  // Optional per-employee interest config
  const [showInterest, setShowInterest] = useState(false);
  const [intEnabled, setIntEnabled] = useState(false);
  const [intRate, setIntRate] = useState("1.5");
  const [intPeriod, setIntPeriod] = useState<"monthly" | "yearly">("monthly");

  const loadOverview = useCallback(async () => {
    try {
      const res = await api.listKhatabookOverview(search.trim() || undefined);
      setOverview(res);
      if (!selectedEmpID && res?.items?.length) {
        setSelectedEmpID(res.items[0].employee_id);
      }
    } catch (e: any) {
      setErrMsg(e.message);
    }
  }, [api, search, selectedEmpID]);

  const loadLedger = useCallback(
    async (empID = selectedEmpID) => {
      if (!empID) return;
      try {
        const res = await api.getEmployeeKhatabook(empID);
        setLedger(res);
        setIntEnabled(Boolean(res?.settings?.interest_enabled));
        setIntRate(String(res?.settings?.interest_rate_pct ?? 0));
        setIntPeriod(res?.settings?.interest_period === "yearly" ? "yearly" : "monthly");
      } catch (e: any) {
        setErrMsg(e.message);
      }
    },
    [api, selectedEmpID]
  );

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (selectedEmpID) void loadLedger(selectedEmpID);
  }, [selectedEmpID, loadLedger]);

  const openAdd = (type: "you_gave" | "you_got", defaultCat: string, presetAmt = "") => {
    setModalMode(type);
    setEditingEntryID(null);
    setEntryType(type);
    setCategory(defaultCat);
    setAmount(presetAmt);
    setEntryDate(today);
    setPaymentMode(defaultCat === "salary" ? "bank" : "cash");
    setRefNo("");
    setNotes(defaultCat === "salary" ? "Monthly salary credited" : "");
  };

  const openEdit = (e: any) => {
    setModalMode("edit");
    setEditingEntryID(e.entry_id);
    setEntryType(e.entry_type);
    setCategory(e.category);
    setAmount(String(e.amount));
    setEntryDate(e.entry_date);
    setPaymentMode(e.payment_mode || "cash");
    setRefNo(e.reference_no || "");
    setNotes(e.notes || "");
  };

  const saveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmpID) return;
    setMsg("");
    setErrMsg("");
    try {
      if (modalMode === "edit" && editingEntryID) {
        await api.updateKhatabookEntry(editingEntryID, {
          entry_type: entryType,
          category,
          amount: Number(amount),
          entry_date: entryDate,
          payment_mode: paymentMode,
          reference_no: refNo.trim() || undefined,
          notes: notes.trim() || undefined,
        });
        setMsg("Entry updated.");
      } else {
        await api.createKhatabookEntry(selectedEmpID, {
          entry_type: entryType,
          category,
          amount: Number(amount),
          entry_date: entryDate,
          payment_mode: paymentMode,
          reference_no: refNo.trim() || undefined,
          notes: notes.trim() || undefined,
        });
        setMsg("Entry added.");
      }
      setModalMode(null);
      await Promise.all([loadOverview(), loadLedger(selectedEmpID)]);
    } catch (err: any) {
      setErrMsg(err.message);
    }
  };

  const handleDeleteEntry = async (entryID: string) => {
    if (!confirm("Delete this Khatabook entry?")) return;
    setMsg("");
    setErrMsg("");
    try {
      await api.deleteKhatabookEntry(entryID);
      setMsg("Entry deleted.");
      await Promise.all([loadOverview(), loadLedger(selectedEmpID)]);
    } catch (err: any) {
      setErrMsg(err.message);
    }
  };

  const saveInterestSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmpID) return;
    setMsg("");
    setErrMsg("");
    try {
      await api.saveKhatabookSettings(selectedEmpID, {
        interest_enabled: intEnabled,
        interest_rate_pct: Number(intRate) || 0,
        interest_period: intPeriod,
      });
      setMsg("Interest settings saved.");
      await Promise.all([loadOverview(), loadLedger(selectedEmpID)]);
    } catch (err: any) {
      setErrMsg(err.message);
    }
  };

  const handlePostInterest = async () => {
    if (!selectedEmpID || !ledger?.estimated_interest) return;
    if (
      !confirm(
        `Post ₹${ledger.estimated_interest} interest (${ledger.estimated_days} days) into ${ledger.employee.full_name}'s Khatabook?`
      )
    )
      return;
    setMsg("");
    setErrMsg("");
    try {
      await api.postKhatabookInterest(selectedEmpID, { as_of_date: today });
      setMsg("Interest posted to Khatabook.");
      await Promise.all([loadOverview(), loadLedger(selectedEmpID)]);
    } catch (err: any) {
      setErrMsg(err.message);
    }
  };

  const items = overview?.items || [];

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Employee Khatabook
          </h1>
          <p className="text-sm text-slate-500">
            Track advances, repayments, optional salary credits, and per-employee interest.
          </p>
        </div>

        {msg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-semibold text-emerald-800">
            {msg}
          </div>
        )}
        {errMsg && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm font-semibold text-red-700">
            {errMsg}
          </div>
        )}

        {overview && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-bold uppercase text-slate-500">
                You Will Get (Receivable)
              </div>
              <div className="text-2xl font-extrabold text-rose-600 mt-1">
                ₹{Number(overview.total_receivable || 0).toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-bold uppercase text-slate-500">
                You Will Give (Payable)
              </div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">
                ₹{Number(overview.total_payable || 0).toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-bold uppercase text-slate-500">
                Net Khatabook Balance
              </div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">
                ₹{Number(overview.net_balance || 0).toLocaleString("en-IN")}
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Employees List */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee name or code..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100">
              {items.map((emp: any) => {
                const active = emp.employee_id === selectedEmpID;
                return (
                  <button
                    key={emp.employee_id}
                    type="button"
                    onClick={() => setSelectedEmpID(emp.employee_id)}
                    className={`w-full text-left py-3 px-2.5 rounded-xl flex items-center justify-between gap-2 transition ${
                      active ? "bg-indigo-50 border border-indigo-200" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">
                        {emp.full_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {emp.employee_code}
                        {emp.interest_enabled ? ` • ${emp.interest_rate_pct}% ${emp.interest_period}` : ""}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-sm font-extrabold ${
                          emp.net_balance > 0
                            ? "text-rose-600"
                            : emp.net_balance < 0
                            ? "text-emerald-700"
                            : "text-slate-400"
                        }`}
                      >
                        ₹{Math.abs(emp.net_balance).toLocaleString("en-IN")}
                      </div>
                      <div className="text-[10px] uppercase font-bold text-slate-400">
                        {emp.net_balance > 0
                          ? "You'll Get"
                          : emp.net_balance < 0
                          ? "You'll Give"
                          : "Settled"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Employee Ledger */}
          <div className="lg:col-span-8 space-y-4">
            {ledger ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                  <div>
                    <h2 className="text-xl font-extrabold text-slate-900">
                      {ledger.employee.full_name} ({ledger.employee.employee_code})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Gave: ₹{ledger.employee.you_gave_total} • Got: ₹{ledger.employee.you_got_total} •{" "}
                      <strong
                        className={
                          ledger.employee.net_balance > 0
                            ? "text-rose-600"
                            : "text-emerald-700"
                        }
                      >
                        Net: ₹{Math.abs(ledger.employee.net_balance)}{" "}
                        {ledger.employee.net_balance > 0
                          ? "(You will get)"
                          : ledger.employee.net_balance < 0
                          ? "(You will give)"
                          : "(Settled)"}
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openAdd("you_gave", "advance")}
                      className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white"
                    >
                      − You Gave (₹)
                    </button>
                    <button
                      type="button"
                      onClick={() => openAdd("you_got", "repayment")}
                      className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
                    >
                      + You Got (₹)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openAdd(
                          "you_got",
                          "salary",
                          ledger.latest_monthly_gross ? String(ledger.latest_monthly_gross) : ""
                        )
                      }
                      className="rounded-xl border border-indigo-600 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
                    >
                      + Add Salary
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowInterest((s) => !s)}
                      className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700"
                    >
                      {intEnabled ? `Interest (${intRate}%)` : "% Interest"}
                    </button>
                  </div>
                </div>

                {showInterest && (
                  <form
                    onSubmit={saveInterestSettings}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-xs font-bold text-slate-800">
                        <input
                          type="checkbox"
                          checked={intEnabled}
                          onChange={(e) => setIntEnabled(e.target.checked)}
                        />
                        Enable Interest for {ledger.employee.full_name}
                      </label>
                      {ledger.estimated_interest > 0 && (
                        <button
                          type="button"
                          onClick={handlePostInterest}
                          className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          Post Accrued Interest: ₹{ledger.estimated_interest} ({ledger.estimated_days}d)
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={intRate}
                        onChange={(e) => setIntRate(e.target.value)}
                        placeholder="Rate % (e.g. 1.5)"
                        className="rounded-lg border bg-white px-3 py-1.5 text-xs"
                      />
                      <select
                        value={intPeriod}
                        onChange={(e) => setIntPeriod(e.target.value as "monthly" | "yearly")}
                        className="rounded-lg border bg-white px-3 py-1.5 text-xs"
                      >
                        <option value="monthly">% Per Month</option>
                        <option value="yearly">% Per Year</option>
                      </select>
                      <button className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white">
                        Save Interest Rule
                      </button>
                    </div>
                  </form>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b uppercase text-slate-500">
                      <tr>
                        <th className="py-2">Date</th>
                        <th>Details</th>
                        <th className="text-right text-rose-600">You Gave</th>
                        <th className="text-right text-emerald-700">You Got</th>
                        <th className="text-right">Balance</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ledger.entries.map((e: any) => (
                        <tr key={e.entry_id}>
                          <td className="py-2.5 whitespace-nowrap">{e.entry_date}</td>
                          <td>
                            <div className="font-bold capitalize text-slate-900">
                              {e.category} • {e.payment_mode}
                            </div>
                            {e.notes && <div className="text-slate-500">{e.notes}</div>}
                          </td>
                          <td className="text-right font-bold text-rose-600">
                            {e.entry_type === "you_gave" ? `₹${e.amount}` : "—"}
                          </td>
                          <td className="text-right font-bold text-emerald-700">
                            {e.entry_type === "you_got" ? `₹${e.amount}` : "—"}
                          </td>
                          <td className="text-right font-bold">
                            ₹{e.running_balance}
                          </td>
                          <td className="text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEdit(e)}
                              className="text-indigo-600 font-bold hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteEntry(e.entry_id)}
                              className="text-rose-600 font-bold hover:underline"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                      {ledger.entries.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            No Khatabook entries yet for this employee.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Select an employee to view or record Khatabook entries.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Entry Modal */}
      {modalMode && (
        <div className="fixed inset-0 bg-[#10243B]/60 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={saveEntry}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-extrabold text-slate-900">
              {modalMode === "edit"
                ? "Update Khatabook Entry"
                : entryType === "you_gave"
                ? "You Gave (Debit)"
                : "You Got (Credit)"}
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={entryType}
                onChange={(e) => setEntryType(e.target.value as "you_gave" | "you_got")}
                className="rounded-xl border px-3 py-2 text-sm"
              >
                <option value="you_gave">You Gave (Advance / Debit)</option>
                <option value="you_got">You Got (Repayment / Credit)</option>
              </select>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-xl border px-3 py-2 text-sm"
              >
                <option value="advance">Advance</option>
                <option value="repayment">Repayment</option>
                <option value="salary">Salary</option>
                <option value="bonus">Bonus</option>
                <option value="interest">Interest</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Amount (₹)"
                className="rounded-xl border px-3 py-2 text-sm"
              />
              <input
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="rounded-xl border px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="rounded-xl border px-3 py-2 text-sm"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank Transfer</option>
                <option value="salary_adjust">Salary Adjust</option>
                <option value="other">Other</option>
              </select>
              <input
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                placeholder="Ref / UTR (optional)"
                className="rounded-xl border px-3 py-2 text-sm"
              />
            </div>

            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes / Description (optional)"
              className="w-full rounded-xl border px-3 py-2 text-sm"
            />

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="flex-1 rounded-xl border py-2.5 text-sm font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#49B9DF] hover:bg-[#269BC4] py-2.5 text-sm font-bold text-white"
              >
                Save Entry
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}