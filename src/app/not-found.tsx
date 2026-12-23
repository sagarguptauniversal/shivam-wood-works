import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 text-center">
      <div className="max-w-sm rounded-3xl border border-sand bg-white p-8 shadow-soft">
        <div className="mx-auto mb-4 flex justify-center">
          <BrandLogo size={64} badge />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-brass-600">404</p>
        <h1 className="mt-2 text-xl font-extrabold text-wood-950">Page Not Found</h1>
        <p className="mt-2 text-xs text-stone-500">
          The page or product you&apos;re looking for is unavailable.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            href="/"
            className="rounded-xl bg-wood-900 px-6 py-2.5 text-xs font-bold text-cream shadow-sm transition hover:bg-wood-800"
          >
            Back to Catalogue
          </Link>
        </div>
      </div>
    </div>
  );
}
