import { NextResponse, type NextRequest } from "next/server";
import { sessionKey } from "@/lib/admin-password";
import { ADMIN_COOKIE, verifySession } from "@/lib/admin-session";
import { STUDIO_COOKIE, studioSessionKey } from "@/lib/studio-access";

// Everything under /admin, /api/admin and /live needs the admin cookie, except the login and "Change password" pages.
// Masters (/m/..., /api/m/...) are not affected: they use their personal link + PIN.
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/admin/login" || pathname === "/admin/change-password") return NextResponse.next();

  if (await verifySession(req.cookies.get(ADMIN_COOKIE)?.value, sessionKey())) {
    return NextResponse.next();
  }
  // the studio's limited sign-in: Front desk and the studio photos on it, nothing else
  if (await verifySession(req.cookies.get(STUDIO_COOKIE)?.value, studioSessionKey())) {
    if (pathname === "/admin/front-desk" || pathname.startsWith("/api/admin/studio-photos/")) return NextResponse.next();
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Not allowed with the studio sign-in." }, { status: 403 });
    return NextResponse.redirect(new URL("/admin/front-desk", req.url));
  }
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Admin login needed." }, { status: 401 });
  }
  const login = new URL("/admin/login", req.url);
  // the live board's address keeps its choices (which master, the sort) through signing in
  // and Front desk keeps the customer the studio's iPad put in the address (?name=&phone=...)
  login.searchParams.set("next", pathname === "/live" || pathname === "/admin/front-desk" ? pathname + req.nextUrl.search : pathname);
  return NextResponse.redirect(login);
}

export const config = {
  // /live is the live board for the office TV: it needs the admin sign-in too (the page also checks it)
  matcher: ["/admin/:path*", "/api/admin/:path*", "/live"],
};
