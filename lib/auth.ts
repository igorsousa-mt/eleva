import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { segredoSessao } from "./google";
import { COOKIE, verificar, type Sessao } from "./sessao";

export async function sessaoAtual(): Promise<Sessao | null> {
  return verificar((await cookies()).get(COOKIE)?.value, segredoSessao());
}

export async function exigirSessao(perfil?: "MASTER"): Promise<Sessao> {
  const s = await sessaoAtual();
  if (!s) redirect("/login");
  if (s.trocar) redirect("/trocar-senha");
  if (perfil && s.perfil !== perfil) redirect("/");
  return s;
}
