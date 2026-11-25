import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { JWT } from "google-auth-library";
import { PRACAS, hojeSP, mapaVendedorPraca, montarContratos, montarOrcamentos, type Dados, type Linha } from "./eleva";

// Planilha "Parcela Vendedor - PROJETO ELEVA"
const SHEET_ID = process.env.ELEVA_SHEET_ID ?? "119wI_BxLgAgkLtjTag9NCs2CAPh2nYiRyNKHWnety80";
const DIR = path.join(process.cwd(), "data");

async function lerPlanilha(): Promise<Record<string, Linha[]> | null> {
  // Mesmo formato do painel-vendas: o JSON inteiro da service account numa variável.
  let email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  let key = process.env.GOOGLE_PRIVATE_KEY;
  const saJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (saJson) {
    const sa = JSON.parse(saJson) as { client_email: string; private_key: string };
    email = sa.client_email;
    key = sa.private_key;
  }
  key = key?.replace(/\\n/g, "\n");
  if (!email || !key) return null;
  const jwt = new JWT({ email, key, scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"] });
  const { token } = await jwt.getAccessToken();
  const ranges = PRACAS.map((p) => `ranges=${encodeURIComponent(`'COD ${p.codigo}'!A1:X3000`)}`).join("&");
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values:batchGet?${ranges}&valueRenderOption=FORMATTED_VALUE`,
    { headers: { Authorization: `Bearer ${token}` }, next: { revalidate: 300 } },
  );
  if (!res.ok) throw new Error(`Sheets API ${res.status}`);
  const json = (await res.json()) as { valueRanges: { range: string; values?: string[][] }[] };
  const abas: Record<string, Linha[]> = {};
  json.valueRanges.forEach((vr, i) => {
    const [cab = [], ...linhas] = vr.values ?? [];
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
  const orcamentos = orc ? montarOrcamentos(orc.cols, orc.rows, contratos, mapaVendedorPraca(abas)) : [];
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
