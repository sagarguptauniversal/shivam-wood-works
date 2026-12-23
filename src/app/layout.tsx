import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { PwaInstallPrompt } from "@/components/PwaInstallPrompt";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Shivam Wood Works | Traditional & Industrial Wooden Products — Bhiwandi",
    template: "%s | Shivam Wood Works",
  },
  description:
    "Family-owned wooden products manufacturer in Bhiwandi, Maharashtra since 2000. Belan, Polpat, Chaurang, Patla, Vili, Wooden Knife Handles & Power Loom Bobbins.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Shivam Wood Works — Bhiwandi, Maharashtra",
    description:
      "Manufacturing traditional Indian wooden household items and industrial wooden components since 2000.",
    type: "website",
    images: [{ url: "/icon-512.png", width: 512, height: 512, alt: "Shivam Wood Works" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#322216",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="font-sans min-h-screen bg-cream text-wood-950">
        <PwaRegister />
        <PwaInstallPrompt />
        {children}
      </body>
    </html>
  );
}
