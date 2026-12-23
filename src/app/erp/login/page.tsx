"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AlertCircle, ArrowLeft, Loader2, Lock, User } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { employeeCodeToEmail, looksLikeEmployeeCode } from "@/lib/utils";

export default function ErpLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const configured = isSupabaseConfigured();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!configured) {
      router.push("/erp");
      return;
    }

    const trimmed = identifier.trim();
    if (!trimmed || !password) {
      setError("Please enter your Employee ID or Email and password.");
      return;
    }

    setLoading(true);
    try {
      const email = looksLikeEmployeeCode(trimmed)
        ? employeeCodeToEmail(trimmed)
        : trimmed;

      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError || !data.user) {
        setError("Invalid login ID or password. Please check and try again.");
        setLoading(false);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError) {
        await supabase.auth.signOut();
        setError(`Profile read error (${profileError.code ?? "DB"}): ${profileError.message}`);
        setLoading(false);
        return;
      }

      if (!profile) {
        await supabase.auth.signOut();
        setError(`No profile row found for user ID ${data.user.id}.`);
        setLoading(false);
        return;
      }

      if (!profile.is_active) {
        await supabase.auth.signOut();
        setError("Your account is inactive. Please contact the owner.");
        setLoading(false);
        return;
      }

      router.replace(profile.role === "owner" ? "/erp" : "/erp/me");
      router.refresh();
    } catch {
      setError("Could not sign in right now. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 py-10">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-wood-700 hover:text-wood-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Website
        </Link>

        <div className="rounded-3xl border border-sand bg-white p-6 shadow-soft sm:p-7">
          <div className="flex items-center gap-3">
            <BrandLogo size={46} badge priority />
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-wood-950">
                Shivam Wood Works
              </h1>
              <p className="text-xs font-medium text-stone-500">
                Owner &amp; Employee ERP Login
              </p>
            </div>
          </div>

          {!configured && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Preview Mode:</strong> Supabase keys are not connected yet. You can explore the UI directly.
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="identifier"
                className="mb-1.5 block text-xs font-bold text-stone-700"
              >
                Employee ID or Email
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="identifier"
                  type="text"
                  autoComplete="username"
                  placeholder="e.g. SWW-001 or owner@email.com"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="h-12 w-full rounded-xl border border-stone-300 bg-stone-50 pl-10 pr-3.5 text-sm font-medium text-stone-900 outline-none transition focus:border-wood-600 focus:bg-white focus:ring-2 focus:ring-wood-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-bold text-stone-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 w-full rounded-xl border border-stone-300 bg-stone-50 pl-10 pr-3.5 text-sm font-medium text-stone-900 outline-none transition focus:border-wood-600 focus:bg-white focus:ring-2 focus:ring-wood-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-wood-700 text-sm font-bold text-cream shadow-sm transition hover:bg-wood-800 active:scale-[0.98] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {configured ? "Sign In" : "Enter Preview Mode"}
            </button>
          </form>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-stone-500">
            Forgot your password? Contact the owner (Ajay Gupta) to generate a new temporary password.
          </p>
        </div>
      </div>
    </div>
  );
}
