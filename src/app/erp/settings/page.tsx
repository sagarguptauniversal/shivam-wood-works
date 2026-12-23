"use client";

import { useEffect, useState } from "react";
import { Check, Clock, Download, Globe, Loader2, MapPin, RefreshCw, Sparkles } from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { demoStore } from "@/lib/demo-store";
import { WEEKDAY_NAMES } from "@/lib/geo";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getTodayIST } from "@/lib/utils";

export default function BusinessSettingsPage() {
  const configured = isSupabaseConfigured();

  const [companyName, setCompanyName] = useState("Shivam Wood Works");
  const [ownerName, setOwnerName] = useState("Ajay Gupta");
  const [primaryPhone, setPrimaryPhone] = useState("9762227392");
  const [secondaryPhone, setSecondaryPhone] = useState("7798133350");

  // Visitor Catalogue & ERP Sync controls
  const [showStockStatus, setShowStockStatus] = useState(true);
  const [showTrending, setShowTrending] = useState(true);
  const [trendingMode, setTrendingMode] = useState<"top_n" | "threshold">("top_n");
  const [trendingTopN, setTrendingTopN] = useState(3);
  const [trendingMinQty, setTrendingMinQty] = useState(20);
  const [showSpecs, setShowSpecs] = useState(true);

  // Future-ready toggles
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstin, setGstin] = useState("");
  const [aiEnabled, setAiEnabled] = useState(true);

  // Vyapar-style Invoice, UPI QR & Bank settings
  const [upiId, setUpiId] = useState("9762227392@upi");
  const [bankName, setBankName] = useState("");
  const [bankAccountNo, setBankAccountNo] = useState("");
  const [bankIfsc, setBankIfsc] = useState("");
  const [bankBranch, setBankBranch] = useState("");
  const [invoiceTerms, setInvoiceTerms] = useState(
    "Goods once sold will not be taken back. Subject to Bhiwandi jurisdiction."
  );
  const [showPrevBalance, setShowPrevBalance] = useState(true);
  const [invoiceSize, setInvoiceSize] = useState<"a4" | "a5">("a4");

  // Shift Rules & Workshop GPS Geofence
  const [shiftStart, setShiftStart] = useState("09:00");
  const [shiftEnd, setShiftEnd] = useState("18:00");
  const [lateGrace, setLateGrace] = useState(15);
  const [weeklyOffDay, setWeeklyOffDay] = useState(0);
  const [autoOtEnabled, setAutoOtEnabled] = useState(true);
  const [geofenceEnabled, setGeofenceEnabled] = useState(false);
  const [workshopLat, setWorkshopLat] = useState("");
  const [workshopLng, setWorkshopLng] = useState("");
  const [geofenceRadius, setGeofenceRadius] = useState(200);
  const [gpsBusy, setGpsBusy] = useState(false);

  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) return;
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const s = d?.settings;
        if (!s) return;
        if (s.company_name) setCompanyName(s.company_name);
        if (s.owner_name) setOwnerName(s.owner_name);
        if (s.primary_phone) setPrimaryPhone(s.primary_phone);
        if (s.secondary_phone) setSecondaryPhone(s.secondary_phone);
        setShowStockStatus(Boolean(s.show_stock_status));
        setShowTrending(Boolean(s.show_trending));
        if (s.trending_mode) setTrendingMode(s.trending_mode);
        if (s.trending_top_n) setTrendingTopN(Number(s.trending_top_n));
        if (s.trending_min_qty) setTrendingMinQty(Number(s.trending_min_qty));
        setShowSpecs(Boolean(s.show_specs));
        setGstEnabled(Boolean(s.gst_enabled));
        setGstin(s.gstin ?? "");
        setAiEnabled(s.ai_enabled !== false);
        setUpiId(s.upi_id ?? "");
        setBankName(s.bank_name ?? "");
        setBankAccountNo(s.bank_account_no ?? "");
        setBankIfsc(s.bank_ifsc ?? "");
        setBankBranch(s.bank_branch ?? "");
        if (s.invoice_terms) setInvoiceTerms(s.invoice_terms);
        setShowPrevBalance(s.show_prev_balance_on_bill !== false);
        if (s.invoice_size === "a5" || s.invoice_size === "a4") setInvoiceSize(s.invoice_size);
        if (s.shift_start_time) setShiftStart(s.shift_start_time);
        if (s.shift_end_time) setShiftEnd(s.shift_end_time);
        if (s.late_grace_minutes !== undefined) setLateGrace(Number(s.late_grace_minutes));
        if (s.weekly_off_day !== undefined) setWeeklyOffDay(Number(s.weekly_off_day));
        setAutoOtEnabled(s.auto_ot_enabled !== false);
        setGeofenceEnabled(Boolean(s.geofence_enabled));
        setWorkshopLat(s.workshop_lat !== null && s.workshop_lat !== undefined ? String(s.workshop_lat) : "");
        setWorkshopLng(s.workshop_lng !== null && s.workshop_lng !== undefined ? String(s.workshop_lng) : "");
        if (s.geofence_radius_m) setGeofenceRadius(Number(s.geofence_radius_m));
      })
      .catch(() => {});
  }, [configured]);

  async function handleSave() {
    setSaving(true);
    setToast(null);

    if (!configured) {
      setTimeout(() => {
        setSaving(false);
        setToast("Settings saved (preview mode). Connect Supabase to persist changes.");
      }, 300);
      return;
    }

    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        company_name: companyName,
        owner_name: ownerName,
        primary_phone: primaryPhone,
        secondary_phone: secondaryPhone,
        show_stock_status: showStockStatus,
        show_trending: showTrending,
        trending_mode: trendingMode,
        trending_top_n: trendingTopN,
        trending_min_qty: trendingMinQty,
        show_specs: showSpecs,
        gst_enabled: gstEnabled,
        gstin: gstin || null,
        upi_id: upiId || null,
        bank_name: bankName || null,
        bank_account_no: bankAccountNo || null,
        bank_ifsc: bankIfsc || null,
        bank_branch: bankBranch || null,
        invoice_terms: invoiceTerms,
        show_prev_balance_on_bill: showPrevBalance,
        invoice_size: invoiceSize,
        shift_start_time: shiftStart,
        shift_end_time: shiftEnd,
        late_grace_minutes: lateGrace,
        weekly_off_day: weeklyOffDay,
        auto_ot_enabled: autoOtEnabled,
        geofence_enabled: geofenceEnabled,
        workshop_lat: workshopLat ? Number(workshopLat) : null,
        workshop_lng: workshopLng ? Number(workshopLng) : null,
        geofence_radius_m: geofenceRadius,
        ai_enabled: aiEnabled,
      }),
    });

    setSaving(false);
    setToast(res.ok ? "Settings saved & public website refreshed." : "Could not save settings.");
  }

  async function handleManualSync() {
    setSyncing(true);
    setToast(null);
    const res = await fetch("/api/revalidate", { method: "POST" });
    setSyncing(false);
    setToast(res.ok ? "Public catalogue cache synced instantly." : "Sync failed.");
  }

  function handleCaptureWorkshopLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setToast("Geolocation is not supported on this browser.");
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setWorkshopLat(pos.coords.latitude.toFixed(6));
        setWorkshopLng(pos.coords.longitude.toFixed(6));
        setGeofenceEnabled(true);
        setGpsBusy(false);
        setToast("Workshop GPS coordinates captured! Remember to click Save.");
      },
      () => {
        setGpsBusy(false);
        setToast("Location permission denied. Please allow location access.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleDownloadBackup() {
    if (!configured) {
      const payload = {
        exported_at: new Date().toISOString(),
        app: "Shivam Wood Works ERP (Preview Mode)",
        data: demoStore.getState(),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `shivam_wood_works_preview_backup_${getTodayIST()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setToast("Preview backup JSON downloaded.");
      return;
    }

    const res = await fetch("/api/erp/backup");
    if (!res.ok) {
      setToast("Could not export backup.");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shivam_wood_works_backup_${getTodayIST()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast("Full business backup JSON downloaded.");
  }

  return (
    <ErpShell
      title="Business Settings"
      subtitle="Website catalogue sync, GST mode & AI controls"
      showSetupBanner={!configured}
    >
      {toast && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          <Check className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <div className="space-y-5">
        {/* Visitor Catalogue & ERP Sync */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Globe className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-stone-900">
                  Public Website &amp; Catalogue Sync
                </h2>
                <p className="text-xs text-stone-500">
                  Prices are always hidden on the public website. Tags sync automatically via edge cache when stock or sales update.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncing}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-xs font-bold text-stone-800 hover:bg-stone-100 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              Sync Website Now
            </button>
          </div>

          <div className="mt-5 divide-y divide-stone-100">
            <ToggleRow
              title="Show In Stock / Out of Stock Tags"
              description="Automatically synced from ERP inventory (exact stock counts stay private)."
              checked={showStockStatus}
              onChange={setShowStockStatus}
            />
            <ToggleRow
              title="Show Trending Badge"
              description="Automatically highlights high-selling products during the current month."
              checked={showTrending}
              onChange={setShowTrending}
            />
            {showTrending && (
              <div className="grid gap-3 py-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    Trending Rule
                  </label>
                  <select
                    value={trendingMode}
                    onChange={(e) => setTrendingMode(e.target.value as "top_n" | "threshold")}
                    className="h-10 w-full rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold"
                  >
                    <option value="top_n">Top selling products this month</option>
                    <option value="threshold">Minimum units sold this month</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    {trendingMode === "top_n" ? "Number of Top Products" : "Minimum Qty / Month"}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={trendingMode === "top_n" ? trendingTopN : trendingMinQty}
                    onChange={(e) =>
                      trendingMode === "top_n"
                        ? setTrendingTopN(Number(e.target.value) || 1)
                        : setTrendingMinQty(Number(e.target.value) || 1)
                    }
                    className="h-10 w-full rounded-xl border border-stone-300 px-3 text-xs font-semibold tabular-nums"
                  />
                </div>
              </div>
            )}
            <ToggleRow
              title="Show Product Specifications & Metadata"
              description="Displays wood type, dimensions, finish, and usage on product detail pages."
              checked={showSpecs}
              onChange={setShowSpecs}
            />
          </div>
        </section>

        {/* Company Details */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
          <h2 className="text-sm font-bold text-stone-900">Business Profile</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Company Name" value={companyName} onChange={setCompanyName} />
            <Field label="Owner Name" value={ownerName} onChange={setOwnerName} />
            <Field label="Primary / WhatsApp Phone" value={primaryPhone} onChange={setPrimaryPhone} />
            <Field label="Secondary Phone" value={secondaryPhone} onChange={setSecondaryPhone} />
          </div>
        </section>

        {/* Vyapar-style Invoice, UPI QR & Bank Details */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
          <h2 className="text-sm font-bold text-stone-900">
            Invoice Design, UPI QR &amp; Bank Details
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Printed on every Sale Bill PDF automatically (scannable UPI QR appears when balance is due).
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="UPI ID (for Invoice QR Code)" value={upiId} onChange={setUpiId} placeholder="e.g. 9762227392@upi" />
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Default Paper Size</label>
              <select
                value={invoiceSize}
                onChange={(e) => setInvoiceSize(e.target.value as "a4" | "a5")}
                className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-medium"
              >
                <option value="a4">A4 Full Page (Standard)</option>
                <option value="a5">A5 Half Page (Compact)</option>
              </select>
            </div>
            <Field label="Bank Name" value={bankName} onChange={setBankName} placeholder="e.g. State Bank of India" />
            <Field label="Account Number" value={bankAccountNo} onChange={setBankAccountNo} placeholder="Optional" />
            <Field label="IFSC Code" value={bankIfsc} onChange={setBankIfsc} placeholder="e.g. SBIN0001234" />
            <Field label="Branch" value={bankBranch} onChange={setBankBranch} placeholder="e.g. Bhiwandi" />
          </div>
          <div className="mt-3">
            <label className="mb-1 block text-xs font-bold text-stone-700">Default Terms &amp; Conditions</label>
            <textarea
              rows={2}
              value={invoiceTerms}
              onChange={(e) => setInvoiceTerms(e.target.value)}
              className="w-full rounded-xl border border-stone-300 p-3 text-xs outline-none focus:border-wood-600"
            />
          </div>
          <div className="mt-2 border-t border-stone-100">
            <ToggleRow
              title="Show Previous Balance on Bill PDF"
              description="Prints Previous Udhaar + Current Bill = Total Outstanding on every credit bill."
              checked={showPrevBalance}
              onChange={setShowPrevBalance}
            />
          </div>
        </section>

        {/* Shift Rules & Workshop GPS Geofence */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-wood-100 text-wood-800">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-900">
                Shift Rules &amp; Workshop Geofence Check-In
              </h2>
              <p className="text-xs text-stone-500">
                Auto-flags late entries, suggests overtime on late checkout &amp; verifies GPS distance when workers clock in.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Shift Start</label>
              <input
                type="time"
                value={shiftStart}
                onChange={(e) => setShiftStart(e.target.value)}
                className="h-10 w-full rounded-xl border border-stone-300 px-2.5 text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Shift End</label>
              <input
                type="time"
                value={shiftEnd}
                onChange={(e) => setShiftEnd(e.target.value)}
                className="h-10 w-full rounded-xl border border-stone-300 px-2.5 text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Late Grace (min)</label>
              <input
                type="number"
                min="0"
                max="120"
                value={lateGrace}
                onChange={(e) => setLateGrace(Number(e.target.value) || 0)}
                className="h-10 w-full rounded-xl border border-stone-300 px-2.5 text-xs font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Weekly Off</label>
              <select
                value={weeklyOffDay}
                onChange={(e) => setWeeklyOffDay(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-bold"
              >
                {WEEKDAY_NAMES.map((day, idx) => (
                  <option key={day} value={idx}>
                    {day}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3 divide-y divide-stone-100 border-t border-stone-100">
            <ToggleRow
              title="Auto-Suggest Overtime on Late Check-Out"
              description="Calculates extra hours rounded to nearest 0.5h when a worker clocks out past shift end."
              checked={autoOtEnabled}
              onChange={setAutoOtEnabled}
            />
            <ToggleRow
              title="Enable Workshop GPS Geofence Flagging"
              description="Flags check-ins outside the radius as Remote (never blocks workers if indoor GPS is weak)."
              checked={geofenceEnabled}
              onChange={setGeofenceEnabled}
            />
          </div>

          {geofenceEnabled && (
            <div className="mt-3 rounded-xl border border-wood-200 bg-wood-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-wood-900">
                  <MapPin className="h-4 w-4 text-wood-700" />
                  Workshop Coordinates
                </p>
                <button
                  type="button"
                  onClick={handleCaptureWorkshopLocation}
                  disabled={gpsBusy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-wood-800 px-3 text-[11px] font-bold text-cream"
                >
                  {gpsBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                  Use My Current Location
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  placeholder="Latitude"
                  value={workshopLat}
                  onChange={(e) => setWorkshopLat(e.target.value)}
                  className="h-9 rounded-lg border border-stone-300 bg-white px-2.5 text-xs tabular-nums"
                />
                <input
                  placeholder="Longitude"
                  value={workshopLng}
                  onChange={(e) => setWorkshopLng(e.target.value)}
                  className="h-9 rounded-lg border border-stone-300 bg-white px-2.5 text-xs tabular-nums"
                />
                <input
                  type="number"
                  min="30"
                  max="5000"
                  placeholder="Radius (m)"
                  value={geofenceRadius}
                  onChange={(e) => setGeofenceRadius(Number(e.target.value) || 200)}
                  className="h-9 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-bold tabular-nums"
                />
              </div>
              <p className="text-[11px] text-wood-700">
                Stand inside your Shelar, Bhiwandi workshop and tap &ldquo;Use My Current Location&rdquo; once to lock the fence ({geofenceRadius}m radius).
              </p>
            </div>
          )}
        </section>

        {/* Future GST & AI */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
          <h2 className="text-sm font-bold text-stone-900">Tax &amp; Smart Features</h2>
          <div className="mt-3 divide-y divide-stone-100">
            <ToggleRow
              title="GST Billing Mode (Currently Off)"
              description="Keep OFF until GST registration. Turn ON later to enable GSTIN & tax slabs on bills."
              checked={gstEnabled}
              onChange={setGstEnabled}
            />
            {gstEnabled && (
              <div className="py-3">
                <Field label="GSTIN Number" value={gstin} onChange={setGstin} placeholder="27AAAAA0000A1Z5" />
              </div>
            )}
            <div className="pt-1">
              <ToggleRow
                title="AI Insights Assistant (Gemini + Groq — Phase 4)"
                description="Enables plain-English monthly summaries and WhatsApp message drafting using free AI APIs with automatic fallback."
                checked={aiEnabled}
                onChange={setAiEnabled}
                icon={<Sparkles className="h-3.5 w-3.5 text-amber-600" />}
              />
            </div>
          </div>
        </section>

        {/* Data Backup & Ownership */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-stone-900">Data Backup (One-Click Export)</h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Download a complete JSON copy of bills, parties, stock, orders, expenses, attendance &amp; salary records (passwords excluded).
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
            >
              <Download className="h-3.5 w-3.5" />
              Download Backup
            </button>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-wood-700 px-6 py-2.5 text-sm font-bold text-cream shadow-sm transition hover:bg-wood-800 active:scale-[0.98] disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Business Settings
          </button>
        </div>
      </div>
    </ErpShell>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
  icon,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div>
        <p className="flex items-center gap-1.5 text-xs font-bold text-stone-900">
          {icon}
          {title}
        </p>
        <p className="mt-0.5 text-[11px] text-stone-500">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
          checked ? "bg-wood-700" : "bg-stone-300"
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? "left-6" : "left-1"
          }`}
        />
      </button>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-bold text-stone-700">{label}</label>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm font-medium outline-none focus:border-wood-600"
      />
    </div>
  );
}
