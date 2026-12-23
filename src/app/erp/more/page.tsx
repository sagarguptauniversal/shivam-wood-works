import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  ClipboardList,
  IndianRupee,
  Package,
  Settings,
  ShoppingBag,
  UserCheck,
  Users,
} from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";

const ITEMS = [
  { href: "/erp/daybook", title: "Daybook & Cashbook", desc: "Daily Cash, UPI, Bank & all transactions", icon: BookOpen },
  { href: "/erp/purchases", title: "Purchase Bills", desc: "Supplier bills for timber, polish & goods", icon: ShoppingBag },
  { href: "/erp/orders", title: "Order Book", desc: "Made-to-order Knife Handles & Power Loom Bobbins", icon: ClipboardList },
  { href: "/erp/inventory", title: "Products & Inventory", desc: "Stock value, edit items & Stock In/Out", icon: Package },
  { href: "/erp/expenses", title: "Workshop Expenses", desc: "Tempo, timber, repairs & daily cash out", icon: IndianRupee },
  { href: "/erp/employees", title: "Employees & Payroll", desc: "Auto ID, attendance overrides, advances & slips", icon: Users },
  { href: "/erp/reports", title: "Reports & AI Insights", desc: "Sales charts, top buyers, CSV & AI helper", icon: BarChart3 },
  { href: "/erp/settings", title: "Business Settings & Invoice", desc: "UPI QR, Bank details, terms & catalogue sync", icon: Settings },
  { href: "/erp/me", title: "Preview Worker Portal", desc: "See the 3-tab employee mobile view", icon: UserCheck },
];

export default function ErpMorePage() {
  return (
    <ErpShell title="More" subtitle="Tools, staff & settings">
      <div className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-card">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.title}
              href={item.href}
              className="flex items-center justify-between gap-3 px-4 py-4 transition hover:bg-stone-50"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-wood-50 text-wood-700">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-stone-900">{item.title}</p>
                  <p className="text-xs text-stone-500">{item.desc}</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-stone-400" />
            </Link>
          );
        })}
      </div>
    </ErpShell>
  );
}
