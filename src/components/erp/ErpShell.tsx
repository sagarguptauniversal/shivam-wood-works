"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  Home,
  IndianRupee,
  LayoutGrid,
  LogOut,
  Package,
  ReceiptText,
  Settings,
  ShoppingBag,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";

const OWNER_BOTTOM_NAV = [
  { href: "/erp", label: "Home", icon: Home, exact: true },
  { href: "/erp/bill", label: "Bill", icon: ReceiptText },
  { href: "/erp/parties", label: "Parties", icon: Wallet },
  { href: "/erp/daybook", label: "Daybook", icon: BookOpen },
  { href: "/erp/more", label: "More", icon: LayoutGrid },
];

const OWNER_SIDEBAR_NAV = [
  { href: "/erp", label: "Home", icon: Home, exact: true },
  { href: "/erp/daybook", label: "Daybook & Cashbook", icon: BookOpen },
  { href: "/erp/bill", label: "Quick Bill", icon: ReceiptText },
  { href: "/erp/purchases", label: "Purchase Bills", icon: ShoppingBag },
  { href: "/erp/orders", label: "Order Book", icon: ClipboardList },
  { href: "/erp/parties", label: "Parties & Khata", icon: Wallet },
  { href: "/erp/inventory", label: "Products & Inventory", icon: Package },
  { href: "/erp/expenses", label: "Workshop Expenses", icon: IndianRupee },
  { href: "/erp/employees", label: "Employees & Payroll", icon: Users },
  { href: "/erp/reports", label: "Reports & AI Insights", icon: BarChart3 },
  { href: "/erp/settings", label: "Business Settings", icon: Settings },
  { href: "/erp/me", label: "Worker Portal Preview", icon: UserCheck },
];

export function ErpShell({
  children,
  title,
  subtitle,
  showSetupBanner = false,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  showSetupBanner?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    router.push("/erp/login");
    router.refresh();
  }

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="min-h-screen bg-[#F5F5F4] md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-stone-200 md:bg-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-stone-200 px-5">
          <BrandLogo size={38} badge />
          <div className="leading-tight">
            <p className="text-sm font-bold text-stone-900">Shivam Wood Works</p>
            <p className="text-[11px] font-medium text-stone-500">Owner ERP</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {OWNER_SIDEBAR_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                  active
                    ? "bg-wood-700 text-cream shadow-sm"
                    : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-stone-200 p-3 space-y-1">
          <Link
            href="/"
            className="flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100"
          >
            <span>View Public Website</span>
            <span>↗</span>
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-stone-200 bg-white/95 px-4 backdrop-blur-md md:h-16 md:px-6">
          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold tracking-tight text-stone-900 md:text-lg">
              {title ?? "Shivam Wood Works"}
            </h1>
            {subtitle && (
              <p className="truncate text-[11px] font-medium text-stone-500">{subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/erp/settings"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 md:hidden"
              aria-label="Business Settings"
            >
              <Settings className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-600 hover:bg-rose-50 hover:text-rose-700 md:hidden"
              aria-label="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {showSetupBanner && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 md:px-6">
            <strong>Preview Mode:</strong> Connect your free Supabase project (Mumbai{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5">ap-south-1</code>) in{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5">.env.local</code> to activate live database sync, logins, and employee credentials.
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-5 md:px-6 md:pb-10 md:pt-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 Big Tap Targets) */}
      <nav
        aria-label="Primary ERP navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-stone-200 bg-white/95 shadow-nav backdrop-blur-md md:hidden"
      >
        {OWNER_BOTTOM_NAV.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              className={cn(
                "flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors active:scale-[0.96]",
                active ? "text-wood-700" : "text-stone-500"
              )}
            >
              <div
                className={cn(
                  "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                  active ? "bg-wood-100" : "bg-transparent"
                )}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.4 : 2} />
              </div>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
