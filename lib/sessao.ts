import { SignJWT, jwtVerify } from "jose";

export const COOKIE = "eleva_sessao";
export type Perfil = "MASTER" | "SUPERVISOR";
export interface Sessao { login: string; nome: string; perfil: Perfil; supervisor: string | null; trocar: boolean }

export async function assinar(s: Sessao, segredo: Uint8Array) {
  return new SignJWT({ ...s }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("7d").sign(segredo);
}

export async function verificar(token: string | undefined, segredo: Uint8Array): Promise<Sessao | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, segredo);
    return payload as unknown as Sessao;
  } catch {
    return null;
  }
}
