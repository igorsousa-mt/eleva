import { NextResponse, type NextRequest } from "next/server";
import { segredoSessao } from "./lib/segredo";
import { COOKIE, verificar } from "./lib/sessao";

export async function proxy(req: NextRequest) {
  let ok = false;
  try {
    ok = !!(await verificar(req.cookies.get(COOKIE)?.value, segredoSessao()));
  } catch {}
  if (!ok) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/((?!login|api/status|_next/|favicon.ico|icon.svg).*)"] };
