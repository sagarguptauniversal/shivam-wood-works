"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Check,
  Download,
  Eye,
  EyeOff,
  FileDown,
  HandCoins,
  Loader2,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { formatDistance } from "@/lib/geo";
import { downloadCsv } from "@/lib/reports";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type {
  AttendanceRecord,
  AttendanceStatus,
  PayType,
  PaymentMode,
  SalaryAdvance,
  SalarySlip,
} from "@/lib/types";
import { buildWhatsAppUrl, cn, formatDateIN, formatINR, getTodayIST } from "@/lib/utils";

type Tab = "team" | "daily" | "matrix" | "advances" | "payroll";

interface EmployeeRow {
  id: string;
  employee_code: string;
  full_name: string;
  phone: string | null;
  pay_type: PayType;
  base_rate: number;
  ot_rate: number;
  must_change_password: boolean;
  temp_password: string | null;
}

interface AttendanceRow {
  worker_id: string;
  employee_code: string;
  full_name: string;
  work_date: string;
  status: AttendanceStatus;
  check_in: string;
  check_out: string;
  ot_hours: number;
  is_late?: boolean;
  check_in_inside_fence?: boolean | null;
  check_in_distance_m?: number | null;
  edit_note: string;
}

interface PayrollRow extends SalarySlip {
  phone?: string | null;
  late_count?: number;
}

function isoToTimeHHMM(val: string | null): string {
  if (!val) return "";
  if (/^\d{2}:\d{2}$/.test(val)) return val;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(new Date(val));
  } catch {
    return "";
  }
}

