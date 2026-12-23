"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Eye,
  FileDown,
  MessageCircle,
  Phone,
  ReceiptText,
  Tag,
} from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { demoStore } from "@/lib/demo-store";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { LedgerEntry, Party } from "@/lib/types";
import { buildWhatsAppUrl, cn, formatDateIN, formatINR } from "@/lib/utils";

interface SpecialRate {
  product_name: string;
  rate: number;
  unit: string;
  bill_date: string;
}

export default function PartyKhataPage() {
  const params = useParams<{ id: string }>();
  const partyId = params.id;
  const configured = isSupabaseConfigured();

  const [party, setParty] = useState<Party | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [specialRates, setSpecialRates] = useState<SpecialRate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!configured) {
        const s = demoStore.getState();
        const found = s.parties.find((p) => p.id === partyId) ?? null;
        setParty(found);
        if (found) {
          let bal = 0;
          const raw = s.bills
            .filter((b) => b.status === "active" && b.party_id === found.id)
            .map((b) => ({
              id: b.id,
              date: b.bill_date,
              type: "sale" as const,
              ref: b.bill_number,
              note: b.notes || "Sale Bill",
              debit: b.total_amount,
              credit: 0,
            }));
          const pays = s.payments
            .filter((p) => p.party_id === found.id)
            .map((p) => ({
              id: p.id,
              date: p.payment_date,
              type: p.direction === "in" ? ("payment_in" as const) : ("payment_out" as const),
              ref: p.mode.toUpperCase(),
              note: p.note || "Payment",
              debit: 0,
              credit: p.amount,
            }));
          const combined = [...raw, ...pays].sort((a, b) => a.date.localeCompare(b.date));
          setEntries(
            combined.map((r) => {
              bal += r.debit - r.credit;
              return { ...r, balance: bal };
            })
          );
        }
        setLoading(false);
        return;
      }

      const res = await fetch(`/api/erp/parties/${partyId}/ledger`);
      if (res.ok) {
        const d = await res.json();
        setParty(d.party ?? null);
        setEntries(d.entries ?? []);
        setSpecialRates(d.specialRates ?? []);
      }
      setLoading(false);
    }
    load();
  }, [partyId, configured]);

  async function handleStatement(mode: "preview" | "download") {
    if (!party) return;
    const mod = await import("@/lib/pdf-statement");
    if (mode === "preview") {
      await mod.previewPartyStatementPdf(party, entries, "All Transactions");
    } else {
      await mod.downloadPartyStatementPdf(party, entries, "All Transactions");
    }
  }

  return (
    <ErpShell title={party?.name ?? "Party Khata"} subtitle="Statement & running ledger">
      <Link
        href="/erp/parties"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-wood-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Parties
      </Link>

      {loading || !party ? (
        <div className="h-40 animate-pulse rounded-2xl bg-white" />
      ) : (
        <div className="space-y-4">
          {/* Header Summary Card */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="rounded-md bg-wood-100 px-2 py-0.5 text-[10px] font-bold uppercase text-wood-800">
                  {party.type}
                </span>
                <h2 className="mt-1.5 text-lg font-extrabold text-stone-900">{party.name}</h2>
                {party.phone && (
                  <a
                    href={`tel:+91${party.phone.replace(/\D/g, "").slice(-10)}`}
                    className="mt-0.5 inline-flex items-center gap-1 text-xs text-stone-500"
                  >
                    <Phone className="h-3 w-3" />
                    {party.phone}
                  </a>
                )}
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase text-stone-400">
                  {party.type === "customer" ? "Pending Receivable" : "Pending Payable"}
                </p>
                <p
                  className={cn(
                    "text-2xl font-extrabold tabular-nums",
                    party.current_balance > 0 ? "text-rose-700" : "text-emerald-700"
                  )}
                >
                  {formatINR(Math.abs(party.current_balance))}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleStatement("preview")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-stone-800"
              >
                <Eye className="h-3.5 w-3.5" />
                Preview Statement
              </button>
              <button
                type="button"
                onClick={() => handleStatement("download")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-wood-700 px-3 text-xs font-bold text-cream"
              >
                <FileDown className="h-3.5 w-3.5" />
                Download Khata PDF
              </button>
              {party.type === "customer" && (
                <Link
                  href={`/erp/bill?party=${party.id}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-bold text-stone-700"
                >
                  <ReceiptText className="h-3.5 w-3.5" />
                  New Bill
                </Link>
              )}
              {party.phone && party.current_balance > 0 && party.type === "customer" && (
                <a
                  href={buildWhatsAppUrl(
                    party.phone,
                    `Namaste ${party.name},\nYour current statement balance with Shivam Wood Works is ${formatINR(party.current_balance)}.\nKindly share payment when convenient. Thank you!`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Remind
                </a>
              )}
            </div>
          </div>

          {/* Special Rates Charged */}
          {specialRates.length > 0 && (
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
              <div className="mb-2 flex items-center gap-1.5">
                <Tag className="h-4 w-4 text-wood-700" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600">
                  Customer-Specific Last Rates
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {specialRates.map((sr) => (
                  <span
                    key={sr.product_name}
                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900"
                  >
                    {sr.product_name.split("(")[0].trim()}:{" "}
                    <strong>
                      {formatINR(sr.rate)}/{sr.unit}
                    </strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Chronological Ledger */}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-card">
            <div className="grid grid-cols-12 border-b border-stone-200 bg-stone-50 px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">
              <span className="col-span-5">Entry</span>
              <span className="col-span-2 text-right">Dr (+)</span>
              <span className="col-span-2 text-right">Cr (−)</span>
              <span className="col-span-3 text-right">Balance</span>
            </div>
            <div className="divide-y divide-stone-100">
              {entries.length === 0 ? (
                <p className="p-6 text-center text-xs text-stone-500">
                  No ledger entries yet for this party.
                </p>
              ) : (
                entries.map((row) => (
                  <div key={row.id} className="grid grid-cols-12 items-center px-4 py-3 text-xs">
                    <div className="col-span-5 pr-2">
                      <p className="font-bold text-stone-900">{row.ref}</p>
                      <p className="truncate text-[10px] text-stone-500">
                        {formatDateIN(row.date)} · {row.note}
                      </p>
                    </div>
                    <span className="col-span-2 text-right font-bold tabular-nums text-rose-700">
                      {row.debit > 0 ? formatINR(row.debit) : "—"}
                    </span>
                    <span className="col-span-2 text-right font-bold tabular-nums text-emerald-700">
                      {row.credit > 0 ? formatINR(row.credit) : "—"}
                    </span>
                    <span className="col-span-3 text-right font-extrabold tabular-nums text-stone-900">
                      {formatINR(row.balance)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </ErpShell>
  );
}
