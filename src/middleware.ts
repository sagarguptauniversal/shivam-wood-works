import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type CookieToSet = { name: string; value: string; options: CookieOptions };

/**
 * Runs ONLY on /erp/:path* — public routes (/, /products/*) experience ZERO auth overhead.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Never intercept public assets or API routes
  if (!pathname.startsWith("/erp")) {
    return NextResponse.next();
  }

  // Allow login page freely
  const isLoginPage = pathname === "/erp/login";

  // If Supabase isn't configured yet, allow preview access to login / shell UI
  if (!isSupabaseConfigured()) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isLoginPage) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/erp/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .single();

    if (!profile || !profile.is_active) {
      await supabase.auth.signOut();
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/erp/login";
      loginUrl.searchParams.set("error", "inactive");
      return NextResponse.redirect(loginUrl);
    }

    if (isLoginPage) {
      const target = request.nextUrl.clone();
      target.pathname = profile.role === "owner" ? "/erp" : "/erp/me";
      target.search = "";
      return NextResponse.redirect(target);
    }

    // Strict worker isolation: workers can ONLY access /erp/me/*
    if (profile.role === "worker" && !pathname.startsWith("/erp/me")) {
      const workerHome = request.nextUrl.clone();
      workerHome.pathname = "/erp/me";
      workerHome.search = "";
      return NextResponse.redirect(workerHome);
    }
  }

  return response;
}

export const config = {
  matcher: ["/erp/:path*"],
};
