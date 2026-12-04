import { NextResponse, type NextRequest } from "next/server";
import { canAccessDashboard, isDashboardRoute, type UserAccessProfile } from "@/lib/access";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

const PUBLIC_PATHS = new Set([
  "/login",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/cron/refresh",
  "/favicon.ico",
  "/icon.png",
  "/apple-icon.png",
]);

const STATIC_EXT_RE =
  /\.(?:png|jpe?g|gif|webp|svg|ico|css|js|map|woff2?|ttf|eot|txt|xml|json)$/i;

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.has(pathname)) return true;
  if (pathname.startsWith("/_next/")) return true;
  if (STATIC_EXT_RE.test(pathname)) return true;
  return false;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const isApiRoute = pathname.startsWith("/api/");
  const cookieToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(cookieToken);

  if (isApiRoute) {
    // API routes need a verified session cookie.
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session && !session.active) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (
      session &&
      (pathname === "/api/admin" || pathname.startsWith("/api/admin/")) &&
      session.role !== "admin"
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.next();
  }

  // Protected page request — must have a valid, active server session cookie
  if (!session || !session.active) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl, 307);
  }

  // Admin-only route check
  if (
    (pathname === "/admin" || pathname.startsWith("/admin/")) &&
    session.role !== "admin"
  ) {
    return NextResponse.redirect(new URL("/hub", request.url), 307);
  }

  // Per-dashboard RBAC enforcement for Custom Users
  if (session.role !== "admin" && isDashboardRoute(pathname)) {
    const accessProfile: UserAccessProfile = {
      uid: session.uid,
      email: session.email,
      name: session.name,
      role: session.role,
      allowedDashboards: session.allowedDashboards,
      active: session.active,
      createdAt: "",
      updatedAt: "",
    };
    if (!canAccessDashboard(accessProfile, pathname)) {
      return NextResponse.redirect(new URL("/hub", request.url), 307);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};

