"use client";

import { useCallback, useEffect, useState } from "react";
import type { HRWorkLocation, OrgUnitRow } from "@mbison-hr/shared-types";
import { AppShell } from "@/components/AppShell";
import { useHRAuth } from "@/context/HRAuthContext";

export default function OrgPage() {
  const { api } = useHRAuth();
  const [locations, setLocations] = useState<HRWorkLocation[]>([]);
  const [orgUnits, setOrgUnits] = useState<OrgUnitRow[]>([]);
  const [showInactive, setShowInactive] = useState(false);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  const [locName, setLocName] = useState("");
  const [locCode, setLocCode] = useState("");
  const [locTz, setLocTz] = useState("Asia/Kolkata");
  const [locRadius, setLocRadius] = useState(150);
  const [locAddress, setLocAddress] = useState("");

  const [editingLocId, setEditingLocId] = useState<number | null>(null);
  const [editLocName, setEditLocName] = useState("");
  const [editLocCode, setEditLocCode] = useState("");
  const [editLocTz, setEditLocTz] = useState("Asia/Kolkata");
  const [editLocRadius, setEditLocRadius] = useState(150);
  const [editLocAddress, setEditLocAddress] = useState("");
  const [editLocDefault, setEditLocDefault] = useState(false);
  const [editLocActive, setEditLocActive] = useState(true);

  const [unitType, setUnitType] = useState("department");
  const [unitName, setUnitName] = useState("");
  const [unitCode, setUnitCode] = useState("");

  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editUnitType, setEditUnitType] = useState("department");
  const [editUnitName, setEditUnitName] = useState("");
  const [editUnitCode, setEditUnitCode] = useState("");
  const [editUnitActive, setEditUnitActive] = useState(true);

  const load = useCallback(
    async (includeInact = showInactive) => {
      try {
        const [locs, units] = await Promise.all([
          api.listLocations(includeInact),
          api.listOrgUnits({ includeInactive: includeInact }),
        ]);
        setLocations(locs || []);
        setOrgUnits(units || []);
      } catch (e: any) {
        setErrMsg(e.message || "Failed to load");
      }
    },
    [api, showInactive]
  );

  useEffect(() => {
    void load(showInactive);
  }, [load, showInactive]);

  const addLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    try {
      await api.createLocation({
        name: locName,
        code: locCode || undefined,
        timezone: locTz,
        address: locAddress || undefined,
        geofence_radius_m: Number(locRadius) || 150,
      });
      setLocName("");
      setLocCode("");
      setLocAddress("");
      setLocRadius(150);
      await load();
      setMsg("Work location added.");
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const saveEditLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingLocId === null) return;
    setMsg("");
    setErrMsg("");
    try {
      await api.updateLocation(editingLocId, {
        name: editLocName,
        code: editLocCode,
        timezone: editLocTz,
        address: editLocAddress,
        geofence_radius_m: Number(editLocRadius),
        is_default: editLocDefault,
        is_active: editLocActive,
      });
      setEditingLocId(null);
      await load();
      setMsg("Work location updated.");
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const addOrgUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    try {
      await api.createOrgUnit({
        unit_type: unitType,
        name: unitName,
        code: unitCode || undefined,
      });
      setUnitName("");
      setUnitCode("");
      await load();
      setMsg("Org unit added.");
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  const saveEditOrgUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUnitId) return;
    setMsg("");
    setErrMsg("");
    try {
      await api.updateOrgUnit(editingUnitId, {
        unit_type: editUnitType,
        name: editUnitName,
        code: editUnitCode,
        is_active: editUnitActive,
      });
      setEditingUnitId(null);
      await load();
      setMsg("Org unit updated.");
    } catch (e: any) {
      setErrMsg(e.message);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">
            Work Locations &amp; Organization
          </h1>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
            />
            Show inactive
          </label>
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

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold text-slate-900">
              Work Locations / Sites
            </h2>
            <form onSubmit={addLocation} className="mt-4 grid grid-cols-2 gap-3">
              <input
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Factory / Office Name"
                value={locName}
                onChange={(e) => setLocName(e.target.value)}
                required
              />
              <input
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Site Code (FAC1)"
                value={locCode}
                onChange={(e) => setLocCode(e.target.value)}
              />
              <input
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Timezone (Asia/Kolkata)"
                value={locTz}
                onChange={(e) => setLocTz(e.target.value)}
              />
              <input
                type="number"
                min={0}
                max={50000}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Geofence (m)"
                value={locRadius}
                onChange={(e) => setLocRadius(Number(e.target.value))}
              />
              <input
                className="col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Address (optional)"
                value={locAddress}
                onChange={(e) => setLocAddress(e.target.value)}
              />
              <button className="col-span-2 rounded-xl bg-[#49B9DF] hover:bg-[#269BC4] py-2.5 text-sm font-bold text-white">
                Add Work Location
              </button>
            </form>

            <div className="mt-4 divide-y divide-slate-100">
              {locations.map((l) => (
                <div key={l.id} className="py-3 text-sm">
                  {editingLocId === l.id ? (
                    <form
                      onSubmit={saveEditLocation}
                      className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3"
                    >
                      <input
                        className="rounded-lg border bg-white px-2.5 py-1.5 text-sm"
                        value={editLocName}
                        onChange={(e) => setEditLocName(e.target.value)}
                        required
                      />
                      <input
                        className="rounded-lg border bg-white px-2.5 py-1.5 text-sm"
                        value={editLocCode}
                        onChange={(e) => setEditLocCode(e.target.value)}
                      />
                      <input
                        className="rounded-lg border bg-white px-2.5 py-1.5 text-sm"
                        value={editLocTz}
                        onChange={(e) => setEditLocTz(e.target.value)}
                      />
                      <input
                        type="number"
                        className="rounded-lg border bg-white px-2.5 py-1.5 text-sm"
                        value={editLocRadius}
                        onChange={(e) => setEditLocRadius(Number(e.target.value))}
                      />
                      <input
                        className="col-span-2 rounded-lg border bg-white px-2.5 py-1.5 text-sm"
                        value={editLocAddress}
                        onChange={(e) => setEditLocAddress(e.target.value)}
                        placeholder="Address"
                      />
                      <label className="flex items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          checked={editLocDefault}
                          onChange={(e) => setEditLocDefault(e.target.checked)}
                        />
                        Default site
                      </label>
                      <label className="flex items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          checked={editLocActive}
                          onChange={(e) => setEditLocActive(e.target.checked)}
                        />
                        Active
                      </label>
                      <div className="col-span-2 flex gap-2">
                        <button className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white">
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingLocId(null)}
                          className="rounded-lg border bg-white px-3 py-1.5 text-xs font-bold"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900">{l.name}</span>{" "}
                        {l.code && (
                          <span className="text-xs text-slate-500">({l.code})</span>
                        )}
                        <div className="text-xs text-slate-500">
                          ID: {l.id} • {l.timezone} • {l.geofence_radius_m}m
                          {l.address ? ` • ${l.address}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLocId(l.id);
                          setEditLocName(l.name);
                          setEditLocCode(l.code || "");
                          setEditLocTz(l.timezone || "Asia/Kolkata");
                          setEditLocRadius(l.geofence_radius_m ?? 150);
                          setEditLocAddress(l.address || "");
                          setEditLocDefault(l.is_default);
                          setEditLocActive(l.is_active);
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700"
                      >
                        Edit
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold text-slate-900">
              Departments &amp; Designations
            </h2>
            <form onSubmit={addOrgUnit} className="mt-4 grid grid-cols-3 gap-3">
              <select
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                value={unitType}
                onChange={(e) => setUnitType(e.target.value)}
              >
                <option value="department">Department</option>
                <option value="designation">Designation</option>
                <option value="division">Division</option>
                <option value="team">Team</option>
              </select>
              <input
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Name (e.g. Stitching)"
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                required
              />
              <input
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="Code"
                value={unitCode}
                onChange={(e) => setUnitCode(e.target.value)}
              />
              <button className="col-span-3 rounded-xl bg-[#49B9DF] hover:bg-[#269BC4] py-2.5 text-sm font-bold text-white">
                Add Org Unit
              </button>
            </form>

            <div className="mt-4 divide-y divide-slate-100">
              {orgUnits.map((u) => (
                <div key={u.org_unit_id} className="py-3 text-sm">
                  {editingUnitId === u.org_unit_id ? (
                    <form
                      onSubmit={saveEditOrgUnit}
                      className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3"
                    >
                      <select
                        className="rounded-lg border bg-white px-2.5 py-1.5 text-sm"
                        value={editUnitType}
                        onChange={(e) => setEditUnitType(e.target.value)}
                      >
                        <option value="department">Department</option>
                        <option value="designation">Designation</option>
                        <option value="division">Division</option>
                        <option value="team">Team</option>
                      </select>
                      <input
                        className="rounded-lg border bg-white px-2.5 py-1.5 text-sm"
                        value={editUnitName}
                        onChange={(e) => setEditUnitName(e.target.value)}
                        required
                      />
                      <input
                        className="rounded-lg border bg-white px-2.5 py-1.5 text-sm"
                        value={editUnitCode}
                        onChange={(e) => setEditUnitCode(e.target.value)}
                      />
                      <label className="col-span-3 flex items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          checked={editUnitActive}
                          onChange={(e) => setEditUnitActive(e.target.checked)}
                        />
                        Active
                      </label>
                      <div className="col-span-3 flex gap-2">
                        <button className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white">
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingUnitId(null)}
                          className="rounded-lg border bg-white px-3 py-1.5 text-xs font-bold"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 text-xs font-bold uppercase text-slate-600">
                          {u.unit_type}
                        </span>
                        <span className="font-bold text-slate-900">{u.name}</span>
                        {u.code && (
                          <span className="ml-2 text-xs text-slate-400">
                            ({u.code})
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingUnitId(u.org_unit_id);
                          setEditUnitType(u.unit_type);
                          setEditUnitName(u.name);
                          setEditUnitCode(u.code || "");
                          setEditUnitActive(u.is_active);
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700"
                      >
                        Edit
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}