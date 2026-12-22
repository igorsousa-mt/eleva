// Regras do Projeto ELEVA — transforma as linhas da planilha em contratos/pagamentos.
//
// - Só entram linhas da 1ª parcela (coluna R = 1); as demais parcelas não são pagas pelo projeto.
// - Cada aba "COD xxxx" é uma praça. As linhas são agrupadas pela OBRIGACAO (contrato).
// - Vendedor recebe 50% da 1ª parcela: valor da coluna X (VL PAGO), lançado na 1ª linha
//   do contrato. Se X estiver vazio, estimamos 50% da soma do VL BASE (sem os repiques).
// - Coluna V (STATUS DE PGTO): "EMPRESA" = venda ainda não reconhecida → retido;
//   vazio = em análise; demais = pago ou programado. Um pagamento com data de hoje só
//   conta como pago a partir das 14h (horário de Brasília); antes disso é programado.

export const PRACAS: { codigo: string; nome: string }[] = [
  { codigo: "5A67", nome: "Fortaleza" },
  { codigo: "5A68", nome: "São Paulo" },
  { codigo: "5A69", nome: "Minas Gerais" },
  { codigo: "5A6A", nome: "Curitiba" },
  { codigo: "5A71", nome: "Porto Alegre" },
];

export type Linha = Record<string, string>;
export type Status = "pago" | "programado" | "retido" | "analise";

// repique: coluna S começa com "S" seguido do código do usuário anterior. Repique não gera receita
// para a empresa, então não entra na soma da 1ª parcela nem na comissão do vendedor.
export interface Beneficiario { codigo: string; nome: string; vlBase: number | null; repique: boolean; usuarioAnterior: string | null }
export interface Contrato {
  id: string;
  praca: string;
  pracaNome: string;
  filial: string;
  supervisor: string | null;
  vendedor: string;
  empresa: string | null;
  obrigacao: string;
  vencimento: string | null;
  vlBase: number | null;
  valor: number;
  valorEstimado: boolean;
  statusRaw: string;
  status: Status;
  dataPgto: string | null;
  beneficiarios: Beneficiario[];
}

export interface Orcamento {
  nu: string | null;
  cliente: string | null;
  data: string; // ISO (UTC) — finalização, ou criação se não finalizado
  statusCod: number | null;
  statusDesc: string | null;
  total: number | null;
  vidas: number | null;
  cidade: string | null;
  uf: string | null;
  codVendedor: string | null;
  praca: string | null;
  naPlanilha: boolean;
}

export const STATUS_HAPVIDA: Record<number, string> = {
  1: "Pendente", 2: "Cancelado", 3: "Aguardando pagamento", 5: "Pendente de auditoria médica",
  6: "Aguardando confirmação do cliente", 8: "Autorizado", 9: "Processado", 10: "Válido sem crítica",
  11: "Em digitação", 12: "Assinado", 13: "Recusado pelo cliente", 14: "Cancelado por falta de pagamento",
  15: "Cancelado por decurso de prazo", 17: "Validação de dados",
};

export interface Dados {
  hoje: string;
  pagoAte: string; // última data de pagamento já considerada paga
  fonte: "planilha" | "snapshot";
  atualizadoEm: string;
  orcamentosEm: string | null;
  rascunhos: number;
  contratos: Contrato[];
  orcamentos: Orcamento[];
}

const num = (s?: string): number | null => {
  const t = (s ?? "").replace("R$", "").replace(/\./g, "").replace(",", ".").trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
};
const iso = (d?: string): string | null => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec((d ?? "").trim());
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
};
const titulo = (s?: string) =>
  (s ?? "").toLowerCase().replace(/(^|\s|-)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).trim();
const r2 = (n: number) => Math.round(n * 100) / 100;
const repique = (l: Linha) => {
  const m = /^\s*S\b\s*(.*)$/i.exec(l["REPIQUE/USUARIO ANT."] ?? "");
  return { repique: !!m, usuarioAnterior: m?.[1].trim() || null };
};

export const HORA_PAGAMENTO = 14;

// Última data de pagamento que já conta como paga: hoje a partir das 14h; antes, ontem.
export function pagoAteSP(agora = new Date()): string {
  const tz = "America/Sao_Paulo";
  const hora = Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(agora));
  const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
  return hora >= HORA_PAGAMENTO ? dia(agora) : dia(new Date(agora.getTime() - 24 * 3600 * 1000));
}

