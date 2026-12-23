"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Check,
  FileText,
  History,
  Loader2,
  MapPin,
  Phone,
  Upload,
} from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { formatDistance } from "@/lib/geo";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type {
  AttendanceRecord,
  AttendanceStatus,
  EmployeeProfileFull,
  PayType,
  RateHistoryEntry,
  SalaryAdvance,
  SalarySlip,
} from "@/lib/types";
import { cn, formatDateIN, formatINR, formatTimeIN, getTodayIST } from "@/lib/utils";

export default function EmployeeProfilePage() {
  const params = useParams<{ id: string }>();
  const workerId = params.id;
  const configured = isSupabaseConfigured();

  const [month, setMonth] = useState(getTodayIST().slice(0, 7));
  const [employee, setEmployee] = useState<EmployeeProfileFull | null>(null);
  const [stats, setStats] = useState({
    fullDays: 0,
    halfDays: 0,
    absentDays: 0,
    lateCount: 0,
    otHours: 0,
    remoteCount: 0,
    monthAdvances: 0,
    carryForwardBalance: 0,
    lifetimeEarned: 0,
  });
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [advances, setAdvances] = useState<SalaryAdvance[]>([]);
  const [slips, setSlips] = useState<SalarySlip[]>([]);
  const [rateHistory, setRateHistory] = useState<RateHistoryEntry[]>([]);

  // Editable Profile State
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [address, setAddress] = useState("");
  const [idDocLabel, setIdDocLabel] = useState("Aadhaar Card");
  const [payType, setPayType] = useState<PayType>("monthly");
  const [baseRate, setBaseRate] = useState("0");
  const [otRate, setOtRate] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [rateNote, setRateNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docSignedUrl, setDocSignedUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Day edit modal
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>("present");
  const [editOt, setEditOt] = useState("0");
  const [editNote, setEditNote] = useState("");

  async function loadProfile() {
    if (!configured) {
      setEmployee({
        id: workerId,
        role: "worker",
        employee_code: "SWW-001",
        full_name: "Ramesh Yadav",
        phone: "9800000001",
        emergency_contact: "9800000099",
        address: "Shelar, Bhiwandi",
        id_doc_label: "Aadhaar Card",
        pay_type: "monthly",
        base_rate: 15000,
        ot_rate: 80,
        must_change_password: false,
        is_active: true,
        joined_at: "2024-06-01",
        created_at: new Date().toISOString(),
      });
      setFullName("Ramesh Yadav");
      setPhone("9800000001");
      setEmergencyContact("9800000099");
      setAddress("Shelar, Bhiwandi");
      setPayType("monthly");
      setBaseRate("15000");
      setOtRate("80");
      return;
    }

    const res = await fetch(`/api/erp/employees/${workerId}?month=${month}`);
    if (!res.ok) return;
    const d = await res.json();
    const emp = d.employee as EmployeeProfileFull;
    setEmployee(emp);
    setStats(d.stats);
    setAttendance(d.attendance ?? []);
    setAdvances(d.advances ?? []);
    setSlips(d.slips ?? []);
    setRateHistory(d.rateHistory ?? []);
    setFullName(emp.full_name);
    setPhone(emp.phone ?? "");
    setEmergencyContact(emp.emergency_contact ?? "");
    setAddress(emp.address ?? "");
    setIdDocLabel(emp.id_doc_label ?? "Aadhaar Card");
    setPayType(emp.pay_type);
    setBaseRate(String(emp.base_rate));
    setOtRate(String(emp.ot_rate));
    setIsActive(emp.is_active);
  }

  useEffect(() => {
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workerId, month]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    if (configured) {
      const res = await fetch(`/api/erp/employees/${workerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          phone: phone || null,
          emergency_contact: emergencyContact || null,
          address: address || null,
          id_doc_label: idDocLabel || null,
          pay_type: payType,
          base_rate: Number(baseRate) || 0,
          ot_rate: Number(otRate) || 0,
          is_active: isActive,
          rate_change_note: rateNote || undefined,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setRateNote("");
        await loadProfile();
        notify(d.rateLogged ? "Profile saved & salary revision logged!" : "Profile updated.");
      }
    } else {
      notify("Profile saved (preview mode).");
    }
    setSaving(false);
  }

  async function handleUploadDoc(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !configured) return;
    setUploadingDoc(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("label", idDocLabel || "ID Proof");
    const res = await fetch(`/api/erp/employees/${workerId}/document`, {
      method: "POST",
      body: fd,
    });
    setUploadingDoc(false);
    if (res.ok) {
      await loadProfile();
      notify("ID document uploaded securely.");
    } else {
      notify("Upload failed (ensure 'employee-docs' bucket exists in Supabase).");
    }
  }

  async function handleViewDoc() {
    if (!configured) return;
    const res = await fetch(`/api/erp/employees/${workerId}/document`);
    const d = await res.json();
    if (d.url) {
      setDocSignedUrl(d.url);
      window.open(d.url, "_blank", "noopener,noreferrer");
    }
  }

  async function handleSaveDayOverride(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDate) return;
    if (configured) {
      await fetch("/api/erp/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          worker_id: workerId,
          work_date: editingDate,
          status: editStatus,
          ot_hours: Number(editOt) || 0,
          edit_note: editNote || "Updated on calendar",
        }),
      });
      await loadProfile();
    }
    setEditingDate(null);
    notify(`Updated attendance for ${editingDate}.`);
  }

  // Build calendar cells
  const [yr, mo] = month.split("-").map(Number);
  const daysInMonth = new Date(yr, mo, 0).getDate();
  const firstWeekday = new Date(yr, mo - 1, 1).getDay();
  const byDate = new Map(attendance.map((r) => [r.work_date, r]));

  return (
    <ErpShell
      title={employee?.full_name ?? "Employee Profile"}
      subtitle={`${employee?.employee_code ?? ""} · Complete HR Profile & Calendar`}
      showSetupBanner={!configured}
    >
      <Link
        href="/erp/employees"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-wood-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Employees
      </Link>

      {toast && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <Check className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Full Days", value: String(stats.fullDays), color: "text-emerald-700" },
          { label: "Half Days", value: String(stats.halfDays), color: "text-amber-700" },
          { label: "Late Marks", value: String(stats.lateCount), color: "text-orange-700" },
          { label: "OT Hours", value: `${stats.otHours}h`, color: "text-purple-700" },
          { label: "Remote GPS", value: String(stats.remoteCount), color: "text-blue-700" },
          { label: "Upad Balance", value: formatINR(stats.carryForwardBalance), color: "text-rose-700" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-stone-200 bg-white p-3 shadow-card">
            <p className="text-[10px] font-bold uppercase text-stone-400">{s.label}</p>
            <p className={cn("mt-1 text-lg font-extrabold tabular-nums", s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Visual Monthly Attendance Calendar */}
      <section className="mt-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-wood-700" />
            <h2 className="text-sm font-bold text-stone-900">Monthly Attendance Calendar</h2>
          </div>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-9 rounded-xl border border-stone-300 px-2.5 text-xs font-bold"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-3 text-[10px] font-bold text-stone-500">
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-emerald-500" /> Present</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-amber-400" /> Half-Day</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-rose-500" /> Absent</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-orange-500" /> Late</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-purple-600" /> OT</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-600" /> Remote GPS</span>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold text-stone-400">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div className="mt-1.5 grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstWeekday }).map((_, i) => (
            <div key={`pad-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1;
            const iso = `${month}-${String(day).padStart(2, "0")}`;
            const rec = byDate.get(iso);
            const cellStyle = !rec
              ? "border-stone-200 bg-stone-50 text-stone-500"
              : rec.status === "present"
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : rec.status === "half_day"
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : "border-rose-300 bg-rose-50 text-rose-900";

            return (
              <button
                key={iso}
                type="button"
                onClick={() => {
                  setEditingDate(iso);
                  setEditStatus(rec?.status ?? "present");
                  setEditOt(String(rec?.ot_hours ?? 0));
                  setEditNote(rec?.edit_note ?? "");
                }}
                className={cn(
                  "flex min-h-[54px] flex-col items-center justify-between rounded-xl border p-1.5 transition hover:ring-2 hover:ring-wood-300",
                  cellStyle
                )}
              >
                <span className="text-xs font-extrabold tabular-nums">{day}</span>
                <div className="flex items-center gap-0.5">
                  {rec?.is_late && <span className="h-1.5 w-1.5 rounded-full bg-orange-500" title="Late" />}
                  {(rec?.ot_hours ?? 0) > 0 && <span className="h-1.5 w-1.5 rounded-full bg-purple-600" title="Overtime" />}
                  {rec?.check_in_inside_fence === false && <span className="h-1.5 w-1.5 rounded-full bg-blue-600" title="Remote GPS" />}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Day Edit Modal */}
      {editingDate && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <form
            onSubmit={handleSaveDayOverride}
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl space-y-3"
          >
            <h3 className="text-sm font-extrabold text-stone-900">
              Edit Attendance · {formatDateIN(editingDate)}
            </h3>
            {byDate.get(editingDate)?.check_in && (
              <p className="text-[11px] text-stone-500">
                Clocked: {formatTimeIN(byDate.get(editingDate)!.check_in)} –{" "}
                {formatTimeIN(byDate.get(editingDate)!.check_out)}
                {byDate.get(editingDate)?.check_in_distance_m !== null &&
                  byDate.get(editingDate)?.check_in_distance_m !== undefined && (
                    <span className="ml-1 inline-flex items-center gap-0.5 font-semibold">
                      <MapPin className="h-3 w-3" />
                      {formatDistance(byDate.get(editingDate)?.check_in_distance_m)}
                    </span>
                  )}
              </p>
            )}
            <div className="grid grid-cols-3 gap-2">
              {(["present", "half_day", "absent"] as AttendanceStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setEditStatus(st)}
                  className={cn(
                    "h-10 rounded-xl border text-xs font-bold",
                    editStatus === st ? "border-wood-700 bg-wood-700 text-cream" : "border-stone-200 text-stone-600"
                  )}
                >
                  {st === "present" ? "Present" : st === "half_day" ? "Half-Day" : "Absent"}
                </button>
              ))}
            </div>
            <input
              type="number"
              step="0.5"
              min="0"
              placeholder="Overtime hours"
              value={editOt}
              onChange={(e) => setEditOt(e.target.value)}
              className="h-10 w-full rounded-xl border border-stone-300 px-3 text-xs font-bold tabular-nums"
            />
            <input
              placeholder="Reason for edit"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              className="h-10 w-full rounded-xl border border-stone-300 px-3 text-xs"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingDate(null)}
                className="h-10 flex-1 rounded-xl border border-stone-200 text-xs font-bold text-stone-600"
              >
                Cancel
              </button>
              <button type="submit" className="h-10 flex-1 rounded-xl bg-wood-700 text-xs font-bold text-cream">
                Save Day
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Profile Editor & Rate History */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <form
          onSubmit={handleSaveProfile}
          className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-card"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-stone-900">Employee Details &amp; Pay</h2>
            {phone && (
              <a
                href={`tel:+91${phone.replace(/\D/g, "").slice(-10)}`}
                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700"
              >
                <Phone className="h-3.5 w-3.5" />
                Call
              </a>
            )}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="h-10 rounded-xl border border-stone-300 px-3 text-xs font-semibold" />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="h-10 rounded-xl border border-stone-300 px-3 text-xs" />
            <input value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} placeholder="Emergency Contact" className="h-10 rounded-xl border border-stone-300 px-3 text-xs" />
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Home Address" className="h-10 rounded-xl border border-stone-300 px-3 text-xs" />
            <select value={payType} onChange={(e) => setPayType(e.target.value as PayType)} className="h-10 rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold">
              <option value="monthly">Monthly Salary</option>
              <option value="daily">Daily Wage</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" value={baseRate} onChange={(e) => setBaseRate(e.target.value)} placeholder="Rate ₹" className="h-10 rounded-xl border border-stone-300 px-2.5 text-xs font-bold tabular-nums" />
              <input type="number" value={otRate} onChange={(e) => setOtRate(e.target.value)} placeholder="OT ₹/hr" className="h-10 rounded-xl border border-stone-300 px-2.5 text-xs font-bold tabular-nums" />
            </div>
          </div>
          <input value={rateNote} onChange={(e) => setRateNote(e.target.value)} placeholder="Note if revising salary (saved in rate history)" className="h-9 w-full rounded-xl border border-stone-200 px-3 text-xs" />
          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded accent-wood-700" />
              Active Employee
            </label>
            <button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-wood-700 px-5 text-xs font-bold text-cream">
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Profile
            </button>
          </div>
        </form>

        {/* Private ID Document Vault + Rate History */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-wood-700" />
              <h2 className="text-sm font-bold text-stone-900">Private ID Document Vault</h2>
            </div>
            <p className="mt-1 text-[11px] text-stone-500">
              Stored privately in Supabase — visible strictly to Owner.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input value={idDocLabel} onChange={(e) => setIdDocLabel(e.target.value)} placeholder="e.g. Aadhaar Card" className="h-9 flex-1 rounded-xl border border-stone-300 px-3 text-xs" />
              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-wood-900 px-3 text-xs font-bold text-cream">
                {uploadingDoc ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                Upload
                <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleUploadDoc} />
              </label>
              {(employee?.id_doc_url || docSignedUrl) && (
                <button type="button" onClick={handleViewDoc} className="h-9 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-stone-800">
                  View ID
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-wood-700" />
              <h2 className="text-sm font-bold text-stone-900">Salary / Rate Revision History</h2>
            </div>
            <div className="mt-3 divide-y divide-stone-100 text-xs">
              {rateHistory.length === 0 ? (
                <p className="py-2 text-stone-500">No rate changes recorded yet.</p>
              ) : (
                rateHistory.map((rh) => (
                  <div key={rh.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-bold text-stone-800">
                        {formatINR(rh.old_rate)} → {formatINR(rh.new_rate)}
                      </p>
                      <p className="text-[10px] text-stone-500">
                        {formatDateIN(rh.effective_date)} · {rh.note ?? "Updated"}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold uppercase text-wood-700">{rh.pay_type}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Advances & Slips */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
          <h2 className="text-sm font-bold text-stone-900">Advance (Upad) History</h2>
          <div className="mt-3 divide-y divide-stone-100 text-xs">
            {advances.length === 0 ? (
              <p className="py-2 text-stone-500">No advances recorded.</p>
            ) : (
              advances.slice(0, 10).map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-semibold text-stone-800">{formatDateIN(a.advance_date)}</p>
                    <p className="text-[10px] text-stone-500">{a.mode.toUpperCase()} {a.note ? `· ${a.note}` : ""}</p>
                  </div>
                  <span className="font-extrabold tabular-nums text-rose-700">{formatINR(a.amount)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
          <h2 className="text-sm font-bold text-stone-900">Salary Slips</h2>
          <div className="mt-3 divide-y divide-stone-100 text-xs">
            {slips.length === 0 ? (
              <p className="py-2 text-stone-500">No monthly salary slips yet.</p>
            ) : (
              slips.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-bold text-stone-900">{s.month}</p>
                    <p className="text-[10px] text-stone-500">
                      {s.full_days}P · {s.half_days}H · {s.ot_hours}h OT
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold tabular-nums text-emerald-700">{formatINR(s.net_payable)}</p>
                    <p className="text-[10px] font-bold uppercase text-stone-400">{s.workflow_status ?? s.paid_status}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </ErpShell>
  );
}
