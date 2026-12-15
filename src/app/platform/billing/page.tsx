"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PlatformShell } from "../../../components/PlatformShell";
import { usePlatformAuth } from "../../../context/PlatformAuthContext";
import {
  type HRCoupon,
  type HRPlan,
  platformFetch,
} from "../../../lib/platformApi";

type CouponFilter = "active" | "inactive" | "all";

export default function PlatformBillingPage() {
  const { actor } = usePlatformAuth();
  const [plans, setPlans] = useState<HRPlan[]>([]);
  const [coupons, setCoupons] = useState<HRCoupon[]>([]);
  const [couponFilter, setCouponFilter] = useState<CouponFilter>("active");

  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "fixed_amount">(
    "percent"
  );
  const [discountValue, setDiscountValue] = useState("20");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [updatingCouponID, setUpdatingCouponID] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!actor) return;
    try {
      setErr("");
      const [p, c] = await Promise.all([
        platformFetch<HRPlan[]>("/api/v1/platform/hr/plans"),
        platformFetch<HRCoupon[]>("/api/v1/platform/hr/coupons"),
      ]);
      setPlans(Array.isArray(p) ? p : []);
      setCoupons(Array.isArray(c) ? c : []);
    } catch (e: unknown) {
      setErr(
        e instanceof Error ? e.message : "Failed to load billing catalog"
      );
    } finally {
      setLoading(false);
    }
  }, [actor]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    const normalized = code.trim().toUpperCase();
    const val = Number(discountValue);

    if (!normalized || !Number.isFinite(val) || val <= 0) {
      setErr("Valid coupon code and positive discount value are required.");
      return;
    }

    setCreating(true);
    try {
      await platformFetch("/api/v1/platform/hr/coupons", {
        method: "POST",
        body: JSON.stringify({
          code: normalized,
          discount_type: discountType,
          discount_value: val,
          applicable_plan_codes: ["hr_pro"],
        }),
      });
      setCode("");
      setDiscountValue("20");
      setMsg(`Coupon ${normalized} created.`);
      await loadAll();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to create coupon");
    } finally {
      setCreating(false);
    }
  };

  const handleToggleCoupon = async (c: HRCoupon) => {
    if (updatingCouponID) return;
    const next = !c.is_active;
    if (
      !window.confirm(
        `Are you sure you want to ${next ? "activate" : "deactivate"} ${c.code}?`
      )
    )
      return;

    setUpdatingCouponID(c.coupon_id);
    setErr("");
    setMsg("");
    try {
      await platformFetch(`/api/v1/platform/hr/coupons/${c.coupon_id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: next }),
      });
      setMsg(`Coupon ${c.code} ${next ? "activated" : "deactivated"}.`);
      await loadAll();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to update coupon");
    } finally {
      setUpdatingCouponID(null);
    }
  };

  const filteredCoupons = coupons.filter((c) =>
    couponFilter === "all"
      ? true
      : couponFilter === "active"
      ? c.is_active
      : !c.is_active
  );

  return (
    <PlatformShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            HR Plans &amp; Promo Coupons
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage Mbison HR Pro pricing (₹600/month) and promotional discounts.
          </p>
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
            {msg}
          </div>
        )}
        {err && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
            {err}
          </div>
        )}

        <section className="space-y-3">
          <h2 className="font-bold text-slate-900">Subscription Plans</h2>
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              Loading plans...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {plans.map((p) => (
                <div
                  key={p.code}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                >
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-extrabold text-lg text-slate-900">
                      {p.name}
                    </span>
                    <span className="text-xs font-mono uppercase bg-indigo-50 text-indigo-700 px-2 py-1 rounded">
                      {p.code}
                    </span>
                  </div>
                  {p.description && (
                    <p className="text-xs text-slate-500">{p.description}</p>
                  )}
                  <div className="text-xl font-extrabold text-slate-900">
                    ₹{p.price_monthly_inr}/mo
                    <span className="text-xs font-semibold text-slate-500 ml-1.5">
                      (₹{p.price_yearly_inr}/yr)
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 pt-3 border-t">
                    Trial: {p.trial_days} days • Employees:{" "}
                    {p.max_employees === -1 ? "Unlimited" : p.max_employees} •
                    Devices: {p.max_devices === -1 ? "Unlimited" : p.max_devices}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">Promo Coupons</h2>
              <p className="text-xs text-slate-500 mt-1">
                Create, activate and deactivate HR promotional coupon codes.
              </p>
            </div>
            <div className="flex gap-2">
              {(["active", "inactive", "all"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setCouponFilter(f)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize ${
                    couponFilter === f
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 text-slate-600"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleCreateCoupon}
            className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap gap-3 items-end"
          >
            <div className="flex-1 min-w-[150px]">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Code
              </label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="LAUNCH50"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Type
              </label>
              <select
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as "percent" | "fixed_amount")
                }
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="percent">Percent (%)</option>
                <option value="fixed_amount">Fixed (₹)</option>
              </select>
            </div>
            <div className="w-28">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Value
              </label>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-bold disabled:opacity-50"
            >
              {creating ? "Creating..." : "+ Create Coupon"}
            </button>
          </form>

          <div className="divide-y divide-slate-100">
            {filteredCoupons.map((c) => (
              <div
                key={c.coupon_id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900">
                      {c.code}
                    </span>
                    <span className="text-xs text-slate-500">
                      (
                      {c.discount_type === "percent"
                        ? `${c.discount_value}% off`
                        : `₹${c.discount_value} off`}
                      )
                    </span>
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                        c.is_active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {c.is_active ? "ACTIVE" : "INACTIVE"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Redeemed: <strong>{c.current_redemptions}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={updatingCouponID !== null}
                  onClick={() => void handleToggleCoupon(c)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${
                    c.is_active
                      ? "border-red-200 text-red-600 hover:bg-red-50"
                      : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                  }`}
                >
                  {updatingCouponID === c.coupon_id
                    ? "Updating..."
                    : c.is_active
                    ? "Deactivate"
                    : "Activate"}
                </button>
              </div>
            ))}
            {filteredCoupons.length === 0 && (
              <div className="py-6 text-center text-xs text-slate-400">
                No coupons found.
              </div>
            )}
          </div>
        </section>
      </div>
    </PlatformShell>
  );
}