export function hojeSP(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export function montarContratos(abas: Record<string, Linha[]>, pagoAte: string): Contrato[] {
  const out: Contrato[] = [];
  for (const { codigo, nome } of PRACAS) {
    const grupos = new Map<string, Linha[]>();
    for (const l of abas[codigo] ?? []) {
      const obr = (l["OBRIGACAO"] ?? "").trim();
      if (!obr || !(l["NM USUARIO"] ?? "").trim()) continue;
      // O projeto paga só a 1ª parcela: linhas de outras parcelas (col. R) ficam fora do painel.
      const parcela = (l["PARCELA"] ?? "").trim();
      if (parcela && parcela !== "1") continue;
      if (!grupos.has(obr)) grupos.set(obr, []);
      grupos.get(obr)!.push(l);
    }
    for (const [obr, linhas] of grupos) {
      const f = linhas[0];
      const vlBase = r2(linhas.filter((l) => !repique(l).repique).reduce((s, l) => s + (num(l["VL BASE"]) ?? 0), 0));
      const pago = linhas.map((l) => num(l["VL PAGO"])).find((v) => v != null && v > 0) ?? null;
      const statusRaw = linhas.map((l) => (l["STATUS DE PGTO"] ?? "").trim()).find(Boolean) ?? "";
      const dataPgto = linhas.map((l) => iso(l["DATA DE PGTO"])).find(Boolean) ?? null;
      const su = statusRaw.toUpperCase();
      let status: Status;
      if (su === "EMPRESA") status = "retido";
      else if (!su) status = "analise";
      else if (dataPgto && dataPgto <= pagoAte) status = "pago";
      else status = "programado";
      const emp = (f["EMPRESA"] ?? "").replace(/\s/g, "").toUpperCase();
      out.push({
        id: `${codigo}-${obr}`,
        praca: codigo,
        pracaNome: nome,
        filial: titulo(f["FILIAL"]),
        supervisor: titulo(f["SUPERVISOR"]) || null,
        vendedor: titulo(f["VENDEDOR"]),
        empresa: emp === "INDIVIDUAL" || !emp ? null : titulo(f["EMPRESA"]),
        obrigacao: obr,
        vencimento: iso(f["VENCIMENTO"]),
        vlBase,
        valor: pago ?? r2(vlBase * 0.5),
        valorEstimado: pago == null,
        statusRaw,
        status,
        dataPgto,
        beneficiarios: linhas.map((l) => ({
          codigo: (l["CD USUARIO"] ?? "").trim(),
          nome: titulo(l["NM USUARIO"]),
          vlBase: num(l["VL BASE"]),
          ...repique(l),
        })),
      });
    }
  }
  return out.sort((a, b) => (a.dataPgto ?? "9999").localeCompare(b.dataPgto ?? "9999") || a.praca.localeCompare(b.praca));
}

const norm = (s?: string | null) => (s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().trim();

// Linhas cruas do histórico de orçamentos → Orcamento, ligando à praça pelo código do vendedor
// (o mesmo CD VENDEDOR da coluna F de cada aba) e marcando quem já entrou na planilha.
export function montarOrcamentos(
  cols: string[],
  rows: unknown[][],
  contratos: Contrato[],
  vendedorPraca: Record<string, string>,
): Orcamento[] {
  const nomes = new Set(contratos.flatMap((c) => c.beneficiarios.map((b) => norm(b.nome))));
  return rows.map((r) => {
    const o = Object.fromEntries(cols.map((c, i) => [c, r[i] ?? null])) as Record<string, any>;
    const cod = o.statusCod as number | null;
    return {
      nu: o.nu,
      cliente: o.cliente,
      data: String(o.data).length <= 16 ? `${o.data}:00Z` : o.data,
      statusCod: cod,
      statusDesc: cod != null ? STATUS_HAPVIDA[cod] ?? `Status ${cod}` : null,
      total: o.total,
      vidas: o.vidas,
      cidade: o.cidade,
      uf: o.uf,
      codVendedor: o.codVendedor,
      praca: o.codVendedor ? vendedorPraca[o.codVendedor] ?? null : null,
      naPlanilha: nomes.has(norm(o.cliente)),
    };
  });
}

export function mapaVendedorPraca(abas: Record<string, Linha[]>): Record<string, string> {
  const m: Record<string, string> = {};
  for (const [praca, linhas] of Object.entries(abas))
    for (const l of linhas) if (l["CD VENDEDOR"]?.trim()) m[l["CD VENDEDOR"].trim()] = praca;
  return m;
}
