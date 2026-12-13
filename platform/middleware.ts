import { NextResponse, type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  // TolcLab è temporaneamente accessibile senza account.
  // Nessun controllo di sessione o redirect al login.
  if (request.nextUrl.pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
