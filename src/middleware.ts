import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

export function middleware(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  const path = request.nextUrl.pathname;
  const needsAuth = ["/dashboard", "/onboarding", "/employer", "/admin"].some((prefix) => path.startsWith(prefix));
  if (!needsAuth) return NextResponse.next({ request: { headers: requestHeaders } });
  if (!request.cookies.get(SESSION_COOKIE)?.value) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(path)}`, request.url));
  }
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|guides/).*)"],
};
