"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { segredoSessao } from "@/lib/google";
import { COOKIE, assinar, verificar } from "@/lib/sessao";
import { autenticar, definirAtivo, definirSenha } from "@/lib/usuarios";
import { exigirSessao } from "@/lib/auth";

async function gravarCookie(token: string) {
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
}

export async function entrar(_: unknown, form: FormData): Promise<{ erro?: string }> {
  const s = await autenticar(String(form.get("login") ?? ""), String(form.get("senha") ?? ""));
  if (!s) return { erro: "Login ou senha incorretos." };
  await gravarCookie(await assinar(s, segredoSessao()));
  redirect(s.trocar ? "/trocar-senha" : "/");
}

export async function sair() {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}

export async function trocarSenha(_: unknown, form: FormData): Promise<{ erro?: string }> {
  const s = await verificar((await cookies()).get(COOKIE)?.value, segredoSessao());
  if (!s) redirect("/login");
  if (s.perfil === "MASTER") return { erro: "A senha master é definida na Vercel (MASTER_PASSWORD)." };
  const nova = String(form.get("nova") ?? "");
  if (nova.length < 8) return { erro: "Use pelo menos 8 caracteres." };
  if (nova !== String(form.get("confirma") ?? "")) return { erro: "As senhas não conferem." };
  await definirSenha(s.login, nova, false);
  await gravarCookie(await assinar({ ...s, trocar: false }, segredoSessao()));
  redirect("/");
}

export async function definirSenhaUsuario(_: unknown, form: FormData): Promise<{ ok?: string; erro?: string }> {
  await exigirSessao("MASTER");
  const login = String(form.get("login") ?? "");
  const senha = String(form.get("senha") ?? "");
  if (senha.length < 8) return { erro: "Use pelo menos 8 caracteres." };
  await definirSenha(login, senha, true);
  revalidatePath("/acessos");
  return { ok: `Senha provisória de ${login} definida. Ela vai trocar no primeiro acesso.` };
}

export async function alternarAtivo(form: FormData) {
  await exigirSessao("MASTER");
  await definirAtivo(String(form.get("login")), form.get("ativo") === "SIM");
  revalidatePath("/acessos");
}
