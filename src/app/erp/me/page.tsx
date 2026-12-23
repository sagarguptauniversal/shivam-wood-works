"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  KeyRound,
  LogIn,
  LogOut,
  MapPin,
  Wallet,
} from "lucide-react";
import { formatDistance } from "@/lib/geo";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { AttendanceRecord, SalaryAdvance } from "@/lib/types";
import { cn, formatDateIN, formatINR, formatTimeIN } from "@/lib/utils";

type WorkerTab = "attendance" | "hours" | "salary";

function formatElapsed(checkInIso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(checkInIso).getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function WorkerPortalPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [tab, setTab] = useState<WorkerTab>("attendance");

  const [empCode, setEmpCode] = useState("SWW-001");
  const [workerName, setWorkerName] = useState("Worker");
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [checkIn, setCheckIn] = useState<string | null>(null);
  const [checkOut, setCheckOut] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState("00:00:00");
  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([]);
  const [advances, setAdvances] = useState<SalaryAdvance[]>([]);
  const [summary, setSummary] = useState({
    fullDays: 0,
    halfDays: 0,
    absentDays: 0,
    otHours: 0,
    advancesTotal: 0,
    netPayable: 0,
  });

  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [clockBusy, setClockBusy] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwBusy, setPwBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function loadOverview() {
    if (!configured) return;
    const res = await fetch("/api/me/overview");
    if (!res.ok) return;
    const d = await res.json();
    setEmpCode(d.profile?.employee_code ?? "SWW");
    setWorkerName(d.profile?.full_name ?? "Worker");
    setTodayRecord(d.todayRecord ?? null);
    setCheckIn(d.todayRecord?.check_in ?? null);
    setCheckOut(d.todayRecord?.check_out ?? null);
    setAttendanceList(d.attendance ?? []);
    setAdvances(d.advances ?? []);
    if (d.summary) setSummary(d.summary);
  }

  useEffect(() => {
    loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live ticking shift timer while checked in
  useEffect(() => {
    if (!checkIn || checkOut) return;
    setElapsed(formatElapsed(checkIn));
    const timer = setInterval(() => setElapsed(formatElapsed(checkIn)), 1000);
    return () => clearInterval(timer);
  }, [checkIn, checkOut]);

  function getGpsCoords(): Promise<{ lat: number | null; lng: number | null }> {
    return new Promise((resolve) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        resolve({ lat: null, lng: null });
        return;
      }
      setGpsStatus("Checking workshop location...");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsStatus(null);
          resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {
          setGpsStatus("Location unavailable — checking in anyway.");
          resolve({ lat: null, lng: null });
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
      );
    });
  }

  async function handleClockAction(action: "check_in" | "check_out") {
    setClockBusy(true);
    setStatusMsg(null);
    const coords = await getGpsCoords();
    const nowIso = new Date().toISOString();

    // Optimistic update
    if (action === "check_in") {
      setCheckIn(nowIso);
      setCheckOut(null);
    } else {
      setCheckOut(nowIso);
    }

    if (!configured) {
      setClockBusy(false);
      return;
    }

    const res = await fetch("/api/me/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, lat: coords.lat, lng: coords.lng }),
    });
    const d = await res.json();
    setClockBusy(false);
    if (!res.ok) {
      setStatusMsg(d.error ?? "Could not update attendance.");
      await loadOverview();
      return;
    }
    if (d.suggestedOt > 0) {
      setStatusMsg(`Checked out! Auto-added ${d.suggestedOt}h overtime.`);
    }
    await loadOverview();
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwMessage(null);
    if (newPassword.length < 6) {
      setPwMessage("Password must be at least 6 characters.");
      return;
    }

    setPwBusy(true);
    if (!configured) {
      setTimeout(() => {
        setPwBusy(false);
        setNewPassword("");
        setPwMessage("Password updated (preview mode).");
      }, 250);
      return;
    }

    const res = await fetch("/api/me/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ new_password: newPassword }),
    });
    const data = await res.json();
    setPwBusy(false);
    if (res.ok) {
      setNewPassword("");
      setPwMessage("Password changed! Temporary password permanently cleared.");
    } else {
      setPwMessage(data.error ?? "Could not change password.");
    }
  }

  async function handleSignOut() {
    if (configured) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    router.push("/erp/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#F5F5F4] pb-24">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-stone-200 bg-white px-4">
        <div className="leading-tight">
          <h1 className="text-sm font-extrabold text-stone-900">{workerName}</h1>
          <p className="text-[11px] font-medium text-wood-700">
            Shivam Wood Works · {empCode}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </header>

      <main className="mx-auto max-w-md px-4 pt-5">
        {tab === "attendance" && (
          <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-card">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Today&apos;s Attendance
            </p>
            <p className="mt-2 text-2xl font-extrabold text-stone-900">
              {checkOut ? "Shift Completed" : checkIn ? "On Duty" : "Not Checked In"}
            </p>

            {/* Live Running Shift Timer */}
            {checkIn && !checkOut && (
              <div className="mx-auto mt-3 inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-lg font-extrabold tabular-nums text-emerald-800">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                {elapsed}
              </div>
            )}

            <p className="mt-2 text-xs text-stone-500">
              Check-in: {formatTimeIN(checkIn)} · Check-out: {formatTimeIN(checkOut)}
            </p>

            {/* Status badges: Late / Geofence */}
            {todayRecord && (
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {todayRecord.is_late && (
                  <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[10px] font-bold text-orange-800">
                    Late Check-In
                  </span>
                )}
                {todayRecord.check_in_inside_fence === true && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                    <MapPin className="h-3 w-3" />
                    At Workshop ({formatDistance(todayRecord.check_in_distance_m)})
                  </span>
                )}
                {todayRecord.check_in_inside_fence === false && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-800">
                    <MapPin className="h-3 w-3" />
                    Remote ({formatDistance(todayRecord.check_in_distance_m)})
                  </span>
                )}
              </div>
            )}

            {gpsStatus && (
              <p className="mt-2 text-[11px] font-semibold text-stone-500">{gpsStatus}</p>
            )}
            {statusMsg && (
              <p className="mt-3 rounded-xl bg-amber-50 p-2.5 text-xs font-semibold text-amber-900">
                {statusMsg}
              </p>
            )}

            <div className="mt-6">
              {!checkIn ? (
                <button
                  type="button"
                  disabled={clockBusy}
                  onClick={() => handleClockAction("check_in")}
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-60"
                >
                  <LogIn className="h-5 w-5" />
                  {clockBusy ? "Checking In..." : "Check In Now"}
                </button>
              ) : !checkOut ? (
                <button
                  type="button"
                  disabled={clockBusy}
                  onClick={() => handleClockAction("check_out")}
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-wood-700 text-base font-bold text-cream shadow-sm hover:bg-wood-800 active:scale-[0.98] disabled:opacity-60"
                >
                  <LogOut className="h-5 w-5" />
                  {clockBusy ? "Checking Out..." : "Check Out Now"}
                </button>
              ) : (
                <div className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-50 text-sm font-bold text-emerald-800">
                  <CheckCircle2 className="h-5 w-5" />
                  Attendance Recorded
                </div>
              )}
            </div>

            <p className="mt-4 text-[11px] text-stone-500">
              No owner approval needed. GPS checks your workshop distance automatically when enabled.
            </p>
          </div>
        )}

        {tab === "hours" && (
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-stone-900">My Hours (This Month)</h2>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: "Full Days", value: String(summary.fullDays) },
                { label: "Half Days", value: String(summary.halfDays) },
                { label: "Overtime", value: `${summary.otHours}h` },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-stone-200 bg-white p-3.5 text-center shadow-card"
                >
                  <p className="text-lg font-extrabold tabular-nums text-stone-900">{s.value}</p>
                  <p className="text-[11px] font-medium text-stone-500">{s.label}</p>
                </div>
              ))}
            </div>

            <div className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-card">
              {attendanceList.length === 0 ? (
                <p className="p-5 text-center text-xs text-stone-500">
                  No attendance entries yet this month.
                </p>
              ) : (
                attendanceList.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between px-4 py-3 text-xs">
                    <div>
                      <p className="font-bold text-stone-900">
                        {formatDateIN(rec.work_date)}
                        {rec.is_late && (
                          <span className="ml-1.5 rounded bg-orange-100 px-1.5 py-0.5 text-[9px] font-bold text-orange-800">
                            LATE
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {formatTimeIN(rec.check_in)} – {formatTimeIN(rec.check_out)}
                        {rec.ot_hours > 0 ? ` · +${rec.ot_hours}h OT` : ""}
                      </p>
                      {rec.edit_note && (
                        <p className="text-[10px] font-semibold text-amber-700">
                          Owner note: {rec.edit_note}
                        </p>
                      )}
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase",
                        rec.status === "present"
                          ? "bg-emerald-50 text-emerald-700"
                          : rec.status === "half_day"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-rose-50 text-rose-700"
                      )}
                    >
                      {rec.status.replace("_", " ")}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === "salary" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Estimated Payable (This Month)
              </p>
              <p className="mt-1 text-3xl font-extrabold tabular-nums text-wood-900">
                {formatINR(summary.netPayable)}
              </p>
              <p className="mt-1 text-xs text-rose-700">
                Total Advances Taken: <strong>{formatINR(summary.advancesTotal)}</strong>
              </p>
            </div>

            {advances.length > 0 && (
              <div className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-card">
                <p className="bg-stone-50 px-4 py-2 text-[11px] font-bold uppercase text-stone-500">
                  My Advances (This Month)
                </p>
                {advances.map((a) => (
                  <div key={a.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-stone-800">{formatDateIN(a.advance_date)}</p>
                      {a.note && <p className="text-[10px] text-stone-500">{a.note}</p>}
                    </div>
                    <span className="font-extrabold tabular-nums text-rose-700">
                      {formatINR(a.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={handlePasswordChange}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-wood-700" />
                <h2 className="text-sm font-bold text-stone-900">Change My Password</h2>
              </div>
              <p className="mt-1 text-xs text-stone-500">
                Once changed, your temporary password is permanently removed.
              </p>
              <input
                type="password"
                minLength={6}
                required
                placeholder="New password (min 6 characters)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-3 h-11 w-full rounded-xl border border-stone-300 px-3 text-sm outline-none focus:border-wood-600"
              />
              {pwMessage && (
                <p className="mt-2 text-xs font-semibold text-emerald-700">{pwMessage}</p>
              )}
              <button
                type="submit"
                disabled={pwBusy}
                className="mt-3 h-11 w-full rounded-xl bg-wood-700 text-xs font-bold text-cream disabled:opacity-60"
              >
                {pwBusy ? "Updating..." : "Update Password"}
              </button>
            </form>
          </div>
        )}
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-stone-200 bg-white shadow-nav">
        {[
          { id: "attendance" as const, label: "Attendance", icon: CheckCircle2 },
          { id: "hours" as const, label: "My Hours", icon: Clock },
          { id: "salary" as const, label: "Salary & ID", icon: Wallet },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold",
                active ? "text-wood-700" : "text-stone-500"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
