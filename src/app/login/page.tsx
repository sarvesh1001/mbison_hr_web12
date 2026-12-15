"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CompanyBrief } from "@mbison-hr/shared-types";
import { useHRAuth } from "@/context/HRAuthContext";

export default function LoginPage() {
  const { login, selectCompany } = useHRAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [selectionToken, setSelectionToken] = useState<string | null>(null);
  const [companies, setCompanies] = useState<CompanyBrief[]>([]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await login(identifier.trim(), password);
      if (res.requires_company_selection && res.selection_token) {
        setSelectionToken(res.selection_token);
        setCompanies(res.companies || []);
      } else {
        router.push("/");
      }
    } catch (err: any) {
      setError(err?.message || "Login failed");
    } finally {
      setBusy(false);
    }
  };

  const handlePickCompany = async (uuid: string) => {
    if (!selectionToken) return;
    setError("");
    setBusy(true);
    try {
      await selectCompany(selectionToken, uuid);
      router.push("/");
    } catch (err: any) {
      setError(err?.message || "Company selection failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#10243B] p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl border border-slate-200">
        <div className="flex items-center gap-3 mb-6">
          <img
            src="/icons/logo.png"
            alt="Mbison HR"
            className="w-12 h-12 rounded-xl object-contain shrink-0"
          />
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Mbison HR &amp; Attendance
            </h1>
            <p className="text-xs text-slate-500">
              Sign in with your Mbison company account
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        {!selectionToken ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Phone (+91...) or Username
              </label>
              <input
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="+919876543210 or username"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Password
              </label>
              <input
                type="password"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            <button
              disabled={busy}
              className="w-full rounded-xl bg-[#49B9DF] hover:bg-[#269BC4] py-3 text-sm font-bold text-white transition disabled:opacity-50"
            >
              {busy ? "Signing in..." : "Sign In to Mbison HR"}
            </button>
          </form>
        ) : (
          <div className="space-y-2">
            <div className="text-sm font-bold text-slate-700">
              Select Company
            </div>
            {companies.map((c) => (
              <button
                key={c.company_uuid}
                disabled={busy}
                onClick={() => handlePickCompany(c.company_uuid)}
                className="w-full rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50"
              >
                <div className="font-bold text-slate-900">{c.name}</div>
                <div className="text-xs text-slate-500 font-mono">{c.slug}</div>
              </button>
            ))}
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-slate-100 text-center">
          <Link
            href="/platform/login"
            className="text-xs font-bold text-slate-500 hover:text-indigo-600"
          >
            Platform Admin Console →
          </Link>
        </div>
      </div>
    </div>
  );
}