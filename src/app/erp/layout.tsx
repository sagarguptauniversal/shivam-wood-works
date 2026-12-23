import type { Metadata } from "next";
import { QueryProvider } from "@/components/QueryProvider";

export const metadata: Metadata = {
  title: {
    default: "ERP | Shivam Wood Works",
    template: "%s | SWW ERP",
  },
  manifest: "/erp-manifest.json",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function ErpRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <QueryProvider>
      <div className="min-h-screen bg-[#F5F5F4] text-stone-900">{children}</div>
    </QueryProvider>
  );
}
