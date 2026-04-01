import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const CAISSIER_ALLOWED = new Set(["CAISSIER", "ADMIN"]);

export async function proxy(request: NextRequest) {
  const { response, user, profileRole } = await updateSession(request);
  const { pathname } = request.nextUrl;

  if ((pathname.startsWith("/caissier") || pathname.startsWith("/admin")) && !user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (pathname.startsWith("/admin") && profileRole && profileRole !== "ADMIN") {
    return NextResponse.redirect(new URL("/caissier", request.url));
  }

  if (pathname.startsWith("/caissier") && profileRole && !CAISSIER_ALLOWED.has(profileRole)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
