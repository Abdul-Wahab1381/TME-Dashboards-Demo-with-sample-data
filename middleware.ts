import { NextResponse, type NextRequest } from "next/server";

/* No login: every page and API is open. The old /login address just goes to the hub. */
export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url), 307);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
