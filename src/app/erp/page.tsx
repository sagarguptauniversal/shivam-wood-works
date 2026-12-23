"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  HandCoins,
  IndianRupee,
  Package,
  ReceiptText,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { demoStore } from "@/lib/demo-store";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatINR, getTodayIST } from "@/lib/utils";

export default function ErpHomePage() {
  const configured = isSupabaseConfigured();
  const [salesToday, setSalesToday] = useState(0);
  const [billsToday, setBillsToday] = useState(0);
  const [pendingUdhaar, setPendingUdhaar] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [presentText, setPresentText] = useState("0 / 4");

  useEffect(() => {
    if (!configured) {
      const s = demoStore.getState();
      const today = getTodayIST();
      const activeToday = s.bills.filter((b) => b.status === "active" && b.bill_date === today);
      setSalesToday(activeToday.reduce((sum, b) => sum + b.total_amount, 0));
      setBillsToday(activeToday.length);
      setPendingUdhaar(
        s.parties
          .filter((p) => p.type === "customer" && p.current_balance > 0)
          .reduce((sum, p) => sum + p.current_balance, 0)
      );
      setLowStockCount(
        s.products.filter(
          (p) => p.public_stock_override !== "made_to_order" && p.stock_qty <= p.low_stock_alert
        ).length
      );
      setPresentText("2 / 4");
      return;
    }

    fetch("/api/erp/dashboard")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setSalesToday(Number(d.salesToday ?? 0));
        setBillsToday(Number(d.billsTodayCount ?? 0));
        setPendingUdhaar(Number(d.pendingUdhaar ?? 0));
        setLowStockCount(Number(d.lowStockCount ?? 0));
        setPresentText(`${d.presentCount ?? 0} / ${d.totalWorkers ?? 0}`);
      })
      .catch(() => {});
  }, [configured]);

  const stats = [
    { label: "Sales Today", value: formatINR(salesToday), note: `${billsToday} bill(s) today`, icon: IndianRupee, href: "/erp/bill" },
    { label: "Pending Udhaar", value: formatINR(pendingUdhaar), note: "To collect", icon: Wallet, href: "/erp/parties" },
    { label: "Low Stock", value: String(lowStockCount), note: "Alert items", icon: AlertTriangle, href: "/erp/inventory" },
    { label: "Staff Present", value: presentText, note: "Checked in today", icon: Users, href: "/erp/employees" },
  ];

  const quickActions = [
    { href: "/erp/bill", label: "New Bill", desc: "Last-rate + Tempo", icon: ReceiptText, color: "bg-wood-700 text-cream" },
    { href: "/erp/parties", label: "Payment In", desc: "Update udhaar", icon: Banknote, color: "bg-emerald-600 text-white" },
    { href: "/erp/inventory", label: "Stock In/Out", desc: "Update inventory", icon: Package, color: "bg-stone-800 text-white" },
    { href: "/erp/employees", label: "Give Advance", desc: "Daily / mid-month", icon: HandCoins, color: "bg-amber-600 text-white" },
  ];

  return (
    <ErpShell
      title="Good day, Ajay"
      subtitle="Shivam Wood Works · Bhiwandi"
      showSetupBanner={!configured}
    >
      {/* Today's Snapshot */}
      <section>
        <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-stone-500">
          Today&apos;s Snapshot
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Link
                key={stat.label}
                href={stat.href}
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card transition hover:border-wood-300"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-500">{stat.label}</span>
                  <Icon className="h-4 w-4 text-wood-600" />
                </div>
                <p className="mt-2 text-2xl font-extrabold tabular-nums tracking-tight text-stone-900">
                  {stat.value}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-stone-400">{stat.note}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Big One-Tap Actions */}
      <section className="mt-6">
        <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-stone-500">
          Quick Actions
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.label}
                href={action.href}
                className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-card transition hover:border-wood-300 active:scale-[0.98]"
              >
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${action.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-stone-900">{action.label}</p>
                  <p className="text-[11px] font-medium text-stone-500">{action.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Quick Shortcuts */}
      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        <Link
          href="/erp/employees"
          className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-card transition hover:border-wood-300"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-wood-100 text-wood-800">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-stone-900">Employees &amp; Attendance</p>
              <p className="text-xs text-stone-500">
                Auto ID, temp password, Half-Day &amp; Overtime edits
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 text-stone-400" />
        </Link>

        <Link
          href="/erp/settings"
          className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-card transition hover:border-wood-300"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-stone-900">Business Settings &amp; Sync</p>
              <p className="text-xs text-stone-500">
                Manage stock status, Trending badge &amp; GST toggle
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 text-stone-400" />
        </Link>
      </section>
    </ErpShell>
  );
}
