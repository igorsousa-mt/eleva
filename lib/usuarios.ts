import "server-only";
import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { sheetsGet, sheetsUpdate } from "./google";
import type { Sessao } from "./sessao";

// Logins das supervisoras ficam na planilha "Acessos Painel", aba "ELEVA Usuarios"
// (a mesma planilha de acessos do amels.app, numa aba só do ELEVA).
const ACESSOS_ID = process.env.ACESSOS_SHEET_ID ?? "1WFR9k4heQCc1Kbun8aYyKeFgIB_4y8-B5TcwVcy3mRE";
const ABA = "ELEVA Usuarios";
const COLS = ["Login", "Nome", "Perfil", "Supervisor", "SenhaHash", "Ativo", "TrocarSenha"] as const;

export interface Usuario { linha: number; login: string; nome: string; perfil: string; supervisor: string; senhaHash: string; ativo: boolean; trocar: boolean }

// Só para testes locais: ELEVA_USUARIOS_ARQUIVO aponta para um JSON com as linhas da aba.
const ARQ = process.env.ELEVA_USUARIOS_ARQUIVO;

export async function listarUsuarios(): Promise<Usuario[]> {
  const r = ARQ ? [JSON.parse(readFileSync(ARQ, "utf8")) as string[][]] : await sheetsGet(ACESSOS_ID, [`'${ABA}'!A1:G500`], 0);
  if (!r) return [];
  const [, ...linhas] = r[0];
  return linhas
    .map((l, i) => ({
      linha: i + 2,
      login: (l[0] ?? "").trim().toLowerCase(),
      nome: (l[1] ?? "").trim(),
      perfil: (l[2] ?? "SUPERVISOR").trim().toUpperCase(),
      supervisor: (l[3] ?? "").trim().toUpperCase(),
      senhaHash: (l[4] ?? "").trim(),
      ativo: (l[5] ?? "").trim().toUpperCase() !== "NAO",
      trocar: (l[6] ?? "").trim().toUpperCase() === "SIM",
    }))
    .filter((u) => u.login);
}

async function gravar(u: Usuario) {
  const linha = [u.login, u.nome, u.perfil, u.supervisor, u.senhaHash, u.ativo ? "SIM" : "NAO", u.trocar ? "SIM" : "NAO"];
  if (ARQ) {
    const t = JSON.parse(readFileSync(ARQ, "utf8")) as string[][];
    t[u.linha - 1] = linha;
    return writeFileSync(ARQ, JSON.stringify(t));
  }
  await sheetsUpdate(ACESSOS_ID, `'${ABA}'!A${u.linha}:G${u.linha}`, [
    [u.login, u.nome, u.perfil, u.supervisor, u.senhaHash, u.ativo ? "SIM" : "NAO", u.trocar ? "SIM" : "NAO"],
  ]);
}

const igual = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export async function autenticar(login: string, senha: string): Promise<Sessao | null> {
  login = login.trim().toLowerCase();
  const mLogin = process.env.MASTER_LOGIN?.trim().toLowerCase();
  const mSenha = process.env.MASTER_PASSWORD;
  if (mLogin && mSenha && igual(login, mLogin) && igual(senha, mSenha))
    return { login, nome: "Master", perfil: "MASTER", supervisor: null, trocar: false };
  const u = (await listarUsuarios()).find((x) => x.login === login);
  if (!u || !u.ativo || !u.senhaHash || !(await bcrypt.compare(senha, u.senhaHash))) return null;
  return { login: u.login, nome: u.nome, perfil: "SUPERVISOR", supervisor: u.supervisor, trocar: u.trocar };
}

export async function definirSenha(login: string, senha: string, trocar: boolean) {
  const u = (await listarUsuarios()).find((x) => x.login === login.toLowerCase());
  if (!u) throw new Error("Usuário não encontrado");
  await gravar({ ...u, senhaHash: await bcrypt.hash(senha, 10), trocar });
}

export async function definirAtivo(login: string, ativo: boolean) {
  const u = (await listarUsuarios()).find((x) => x.login === login.toLowerCase());
  if (!u) throw new Error("Usuário não encontrado");
  await gravar({ ...u, ativo });
}

export { COLS };
