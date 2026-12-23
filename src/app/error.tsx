"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 text-center">
      <div className="max-w-sm rounded-3xl border border-sand bg-white p-7 shadow-soft">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-extrabold text-stone-900">Something went wrong</h1>
        <p className="mt-1.5 text-xs text-stone-500">
          Please try again. If the issue keeps happening, return to the home screen.
        </p>
        <div className="mt-5 flex justify-center gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="rounded-xl bg-wood-700 px-5 py-2.5 text-xs font-bold text-cream"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="rounded-xl border border-sand bg-wood-50 px-5 py-2.5 text-xs font-bold text-wood-900"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