export default function EmployeesPage() {
  const configured = isSupabaseConfigured();
  const [tab, setTab] = useState<Tab>("team");
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [matrixRecords, setMatrixRecords] = useState<AttendanceRecord[]>([]);
  const [matrixDays, setMatrixDays] = useState(30);
  const [advances, setAdvances] = useState<
    Array<SalaryAdvance & { employee_code?: string | null; worker_phone?: string | null }>
  >([]);
  const [slips, setSlips] = useState<PayrollRow[]>([]);

  const [selectedDate, setSelectedDate] = useState(getTodayIST());
  const [selectedMonth, setSelectedMonth] = useState(getTodayIST().slice(0, 7));
  const [advFilterWorker, setAdvFilterWorker] = useState("");

  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Add Employee form
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [payType, setPayType] = useState<PayType>("monthly");
  const [baseRate, setBaseRate] = useState("");
  const [otRate, setOtRate] = useState("70");
  const [saving, setSaving] = useState(false);

  // Advance form
  const [advWorkerId, setAdvWorkerId] = useState("");
  const [advAmount, setAdvAmount] = useState("");
  const [advMode, setAdvMode] = useState<PaymentMode>("cash");
  const [advNote, setAdvNote] = useState("");

  // Inline bonus/deduction edits per worker inside Payroll
  const [payrollEdits, setPayrollEdits] = useState<
    Record<string, { bonus: string; deduction: string; paid: string; mode: PaymentMode }>
  >({});

  function notify(msg: string) {
    setMessage(msg);
    setTimeout(() => setMessage(null), 3200);
  }

  async function loadEmployees() {
    if (!configured) {
      if (employees.length === 0) {
        setEmployees([
          {
            id: "demo-1",
            employee_code: "SWW-001",
            full_name: "Ramesh Yadav",
            phone: "9800000001",
            pay_type: "monthly",
            base_rate: 15000,
            ot_rate: 80,
            must_change_password: true,
            temp_password: "Km7pQ9rX",
          },
          {
            id: "demo-2",
            employee_code: "SWW-002",
            full_name: "Suresh Sharma",
            phone: "9800000002",
            pay_type: "daily",
            base_rate: 550,
            ot_rate: 70,
            must_change_password: false,
            temp_password: null,
          },
        ]);
      }
      return;
    }
    const res = await fetch("/api/employees");
    if (res.ok) setEmployees((await res.json()).employees ?? []);
  }

  async function loadAttendance(date: string) {
    if (!configured) {
      setAttendance([
        {
          worker_id: "demo-1",
          employee_code: "SWW-001",
          full_name: "Ramesh Yadav",
          work_date: date,
          status: "present",
          check_in: "09:05",
          check_out: "18:30",
          ot_hours: 1.5,
          is_late: false,
          check_in_inside_fence: true,
          check_in_distance_m: 38,
          edit_note: "",
        },
        {
          worker_id: "demo-2",
          employee_code: "SWW-002",
          full_name: "Suresh Sharma",
          work_date: date,
          status: "half_day",
          check_in: "09:32",
          check_out: "13:45",
          ot_hours: 0,
          is_late: true,
          check_in_inside_fence: false,
          check_in_distance_m: 1420,
          edit_note: "Left early",
        },
      ]);
      return;
    }
    const res = await fetch(`/api/erp/attendance?date=${date}`);
    if (res.ok) {
      const d = await res.json();
      setAttendance(
        (d.rows ?? []).map((r: Record<string, unknown>) => ({
          worker_id: String(r.worker_id),
          employee_code: String(r.employee_code ?? ""),
          full_name: String(r.full_name),
          work_date: String(r.work_date),
          status: r.status as AttendanceStatus,
          check_in: isoToTimeHHMM(r.check_in as string | null),
          check_out: isoToTimeHHMM(r.check_out as string | null),
          ot_hours: Number(r.ot_hours ?? 0),
          is_late: Boolean(r.is_late),
          check_in_inside_fence: (r.check_in_inside_fence as boolean | null) ?? null,
          check_in_distance_m: (r.check_in_distance_m as number | null) ?? null,
          edit_note: String(r.edit_note ?? ""),
        }))
      );
    }
  }

  async function loadMatrix(month: string) {
    const [y, m] = month.split("-").map(Number);
    setMatrixDays(new Date(y, m, 0).getDate());
    if (!configured) return;
    const res = await fetch(`/api/erp/attendance/month?month=${month}`);
    if (res.ok) {
      const d = await res.json();
      setMatrixDays(Number(d.daysInMonth ?? 30));
      setMatrixRecords(d.records ?? []);
    }
  }

  async function loadAdvances(month: string) {
    if (!configured) return;
    const q = advFilterWorker ? `&worker_id=${advFilterWorker}` : "";
    const res = await fetch(`/api/erp/advances?month=${month}${q}`);
    if (res.ok) setAdvances((await res.json()).advances ?? []);
  }

  async function loadPayroll(month: string) {
    if (!configured) return;
    const res = await fetch(`/api/erp/payroll?month=${month}`);
    if (res.ok) {
      const d = await res.json();
      const rows = (d.summaries ?? []) as PayrollRow[];
      setSlips(rows);
      const map: Record<string, { bonus: string; deduction: string; paid: string; mode: PaymentMode }> = {};
      for (const s of rows) {
        map[s.worker_id] = {
          bonus: String(s.bonus_amount ?? 0),
          deduction: String(s.deduction_amount ?? 0),
          paid: String(s.paid_amount ?? s.net_payable ?? 0),
          mode: (s.payment_mode as PaymentMode) ?? "cash",
        };
      }
      setPayrollEdits(map);
    }
  }

  useEffect(() => {
    loadEmployees();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab === "daily") loadAttendance(selectedDate);
    if (tab === "matrix") loadMatrix(selectedMonth);
    if (tab === "advances") loadAdvances(selectedMonth);
    if (tab === "payroll") loadPayroll(selectedMonth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, selectedDate, selectedMonth, advFilterWorker]);

  async function handleAddEmployee(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    if (!configured) {
      const code = `SWW-${String(employees.length + 1).padStart(3, "0")}`;
      setEmployees((prev) => [
        ...prev,
        {
          id: `demo-${Date.now()}`,
          employee_code: code,
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          pay_type: payType,
          base_rate: Number(baseRate) || 0,
          ot_rate: Number(otRate) || 0,
          must_change_password: true,
          temp_password: Math.random().toString(36).slice(-8),
        },
      ]);
      setFullName("");
      setPhone("");
      setBaseRate("");
      setShowAddForm(false);
      setSaving(false);
      notify(`Created ${code}.`);
      return;
    }

    const res = await fetch("/api/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: fullName,
        phone,
        pay_type: payType,
        base_rate: Number(baseRate) || 0,
        ot_rate: Number(otRate) || 0,
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (res.ok && data.employee) {
      setEmployees((prev) => [...prev, data.employee]);
      setRevealedIds((prev) => ({ ...prev, [data.employee.id]: true }));
      setFullName("");
      setPhone("");
      setBaseRate("");
      setShowAddForm(false);
      notify(`Created ${data.employee.employee_code} with temporary password.`);
    } else {
      notify(data.error ?? "Failed to add employee.");
    }
  }

  async function handleResetPassword(emp: EmployeeRow) {
    if (!configured) {
      setEmployees((prev) =>
        prev.map((row) =>
          row.id === emp.id
            ? { ...row, temp_password: Math.random().toString(36).slice(-8), must_change_password: true }
            : row
        )
      );
      setRevealedIds((prev) => ({ ...prev, [emp.id]: true }));
      return;
    }
    const res = await fetch(`/api/employees/${emp.id}/reset-password`, { method: "POST" });
    const data = await res.json();
    if (res.ok && data.temp_password) {
      setEmployees((prev) =>
        prev.map((row) =>
          row.id === emp.id
            ? { ...row, temp_password: data.temp_password, must_change_password: true }
            : row
        )
      );
      setRevealedIds((prev) => ({ ...prev, [emp.id]: true }));
      notify(`Reset temporary password for ${emp.employee_code}.`);
    }
  }

  async function saveAttendanceOverride(row: AttendanceRow) {
    setBusyId(row.worker_id);
    if (configured) {
      const res = await fetch("/api/erp/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          worker_id: row.worker_id,
          work_date: row.work_date,
          status: row.status,
          check_in: row.check_in || null,
          check_out: row.check_out || null,
          ot_hours: row.ot_hours,
          edit_note: row.edit_note || "Updated by owner",
        }),
      });
      if (res.ok) notify(`Saved attendance for ${row.full_name}.`);
    } else {
      notify(`Updated ${row.full_name} (preview mode).`);
    }
    setBusyId(null);
  }

  async function handleGiveAdvance(e: React.FormEvent) {
    e.preventDefault();
    const wid = advWorkerId || employees[0]?.id;
    const amt = Number(advAmount) || 0;
    if (!wid || amt <= 0) return;

    if (!configured) {
      const w = employees.find((x) => x.id === wid);
      setAdvances((prev) => [
        {
          id: `adv-${Date.now()}`,
          worker_id: wid,
          worker_name: w?.full_name ?? "Worker",
          employee_code: w?.employee_code,
          worker_phone: w?.phone,
          amount: amt,
          mode: advMode,
          advance_date: getTodayIST(),
          note: advNote || null,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setAdvAmount("");
      setAdvNote("");
      notify("Advance recorded.");
      return;
    }

    const res = await fetch("/api/erp/advances", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        worker_id: wid,
        amount: amt,
        mode: advMode,
        advance_date: getTodayIST(),
        note: advNote,
      }),
    });
    if (res.ok) {
      setAdvAmount("");
      setAdvNote("");
      await loadAdvances(selectedMonth);
      notify("Advance (Upad) saved.");
    }
  }

  async function handleDeleteAdvance(id: string) {
    setAdvances((prev) => prev.filter((a) => a.id !== id));
    if (!configured) return;
    await fetch(`/api/erp/advances?id=${id}`, { method: "DELETE" });
    notify("Advance removed.");
  }

  async function handlePayrollUpdate(
    slip: PayrollRow,
    workflowStatus: "draft" | "approved" | "paid"
  ) {
    if (!configured) return;
    const edit = payrollEdits[slip.worker_id] ?? {
      bonus: "0",
      deduction: "0",
      paid: String(slip.net_payable),
      mode: "cash" as PaymentMode,
    };
    setBusyId(slip.worker_id);
    const res = await fetch("/api/erp/payroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        worker_id: slip.worker_id,
        month: selectedMonth,
        bonus_amount: Number(edit.bonus) || 0,
        deduction_amount: Number(edit.deduction) || 0,
        workflow_status: workflowStatus,
        paid_amount: workflowStatus === "paid" ? Number(edit.paid) || slip.net_payable : 0,
        payment_mode: edit.mode,
        log_to_daybook: workflowStatus === "paid",
      }),
    });
    setBusyId(null);
    if (res.ok) {
      await loadPayroll(selectedMonth);
      notify(
        workflowStatus === "paid"
          ? `${slip.worker_name} paid & logged to Daybook!`
          : `Slip updated to ${workflowStatus.toUpperCase()}.`
      );
    }
  }

  async function handleGenerateAllSlips() {
    if (!configured) return;
    setBusyId("bulk");
    const res = await fetch("/api/erp/payroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bulk_all: true, month: selectedMonth }),
    });
    setBusyId(null);
    if (res.ok) {
      await loadPayroll(selectedMonth);
      notify(`Generated draft slips for ${selectedMonth}.`);
    }
  }

  function handleExportPayrollCsv() {
    downloadCsv(
      `ShivamWoodWorks_Payroll_${selectedMonth}.csv`,
      ["Code", "Employee", "Full Days", "Half Days", "Absent", "OT Hrs", "Earned", "OT Amt", "Bonus", "Deduction", "Advances", "Carry In", "Net Payable", "Carry Out", "Status"],
      slips.map((s) => [
        s.employee_code ?? "",
        s.worker_name ?? "",
        s.full_days,
        s.half_days,
        s.absent_days,
        s.ot_hours,
        s.earned_amount,
        s.ot_amount,
        s.bonus_amount ?? 0,
        s.deduction_amount ?? 0,
        s.advances_total,
        s.carry_forward_in ?? 0,
        s.net_payable,
        s.carry_forward_out ?? 0,
        s.workflow_status ?? s.paid_status,
      ])
    );
  }

  async function handlePayslipAction(slip: SalarySlip, mode: "preview" | "download") {
    const mod = await import("@/lib/pdf-payslip");
    const params = {
      slip,
      workerName: slip.worker_name ?? "Worker",
      employeeCode: slip.employee_code ?? "SWW",
      payType: slip.pay_type ?? "monthly",
      baseRate: slip.base_rate ?? 0,
    };
    if (mode === "preview") await mod.previewPayslipPdf(params);
    else await mod.downloadPayslipPdf(params);
  }

  return (
    <ErpShell
      title="Employees & Payroll"
      subtitle="Profiles, calendar matrix, GPS check-in, upad & full payroll"
      showSetupBanner={!configured}
    >
      {message && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <Check className="h-4 w-4 shrink-0" />
          {message}
        </div>
      )}

      {/* 5 Tabs */}
      <div className="grid grid-cols-5 gap-1 rounded-2xl border border-stone-200 bg-white p-1 shadow-card">
        {(
          [
            { id: "team", label: "Team" },
            { id: "daily", label: "Daily" },
            { id: "matrix", label: "Matrix" },
            { id: "advances", label: "Upad" },
            { id: "payroll", label: "Payroll" },
          ] as { id: Tab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "rounded-xl px-1.5 py-2 text-[11px] font-bold transition sm:text-xs",
              tab === t.id ? "bg-wood-700 text-cream shadow-sm" : "text-stone-600 hover:bg-stone-50"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: TEAM & CREDENTIALS */}
      {tab === "team" && (
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-stone-500">
              Tap any employee card to open their full profile, ID vault &amp; calendar.
            </p>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-wood-700 px-4 text-xs font-bold text-cream"
            >
              <Plus className="h-4 w-4" />
              Add Staff
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddEmployee}
              className="mt-4 grid gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-card sm:grid-cols-2"
            >
              <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="h-11 rounded-xl border border-stone-300 px-3 text-sm" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)" className="h-11 rounded-xl border border-stone-300 px-3 text-sm" />
              <select value={payType} onChange={(e) => setPayType(e.target.value as PayType)} className="h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm">
                <option value="monthly">Fixed Monthly Salary</option>
                <option value="daily">Daily Wage</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input required type="number" min="0" value={baseRate} onChange={(e) => setBaseRate(e.target.value)} placeholder={payType === "monthly" ? "Monthly ₹" : "Daily ₹"} className="h-11 rounded-xl border border-stone-300 px-3 text-sm tabular-nums" />
                <input type="number" min="0" value={otRate} onChange={(e) => setOtRate(e.target.value)} placeholder="OT ₹/hr" className="h-11 rounded-xl border border-stone-300 px-3 text-sm tabular-nums" />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2">
                <button type="button" onClick={() => setShowAddForm(false)} className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-xl bg-wood-700 px-5 py-2 text-xs font-bold text-cream disabled:opacity-60">
                  {saving ? "Creating..." : "Create & Generate ID"}
                </button>
              </div>
            </form>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {employees.map((emp) => {
              const revealed = Boolean(revealedIds[emp.id]);
              const shareUrl = emp.phone
                ? buildWhatsAppUrl(
                    emp.phone,
                    `Hello ${emp.full_name},\nYour Shivam Wood Works ERP login:\nEmployee ID: ${emp.employee_code}\nTemp Password: ${emp.temp_password ?? "(Ask owner to reset)"}\nPlease log in and change your password.`
                  )
                : null;
              return (
                <div key={emp.id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="rounded-md bg-wood-100 px-2 py-0.5 text-[11px] font-bold text-wood-900">
                        {emp.employee_code}
                      </span>
                      <Link
                        href={`/erp/employees/${emp.id}`}
                        className="mt-1.5 block text-sm font-bold text-stone-900 hover:text-wood-700 hover:underline"
                      >
                        {emp.full_name}
                      </Link>
                      <p className="text-xs text-stone-500">
                        {emp.pay_type === "monthly" ? "Monthly" : "Daily"} {formatINR(emp.base_rate)} · OT {formatINR(emp.ot_rate)}/hr
                      </p>
                    </div>
                    {emp.must_change_password ? (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">Temp PW</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <ShieldCheck className="h-3 w-3" /> Set
                      </span>
                    )}
                  </div>

                  {emp.temp_password ? (
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 p-2.5">
                      <span className="font-mono text-xs font-bold">
                        {revealed ? emp.temp_password : "••••••••"}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => setRevealedIds((p) => ({ ...p, [emp.id]: !p[emp.id] }))} className="rounded-lg border border-stone-200 bg-white p-1.5">
                          {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(`ID: ${emp.employee_code} | Temp Password: ${emp.temp_password}`);
                            setCopiedId(emp.id);
                            setTimeout(() => setCopiedId(null), 1500);
                          }}
                          className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-[10px] font-bold"
                        >
                          {copiedId === emp.id ? "Copied" : "Copy"}
                        </button>
                        {shareUrl && (
                          <a href={shareUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-emerald-600 p-1.5 text-white">
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-[11px] text-stone-400">
                      Password changed — temporary copy cleared.
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-2.5">
                    <Link
                      href={`/erp/employees/${emp.id}`}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-wood-800 hover:underline"
                    >
                      <UserRound className="h-3.5 w-3.5" />
                      Full Profile &amp; Calendar
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleResetPassword(emp)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 hover:text-wood-700"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Reset PW
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: DAILY ATTENDANCE + GEOFENCE / LATE BADGES */}
      {tab === "daily" && (
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-stone-500">Adjust status, Half-Day, OT hours or inspect GPS flags.</p>
            <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="h-10 rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold" />
          </div>

          {attendance.map((row) => (
            <div key={row.worker_id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-wood-700">{row.employee_code}</span>
                    {row.is_late && (
                      <span className="rounded bg-orange-50 px-1.5 py-0.5 text-[9px] font-bold text-orange-800">LATE</span>
                    )}
                    {row.check_in_inside_fence === true && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800">
                        <MapPin className="h-2.5 w-2.5" /> {formatDistance(row.check_in_distance_m)}
                      </span>
                    )}
                    {row.check_in_inside_fence === false && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-blue-800">
                        <MapPin className="h-2.5 w-2.5" /> Remote {formatDistance(row.check_in_distance_m)}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-stone-900">{row.full_name}</h3>
                </div>
                <div className="flex gap-1.5">
                  {(["present", "half_day", "absent"] as AttendanceStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        setAttendance((prev) =>
                          prev.map((r) => (r.worker_id === row.worker_id ? { ...r, status: st } : r))
                        )
                      }
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] font-bold",
                        row.status === st
                          ? st === "present"
                            ? "border-emerald-300 bg-emerald-600 text-white"
                            : st === "half_day"
                              ? "border-amber-300 bg-amber-500 text-white"
                              : "border-rose-300 bg-rose-600 text-white"
                          : "border-stone-200 bg-stone-50 text-stone-600"
                      )}
                    >
                      {st === "present" ? "Present" : st === "half_day" ? "Half-Day" : "Absent"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <input type="time" value={row.check_in} onChange={(e) => setAttendance((p) => p.map((r) => (r.worker_id === row.worker_id ? { ...r, check_in: e.target.value } : r)))} className="h-10 rounded-xl border border-stone-200 px-2 text-xs font-semibold" />
                <input type="time" value={row.check_out} onChange={(e) => setAttendance((p) => p.map((r) => (r.worker_id === row.worker_id ? { ...r, check_out: e.target.value } : r)))} className="h-10 rounded-xl border border-stone-200 px-2 text-xs font-semibold" />
                <input type="number" step="0.5" min="0" placeholder="OT hrs" value={row.ot_hours} onChange={(e) => setAttendance((p) => p.map((r) => (r.worker_id === row.worker_id ? { ...r, ot_hours: Number(e.target.value) || 0 } : r)))} className="h-10 rounded-xl border border-stone-200 px-2 text-xs font-bold tabular-nums" />
                <input placeholder="Edit reason" value={row.edit_note} onChange={(e) => setAttendance((p) => p.map((r) => (r.worker_id === row.worker_id ? { ...r, edit_note: e.target.value } : r)))} className="h-10 rounded-xl border border-stone-200 px-2 text-xs" />
              </div>

              <div className="mt-3 flex justify-end">
                <button type="button" disabled={busyId === row.worker_id} onClick={() => saveAttendanceOverride(row)} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-wood-700 px-4 text-xs font-bold text-cream">
                  {busyId === row.worker_id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Attendance
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: ALL-STAFF MONTHLY ATTENDANCE MATRIX */}
      {tab === "matrix" && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-3 text-[10px] font-bold text-stone-500">
              <span><strong className="text-emerald-700">P</strong> Present</span>
              <span><strong className="text-amber-700">H</strong> Half-Day</span>
              <span><strong className="text-rose-700">A</strong> Absent</span>
              <span><strong className="text-purple-700">+</strong> Overtime</span>
            </div>
            <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="h-9 rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-bold" />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-card">
            <table className="w-full min-w-[680px] border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-stone-500">
                  <th className="sticky left-0 z-10 bg-stone-50 px-3 py-2.5 text-left font-bold">Employee</th>
                  {Array.from({ length: matrixDays }).map((_, i) => (
                    <th key={i} className="w-7 px-0.5 py-2 text-center font-bold tabular-nums">
                      {i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {employees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="sticky left-0 z-10 whitespace-nowrap bg-white px-3 py-2 font-bold text-stone-900">
                      <Link href={`/erp/employees/${emp.id}`} className="hover:text-wood-700 hover:underline">
                        {emp.full_name}
                      </Link>
                    </td>
                    {Array.from({ length: matrixDays }).map((_, i) => {
                      const iso = `${selectedMonth}-${String(i + 1).padStart(2, "0")}`;
                      const rec = matrixRecords.find(
                        (r) => r.worker_id === emp.id && r.work_date === iso
                      );
                      const label = !rec ? "·" : rec.status === "present" ? "P" : rec.status === "half_day" ? "H" : "A";
                      return (
                        <td key={iso} className="px-0.5 py-1.5 text-center">
                          <Link
                            href={`/erp/employees/${emp.id}`}
                            className={cn(
                              "inline-flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-extrabold",
                              !rec
                                ? "text-stone-300"
                                : rec.status === "present"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : rec.status === "half_day"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-rose-100 text-rose-800",
                              (rec?.ot_hours ?? 0) > 0 && "ring-1 ring-purple-500"
                            )}
                          >
                            {label}
                          </Link>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: UPGRADED ADVANCES (UPAD) LEDGER */}
      {tab === "advances" && (
        <div className="mt-4 space-y-4">
          <form onSubmit={handleGiveAdvance} className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
            <div className="flex items-center gap-2">
              <HandCoins className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-bold text-stone-900">Give Salary Advance (Upad)</h2>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <select value={advWorkerId || employees[0]?.id || ""} onChange={(e) => setAdvWorkerId(e.target.value)} className="h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm font-medium">
                {employees.map((w) => (
                  <option key={w.id} value={w.id}>{w.full_name} ({w.employee_code})</option>
                ))}
              </select>
              <input type="number" min="1" required placeholder="Amount (₹)" value={advAmount} onChange={(e) => setAdvAmount(e.target.value)} className="h-11 rounded-xl border border-stone-300 px-3 text-base font-bold tabular-nums" />
              <select value={advMode} onChange={(e) => setAdvMode(e.target.value as PaymentMode)} className="h-11 rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold uppercase">
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank</option>
              </select>
            </div>
            <input placeholder="Optional note (e.g. Daily kharcha / mid-month)" value={advNote} onChange={(e) => setAdvNote(e.target.value)} className="h-10 w-full rounded-xl border border-stone-200 px-3 text-xs" />
            <button type="submit" className="h-11 w-full rounded-xl bg-amber-600 text-xs font-bold text-white hover:bg-amber-700">Save Advance</button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <select value={advFilterWorker} onChange={(e) => setAdvFilterWorker(e.target.value)} className="h-9 rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold">
              <option value="">All Employees</option>
              {employees.map((w) => (
                <option key={w.id} value={w.id}>{w.full_name}</option>
              ))}
            </select>
            <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="h-9 rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-bold" />
          </div>

          <div className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-card">
            {advances.length === 0 ? (
              <p className="p-6 text-center text-xs text-stone-500">No advances recorded for {selectedMonth}.</p>
            ) : (
              advances.map((a) => {
                const receiptUrl = a.worker_phone
                  ? buildWhatsAppUrl(
                      a.worker_phone,
                      `Namaste ${a.worker_name},\nSalary advance (Upad) receipt from Shivam Wood Works:\nAmount: ${formatINR(a.amount)} (${a.mode.toUpperCase()})\nDate: ${formatDateIN(a.advance_date)}${a.note ? `\nNote: ${a.note}` : ""}`
                    )
                  : null;
                return (
                  <div key={a.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="text-xs font-bold text-stone-900">
                        {a.worker_name} {a.employee_code ? `(${a.employee_code})` : ""}
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {formatDateIN(a.advance_date)} · {a.mode.toUpperCase()}
                        {a.note ? ` · ${a.note}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold tabular-nums text-rose-700">{formatINR(a.amount)}</span>
                      {receiptUrl && (
                        <a href={receiptUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700" title="Send WhatsApp Receipt">
                          <MessageCircle className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button type="button" onClick={() => handleDeleteAdvance(a.id)} className="rounded-lg p-1.5 text-stone-400 hover:text-rose-600" title="Delete">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 5: FULL PAYROLL WORKFLOW (Draft -> Approved -> Paid + Daybook Auto-Log) */}
      {tab === "payroll" && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="h-9 rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-bold" />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleGenerateAllSlips} disabled={busyId === "bulk"} className="inline-flex h-9 items-center gap-1 rounded-xl bg-wood-900 px-3 text-xs font-bold text-cream">
                {busyId === "bulk" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Generate All Slips
              </button>
              <button type="button" onClick={handleExportPayrollCsv} className="inline-flex h-9 items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 text-xs font-bold text-stone-800">
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
            </div>
          </div>

          {slips.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-xs text-stone-500 shadow-card">
              Connect live Supabase and record attendance/advances to calculate monthly payroll here.
            </div>
          ) : (
            slips.map((slip) => {
              const edit = payrollEdits[slip.worker_id] ?? {
                bonus: "0",
                deduction: "0",
                paid: String(slip.net_payable),
                mode: "cash" as PaymentMode,
              };
              const wf = slip.workflow_status ?? (slip.paid_status === "paid" ? "paid" : "draft");
              const waPayslipUrl = slip.phone
                ? buildWhatsAppUrl(
                    slip.phone,
                    `Namaste ${slip.worker_name},\nSalary Summary (${selectedMonth}) — Shivam Wood Works:\nFull: ${slip.full_days} | Half: ${slip.half_days} | OT: ${slip.ot_hours}h\nEarned + OT: ${formatINR(slip.earned_amount + slip.ot_amount)}\nAdvances Deducted: ${formatINR(slip.advances_total + (slip.carry_forward_in ?? 0))}\nNet Payable: ${formatINR(slip.net_payable)}\nStatus: ${wf.toUpperCase()}`
                  )
                : null;

              return (
                <div key={slip.worker_id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold text-wood-700">{slip.employee_code}</span>
                      <h3 className="text-sm font-bold text-stone-900">{slip.worker_name}</h3>
                      <p className="text-[11px] text-stone-500">
                        {slip.full_days}P · {slip.half_days}H · {slip.absent_days}A · {slip.ot_hours}h OT
                        {(slip.late_count ?? 0) > 0 ? ` · ${slip.late_count} Late` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase text-stone-400">Net Payable</p>
                      <p className="text-xl font-extrabold tabular-nums text-emerald-700">{formatINR(slip.net_payable)}</p>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                          wf === "paid"
                            ? "bg-emerald-100 text-emerald-800"
                            : wf === "approved"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-amber-50 text-amber-800"
                        )}
                      >
                        {wf}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 rounded-xl bg-stone-50 p-2.5 text-center text-[11px]">
                    <div><p className="text-stone-400">Earned</p><p className="font-bold tabular-nums">{formatINR(slip.earned_amount)}</p></div>
                    <div><p className="text-stone-400">OT</p><p className="font-bold tabular-nums">+{formatINR(slip.ot_amount)}</p></div>
                    <div><p className="text-stone-400">Upad</p><p className="font-bold tabular-nums text-rose-700">−{formatINR(slip.advances_total + (slip.carry_forward_in ?? 0))}</p></div>
                    <div><p className="text-stone-400">Carry Out</p><p className="font-bold tabular-nums text-amber-700">{formatINR(slip.carry_forward_out ?? 0)}</p></div>
                  </div>

                  {wf !== "paid" && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div>
                        <label className="text-[10px] font-bold text-stone-500">Bonus ₹</label>
                        <input type="number" min="0" value={edit.bonus} onChange={(e) => setPayrollEdits((p) => ({ ...p, [slip.worker_id]: { ...edit, bonus: e.target.value } }))} className="h-9 w-full rounded-lg border border-stone-300 px-2 text-xs font-bold tabular-nums" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-stone-500">Deduction ₹</label>
                        <input type="number" min="0" value={edit.deduction} onChange={(e) => setPayrollEdits((p) => ({ ...p, [slip.worker_id]: { ...edit, deduction: e.target.value } }))} className="h-9 w-full rounded-lg border border-stone-300 px-2 text-xs font-bold tabular-nums" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-stone-500">Pay Now ₹</label>
                        <input type="number" min="0" value={edit.paid} onChange={(e) => setPayrollEdits((p) => ({ ...p, [slip.worker_id]: { ...edit, paid: e.target.value } }))} className="h-9 w-full rounded-lg border border-stone-300 px-2 text-xs font-bold tabular-nums" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-stone-500">Mode</label>
                        <select value={edit.mode} onChange={(e) => setPayrollEdits((p) => ({ ...p, [slip.worker_id]: { ...edit, mode: e.target.value as PaymentMode } }))} className="h-9 w-full rounded-lg border border-stone-300 bg-white px-2 text-xs font-bold uppercase">
                          <option value="cash">Cash</option>
                          <option value="upi">UPI</option>
                          <option value="bank">Bank</option>
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => handlePayslipAction(slip, "preview")} className="inline-flex h-9 items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-stone-800">
                      <Eye className="h-3.5 w-3.5" /> Preview
                    </button>
                    <button type="button" onClick={() => handlePayslipAction(slip, "download")} className="inline-flex h-9 items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-stone-800">
                      <FileDown className="h-3.5 w-3.5" /> PDF
                    </button>
                    {waPayslipUrl && (
                      <a href={waPayslipUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800">
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </a>
                    )}
                    {wf === "draft" && (
                      <button type="button" disabled={busyId === slip.worker_id} onClick={() => handlePayrollUpdate(slip, "approved")} className="ml-auto h-9 rounded-xl bg-blue-600 px-3 text-xs font-bold text-white">
                        Approve
                      </button>
                    )}
                    {wf !== "paid" && (
                      <button type="button" disabled={busyId === slip.worker_id} onClick={() => handlePayrollUpdate(slip, "paid")} className="h-9 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white">
                        Pay &amp; Log Daybook
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </ErpShell>
  );
}
