"use client";

import { useCallback, useEffect, useState } from "react";
import type { HRInvoice, HRPayment } from "@mbison-hr/shared-types";
import { AppShell } from "@/components/AppShell";
import { useHRAuth } from "@/context/HRAuthContext";

export default function BillingPage() {
  const { api } = useHRAuth();
  const [data, setData] = useState<any>(null);
  const [invoices, setInvoices] = useState<HRInvoice[]>([]);
  const [payments, setPayments] = useState<HRPayment[]>([]);
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [coupon, setCoupon] = useState("");
  const [preview, setPreview] = useState<any>(null);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  const load = useCallback(async () => {
    try {
      const [ov, inv, pay] = await Promise.all([
        api.getBillingOverview(),
        api.listBillingInvoices(),
        api.listBillingPayments(),
      ]);
      setData(ov);
      setInvoices(inv || []);
      setPayments(pay || []);
    } catch (e: any) {
      setErrMsg(e.message);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  const baseAmt = cycle === "yearly" ? 6000 : 600;

  const checkCoupon = async () => {
    setErrMsg("");
    setPreview(null);
    if (!coupon.trim()) return;
    try {
      const res = await api.previewCoupon({
        code: coupon.trim(),
        plan_code: "hr_pro",
        billing_cycle: cycle,
        base_amount: baseAmt,
      });
      setPreview(res);
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const handleCheckout = async () => {
    setMsg("");
    setErrMsg("");
    try {
      const res = await api.checkoutSubscription({
        plan_code: "hr_pro",
        billing_cycle: cycle,
        coupon_code: coupon.trim() || undefined,
      });
      if (res.free_activation) {
        setMsg(`Plan activated via 100% coupon! Invoice ${res.invoice_number} paid.`);
        await load();
        return;
      }
      const rzp = (window as any).Razorpay;
      if (!rzp) {
        setMsg(
          `Order ${res.order_id} created (INR ${res.total}). Load Razorpay checkout.js in layout.tsx or verify via webhook.`
        );
        return;
      }
      const instance = new rzp({
        key: res.key_id,
        amount: res.amount_paise,
        currency: res.currency,
        name: "Mbison HR Pro",
        description: `Unlimited Users (${cycle})`,
        order_id: res.order_id,
        handler: async (resp: any) => {
          await api.verifyRazorpay({
            razorpay_order_id: resp.razorpay_order_id,
            razorpay_payment_id: resp.razorpay_payment_id,
            razorpay_signature: resp.razorpay_signature,
          });
          setMsg("Payment verified! Subscription is now active.");
          await load();
        },
      });
      instance.open();
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            HR Billing &amp; Subscription
          </h1>
          <p className="text-sm text-slate-500">
            Single transparent plan: ₹600/month • Unlimited Employees &amp; Devices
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

        {data && (
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="font-bold text-slate-900">Current Plan Status</h2>
              <div className="text-sm space-y-1.5 text-slate-700">
                <div>
                  Plan: <b className="uppercase">{data.company?.plan_code}</b>
                </div>
                <div>
                  Status:{" "}
                  <b className="uppercase text-indigo-700">{data.company?.status}</b>
                </div>
                <div>
                  Active Employees: <b>{data.usage?.employees}</b> (Unlimited)
                </div>
                <div>
                  Registered Devices: <b>{data.usage?.devices}</b> (Unlimited)
                </div>
                {data.company?.current_period_end && (
                  <div>
                    Valid Until:{" "}
                    <b>
                      {new Date(data.company.current_period_end).toLocaleDateString()}
                    </b>
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-indigo-200 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-lg text-slate-900">Mbison HR Pro</h2>
                  <p className="text-xs text-slate-500">
                    All 5 Biometric Modes + Payroll + MIS • Unlimited Employees
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-extrabold text-indigo-700">
                    ₹{cycle === "yearly" ? "6,000" : "600"}
                  </div>
                  <div className="text-xs text-slate-500">
                    per {cycle === "yearly" ? "year" : "month"}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setCycle("monthly");
                    setPreview(null);
                  }}
                  className={`flex-1 rounded-xl border py-2 text-xs font-bold ${
                    cycle === "monthly"
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  Monthly (₹600/mo)
                </button>
                <button
                  onClick={() => {
                    setCycle("yearly");
                    setPreview(null);
                  }}
                  className={`flex-1 rounded-xl border py-2 text-xs font-bold ${
                    cycle === "yearly"
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  Yearly (₹6,000/yr • 2 mos free)
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
                  placeholder="Coupon code (optional)"
                  value={coupon}
                  onChange={(e) => setCoupon(e.target.value)}
                />
                <button
                  type="button"
                  onClick={checkCoupon}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold"
                >
                  Apply
                </button>
              </div>
              {preview && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-800">
                  Discount: ₹{preview.discount_amount} → Final Payable:{" "}
                  <b>₹{preview.final_amount}</b>
                </div>
              )}

              <button
                onClick={handleCheckout}
                className="w-full rounded-xl bg-[#49B9DF] hover:bg-[#269BC4] py-2.5 text-sm font-bold text-white"
              >
                Subscribe / Renew Now
              </button>
            </section>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-bold text-slate-900 mb-3">
              Invoices ({invoices.length})
            </h2>
            <div className="divide-y divide-slate-100 text-xs">
              {invoices.map((inv) => (
                <div key={inv.invoice_id} className="py-2 flex justify-between">
                  <span>
                    <b>{inv.invoice_number}</b> •{" "}
                    {new Date(inv.invoice_date).toLocaleDateString()}
                  </span>
                  <span>
                    ₹{inv.total} • <b className="uppercase">{inv.status}</b>
                  </span>
                </div>
              ))}
              {invoices.length === 0 && (
                <p className="text-slate-400 py-3">No invoices yet.</p>
              )}
            </div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-bold text-slate-900 mb-3">
              Payments ({payments.length})
            </h2>
            <div className="divide-y divide-slate-100 text-xs">
              {payments.map((p) => (
                <div key={p.payment_id} className="py-2 flex justify-between">
                  <span>
                    ₹{p.amount} • {p.method || p.gateway || "manual"}
                  </span>
                  <span className="uppercase font-bold">{p.status}</span>
                </div>
              ))}
              {payments.length === 0 && (
                <p className="text-slate-400 py-3">No payments yet.</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}