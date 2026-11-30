import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./lib/session-token";

function getHomeByRole(role) {
  return role === "OWNER" ? "/dashboard" : "/pos";
}

export async function proxy(request) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  const isDashboardRoute = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const isPosRoute = pathname === "/pos" || pathname.startsWith("/pos/");
  const isLoginRoute = pathname === "/login";

  if ((isDashboardRoute || isPosRoute) && !session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isLoginRoute && session) {
    return NextResponse.redirect(new URL(getHomeByRole(session.role), request.url));
  }

  if (isDashboardRoute && session && session.role !== "OWNER") {
    return NextResponse.redirect(new URL("/pos", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.svg$|.*\\.png$).*)"],
};
