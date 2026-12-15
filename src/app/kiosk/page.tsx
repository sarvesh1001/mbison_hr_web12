"use client";

import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useHRAuth } from "@/context/HRAuthContext";

export default function KioskPage() {
  const { api } = useHRAuth();
  const [deviceToken, setDeviceToken] = useState("");
  const [code, setCode] = useState("101");
  const [mode, setMode] = useState("pin");
  const [eventType, setEventType] = useState("punch");
  const [cameraOn, setCameraOn] = useState(false);
  const [log, setLog] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("mbison_kiosk_device_token");
    if (saved) setDeviceToken(saved);
  }, []);

  const toggleCamera = async () => {
    if (cameraOn && videoRef.current?.srcObject) {
      (videoRef.current.srcObject as MediaStream)
        .getTracks()
        .forEach((t) => t.stop());
      videoRef.current.srcObject = null;
      setCameraOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraOn(true);
    } catch (e: any) {
      setLog("Camera error: " + e.message);
    }
  };

  const sendPunch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLog("Sending punch...");
    try {
      const res = await api.kioskPunch(deviceToken, {
        device_user_code: code,
        event_type: eventType,
        verification_mode: mode,
        liveness_score: mode === "face" ? 0.98 : undefined,
      });
      setLog(JSON.stringify(res, null, 2));
    } catch (e: any) {
      setLog("Error: " + e.message);
    }
  };

  const sendBatchTest = async () => {
    setLog("Sending batch (Method 4 Sync Agent test)...");
    const now = new Date().toISOString();
    try {
      const res = await api.kioskBatchIngest(deviceToken, [
        {
          device_user_code: code,
          event_type: "punch",
          verification_mode: mode,
          event_time: now,
        },
      ]);
      setLog(JSON.stringify(res, null, 2));
    } catch (e: any) {
      setLog("Error: " + e.message);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Kiosk &amp; Device Punch Simulator
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Tests Method 1 (Android Kiosk PIN/QR/Face), Method 2 (USB
            Fingerprint), and Method 4 (Batch Sync).
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600">
                Device Token (from Biometric Devices page)
              </label>
              <input
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                value={deviceToken}
                onChange={(e) => {
                  setDeviceToken(e.target.value);
                  localStorage.setItem("mbison_kiosk_device_token", e.target.value);
                }}
                placeholder="mbd_..."
              />
            </div>

            <div className="rounded-xl bg-slate-900 overflow-hidden aspect-video flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={cameraOn ? "w-full h-full object-cover" : "hidden"}
              />
              {!cameraOn && (
                <span className="text-xs text-slate-400">
                  Webcam preview off (optional for Face Kiosk test)
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={toggleCamera}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold hover:bg-slate-50"
            >
              {cameraOn ? "Stop Webcam" : "Start Webcam Preview"}
            </button>

            <form
              onSubmit={sendPunch}
              className="space-y-3 pt-2 border-t border-slate-100"
            >
              <div className="grid grid-cols-3 gap-2">
                <input
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Biometric Code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                />
                <select
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                >
                  <option value="pin">PIN</option>
                  <option value="qr">QR Badge</option>
                  <option value="face">Face + Liveness</option>
                  <option value="fingerprint">USB Fingerprint</option>
                </select>
                <select
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                >
                  <option value="punch">Auto Punch</option>
                  <option value="check_in">Check In</option>
                  <option value="check_out">Check Out</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button className="flex-1 rounded-xl bg-[#49B9DF] hover:bg-[#269BC4] py-2.5 text-sm font-bold text-white">
                  Send Single Punch
                </button>
                <button
                  type="button"
                  onClick={sendBatchTest}
                  className="rounded-xl border border-indigo-600 px-4 py-2.5 text-sm font-bold text-indigo-700 hover:bg-indigo-50"
                >
                  Test Batch Ingest
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-emerald-300 font-mono text-xs overflow-auto max-h-[540px]">
            <div className="text-slate-400 mb-2">API Response Log:</div>
            <pre className="whitespace-pre-wrap">{log || "Ready..."}</pre>
          </div>
        </div>
      </div>
    </AppShell>
  );
}