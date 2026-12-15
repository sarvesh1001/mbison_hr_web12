"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePlatformAuth } from "../../../context/PlatformAuthContext";
import {
  getOrCreatePlatformDeviceId,
  type PlatformActor,
  platformFetch,
} from "../../../lib/platformApi";

export default function PlatformLoginPage() {
  const { completeLogin } = usePlatformAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const deviceId = getOrCreatePlatformDeviceId();
      const res = await platformFetch<{
        access_token?: string;
        refresh_token?: string;
        tokens?: { access_token: string; refresh_token: string };
        actor?: PlatformActor;
      }>("/api/v1/auth/login", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          actor_type: "platform_admin",
          device: {
            device_id: deviceId,
            platform: "web",
            device_name: "HR Platform Console",
          },
        }),
      });

      const accessToken = res?.tokens?.access_token ?? res?.access_token;
      const refreshToken = res?.tokens?.refresh_token ?? res?.refresh_token ?? "";
      if (!accessToken || !res?.actor) {
        throw new Error("Login succeeded but token or actor was missing.");
      }

      completeLogin(accessToken, refreshToken, res.actor);
      router.replace("/platform");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Platform login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md bg-slate-900 text-white rounded-2xl border border-slate-800 p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 flex items-center justify-center font-black text-lg shrink-0">
            M
          </div>
          <div>
            <h1 className="text-xl font-extrabold">Mbison Platform Admin</h1>
            <p className="text-xs text-slate-400">
              Manage HR tenants, ₹600/mo subscriptions, coupons &amp; audits
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-950 border border-red-800 text-red-200 text-sm font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-slate-300 mb-1">
              Username or Phone
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Username or +91 phone"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-300 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl transition disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In as Platform Admin"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-800 text-center">
          <Link
            href="/login"
            className="text-xs font-bold text-indigo-400 hover:underline"
          >
            Company / HR User Login →
          </Link>
        </div>
      </div>
    </div>
  );
}