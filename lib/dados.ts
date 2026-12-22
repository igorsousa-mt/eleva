import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { sheetsGet, sheetsTitulos } from "./google";
import { PRACAS, hojeSP, pagoAteSP, mapaVendedorPraca, montarContratos, montarOrcamentos, type Dados, type Linha } from "./eleva";

// Planilha "Parcela Vendedor - PROJETO ELEVA"
const SHEET_ID = process.env.ELEVA_SHEET_ID ?? "119wI_BxLgAgkLtjTag9NCs2CAPh2nYiRyNKHWnety80";
const DIR = path.join(process.cwd(), "data");

// Códigos de vendedor do site que ainda não aparecem em nenhuma aba (ex.: 5A69 vazia).
const VENDEDOR_PRACA_FIXO: Record<string, string> = {
  "3501663": "5A69", // Minas Gerais
  "3842770": "5A67", // Glauber José da Silva — Fortaleza
};

// Leitura sempre direto da planilha (sem o cache de dados do Next, que podia servir uma
// versão de dias atrás). Só um cache curto em memória para não reler a cada clique.
const TTL_MS = 60_000;
let ultima: { em: number; abas: Record<string, Linha[]> } | null = null;

// Formato atual: abas INDIVIDUAL e PIM, com a praça na coluna C (COD).
// Formato antigo (ainda aceito): uma aba "COD xxxx" por praça.
const ABAS_NOVAS = ["INDIVIDUAL", "PIM"];

const paraObjetos = (valores: string[][]): Linha[] => {
  const [cab = [], ...linhas] = valores;
  return linhas.map((l) => Object.fromEntries(cab.map((h, j) => [h.trim(), l[j] ?? ""])));
};

async function lerPlanilha(): Promise<{ em: number; abas: Record<string, Linha[]> } | null> {
  if (ultima && Date.now() - ultima.em < TTL_MS) return ultima;
  const titulos = await sheetsTitulos(SHEET_ID);
  if (!titulos) return null;
  const abas: Record<string, Linha[]> = Object.fromEntries(PRACAS.map((p) => [p.codigo, []]));
  const novas = ABAS_NOVAS.filter((t) => titulos.includes(t));
  if (novas.length) {
    const r = await sheetsGet(SHEET_ID, novas.map((t) => `'${t}'!A1:X5000`), 0);
    for (const valores of r ?? [])
      for (const l of paraObjetos(valores)) {
        const cod = (l["COD"] ?? "").trim().toUpperCase();
        if (abas[cod]) abas[cod].push(l);
        else if (cod) console.warn(`Linha com COD desconhecido: ${cod}`);
      }
  } else {
    const r = await sheetsGet(SHEET_ID, PRACAS.map((p) => `'COD ${p.codigo}'!A1:X3000`), 0);
    r?.forEach((valores, i) => (abas[PRACAS[i].codigo] = paraObjetos(valores)));
  }
  ultima = { em: Date.now(), abas };
  return ultima;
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
  const pagoAte = pagoAteSP();
  let abas: Record<string, Linha[]> | null = null;
  let fonte: Dados["fonte"] = "planilha";
  let atualizadoEm = new Date().toISOString();
  try {
    const lida = await lerPlanilha();
    if (lida) {
      abas = lida.abas;
      atualizadoEm = new Date(lida.em).toISOString(); // hora real da leitura
    }
  } catch (e) {
    console.error("Falha ao ler a planilha, usando snapshot:", e);
  }
  if (!abas) {
    const snap = await lerJson<{ capturadoEm: string; abas: Record<string, Linha[]> }>("planilha-snapshot.json");
    abas = snap?.abas ?? {};
    atualizadoEm = snap?.capturadoEm ?? atualizadoEm;
    fonte = "snapshot";
  }
  const contratos = montarContratos(abas, pagoAte);
  const orc = await lerJson<{ capturadoEm: string; totalNoSite: number; cols: string[]; rows: unknown[][] }>("orcamentos.json");
  const orcamentos = orc ? montarOrcamentos(orc.cols, orc.rows, contratos, { ...VENDEDOR_PRACA_FIXO, ...mapaVendedorPraca(abas) }) : [];
  return {
    hoje,
    pagoAte,
    fonte,
    atualizadoEm,
    orcamentosEm: orc?.capturadoEm ?? null,
    rascunhos: orc ? orc.totalNoSite - orc.rows.length : 0,
    contratos,
    orcamentos,
  };
}
