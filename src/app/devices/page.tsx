"use client";

import { useCallback, useEffect, useState } from "react";
import type { AttendanceDeviceRow } from "@mbison-hr/shared-types";
import { AppShell } from "@/components/AppShell";
import { useHRAuth } from "@/context/HRAuthContext";

export default function DevicesPage() {
  const { api } = useHRAuth();
  const [devices, setDevices] = useState<AttendanceDeviceRow[]>([]);
  const [deviceName, setDeviceName] = useState("");
  const [sourceType, setSourceType] = useState("android_kiosk");
  const [serialNumber, setSerialNumber] = useState("");
  const [issuedToken, setIssuedToken] = useState("");
  const [msg, setMsg] = useState("");

  const [admsSN, setAdmsSN] = useState("");
  const [admsPin, setAdmsPin] = useState("101");

  const load = useCallback(async () => {
    try {
      const list = await api.listAttendanceDevices();
      setDevices(list || []);
    } catch (e: any) {
      setMsg(e.message);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    try {
      await api.registerAttendanceDevice({
        device_name: deviceName,
        source_type: sourceType,
        serial_number: serialNumber || undefined,
      });
      setDeviceName("");
      setSerialNumber("");
      await load();
      setMsg("Device registered!");
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  const handleIssueToken = async (deviceID: string) => {
    setMsg("");
    try {
      const res = await api.issueDeviceToken(deviceID);
      setIssuedToken(res.device_token);
      localStorage.setItem("mbison_kiosk_device_token", res.device_token);
      setMsg(`Token issued for ${deviceID} and saved to Kiosk Simulator!`);
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  const simulateADMS = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const ts = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
      now.getDate()
    )} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    const body = `${admsPin}\t${ts}\t0\t1\t0\t0`;
    try {
      const text = await api.simulateAdmsPunch(admsSN, body);
      setMsg(`ADMS Response: ${text}`);
      await load();
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold text-slate-900">
          Biometric Devices
        </h1>
        {msg && (
          <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-sm font-semibold text-indigo-800 break-all">
            {msg}
          </div>
        )}
        {issuedToken && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-mono text-emerald-900 break-all">
            Latest Device Token (saved for Kiosk Simulator):{" "}
            <strong>{issuedToken}</strong>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleRegister}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
          >
            <h2 className="text-lg font-bold text-slate-900">
              Register Attendance Device
            </h2>
            <input
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              placeholder="Device Name (e.g. Main Gate Kiosk)"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              required
            />
            <select
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
            >
              <option value="android_kiosk">
                Method 1: Android Kiosk (PIN / QR / Face)
              </option>
              <option value="usb_fingerprint">
                Method 2: USB OTG Fingerprint Scanner
              </option>
              <option value="adms_push">
                Method 3: Wall Machine ADMS Push (eSSL / ZKTeco)
              </option>
              <option value="local_agent">
                Method 4: Local PC Sync Agent
              </option>
            </select>
            <input
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              placeholder="Serial Number (required for ADMS wall machines)"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
            />
            <button className="w-full rounded-xl bg-[#49B9DF] hover:bg-[#269BC4] py-2.5 text-sm font-bold text-white">
              Register Device
            </button>
          </form>

          <form
            onSubmit={simulateADMS}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
          >
            <h2 className="text-lg font-bold text-slate-900">
              Test Method 3: ADMS Push (/iclock/cdata)
            </h2>
            <p className="text-xs text-slate-500">
              Simulates an eSSL/ZKTeco wall machine pushing a live tab-separated
              ATTLOG punch.
            </p>
            <input
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              placeholder="Device Serial Number (SN)"
              value={admsSN}
              onChange={(e) => setAdmsSN(e.target.value)}
              required
            />
            <input
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              placeholder="Employee Biometric Code (e.g. 101)"
              value={admsPin}
              onChange={(e) => setAdmsPin(e.target.value)}
              required
            />
            <button className="w-full rounded-xl border border-indigo-600 py-2.5 text-sm font-bold text-indigo-700 hover:bg-indigo-50">
              Simulate Wall Machine Punch
            </button>
          </form>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-900 mb-3">
            Registered Devices ({devices.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">Device ID</th>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Serial</th>
                  <th>Last Seen</th>
                  <th>Token</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {devices.map((d) => (
                  <tr key={d.device_id}>
                    <td className="py-2 font-mono text-xs">{d.device_id}</td>
                    <td className="font-bold">{d.device_name}</td>
                    <td>{d.source_type}</td>
                    <td>{d.serial_number || "—"}</td>
                    <td className="text-xs text-slate-500">
                      {d.last_seen_at
                        ? new Date(d.last_seen_at).toLocaleString()
                        : "Never"}
                    </td>
                    <td>
                      <button
                        onClick={() => handleIssueToken(d.device_id)}
                        className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white"
                      >
                        Issue Token
                      </button>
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