import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { sheetsGet } from "./google";
import { PRACAS, hojeSP, mapaVendedorPraca, montarContratos, montarOrcamentos, type Dados, type Linha } from "./eleva";

// Planilha "Parcela Vendedor - PROJETO ELEVA"
const SHEET_ID = process.env.ELEVA_SHEET_ID ?? "119wI_BxLgAgkLtjTag9NCs2CAPh2nYiRyNKHWnety80";
const DIR = path.join(process.cwd(), "data");

// Códigos de vendedor do site que ainda não aparecem em nenhuma aba (ex.: 5A69 vazia).
const VENDEDOR_PRACA_FIXO: Record<string, string> = { "3501663": "5A69" };

async function lerPlanilha(): Promise<Record<string, Linha[]> | null> {
  const r = await sheetsGet(SHEET_ID, PRACAS.map((p) => `'COD ${p.codigo}'!A1:X3000`));
  if (!r) return null;
  const abas: Record<string, Linha[]> = {};
  r.forEach((valores, i) => {
    const [cab = [], ...linhas] = valores;
    abas[PRACAS[i].codigo] = linhas.map((l) => Object.fromEntries(cab.map((h, j) => [h.trim(), l[j] ?? ""])));
  });
  return abas;
}

async function lerJson<T>(nome: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path.join(DIR, nome), "utf8")) as T;
  } catch {
    return null;
  }
}

export async function carregarDados(): Promise<Dados> {
  const hoje = hojeSP();
  let abas: Record<string, Linha[]> | null = null;
  let fonte: Dados["fonte"] = "planilha";
  let atualizadoEm = new Date().toISOString();
  try {
    abas = await lerPlanilha();
  } catch (e) {
    console.error("Falha ao ler a planilha, usando snapshot:", e);
  }
  if (!abas) {
    const snap = await lerJson<{ capturadoEm: string; abas: Record<string, Linha[]> }>("planilha-snapshot.json");
    abas = snap?.abas ?? {};
    atualizadoEm = snap?.capturadoEm ?? atualizadoEm;
    fonte = "snapshot";
  }
  const contratos = montarContratos(abas, hoje);
  const orc = await lerJson<{ capturadoEm: string; totalNoSite: number; cols: string[]; rows: unknown[][] }>("orcamentos.json");
  const orcamentos = orc ? montarOrcamentos(orc.cols, orc.rows, contratos, { ...VENDEDOR_PRACA_FIXO, ...mapaVendedorPraca(abas) }) : [];
  return {
    hoje,
    fonte,
    atualizadoEm,
    orcamentosEm: orc?.capturadoEm ?? null,
    rascunhos: orc ? orc.totalNoSite - orc.rows.length : 0,
    contratos,
    orcamentos,
  };
}
