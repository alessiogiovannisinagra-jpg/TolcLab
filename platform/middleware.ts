import { NextResponse, type NextRequest } from "next/server";

// Accesso temporaneamente pubblico: l'autenticazione verrà riattivata
// quando il flusso Supabase sarà stato verificato.
export function middleware(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
