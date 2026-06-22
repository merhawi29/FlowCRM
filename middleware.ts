import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { auth } from "@/lib/auth";

const PROTECTED_PREFIXES = ["/app"];

export default auth(async function middleware(req: NextRequest) {
  const { nextUrl } = req;
  const isProtected = PROTECTED_PREFIXES.some((p) => nextUrl.pathname.startsWith(p));
  const authInfo = (req as NextRequest & { auth?: { user?: unknown } }).auth;

  // If a protected route and not logged in, redirect to login with callback
  if (isProtected && !authInfo?.user) {
    const url = new URL("/login", nextUrl);
    url.searchParams.set("callbackUrl", nextUrl.pathname + nextUrl.search);
    return NextResponse.redirect(url);
  }

  // If logged in and hitting auth pages, redirect to app
  if (authInfo?.user && ["/login", "/register", "/forgot-password"].includes(nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/app", nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|css|js)$).*)"],
};

