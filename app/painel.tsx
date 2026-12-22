"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { Contrato, Dados, Orcamento, Status } from "@/lib/eleva";
import { PRACAS } from "@/lib/eleva";
import { sair } from "./acoes";
import LogoAmels from "./logo";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dt = (iso: string | null, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }) =>
  iso ? new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("pt-BR", opts) : "—";
// "12:46" se for hoje; "24/11 18:30" se for de outro dia.
const atualizado = (iso: string, hoje: string) => {
  const d = new Date(iso);
  const tz = { timeZone: "America/Sao_Paulo" } as const;
  const hora = d.toLocaleTimeString("pt-BR", { ...tz, hour: "2-digit", minute: "2-digit" });
  const dia = d.toLocaleDateString("en-CA", tz);
  return dia === hoje ? hora : `${d.toLocaleDateString("pt-BR", { ...tz, day: "2-digit", month: "2-digit" })} ${hora}`;
};
const diaSemana = (iso: string) =>
  new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });

const STATUS: Record<Status, { rotulo: string; desc: string }> = {
  pago: { rotulo: "Pago", desc: "Data de pagamento já passou" },
  programado: { rotulo: "Programado", desc: "Pagamento agendado" },
  retido: { rotulo: "Retido", desc: "EMPRESA — venda ainda sem vendedor reconhecido" },
  analise: { rotulo: "Em análise", desc: "Sem status na planilha ainda" },
};
const ORDEM: Status[] = ["programado", "pago", "retido", "analise"];

// Etapas do histórico de orçamentos (códigos de status da Hapvida)
const ETAPAS: { id: string; rotulo: string; cods: (number | null)[] }[] = [
  { id: "pagamento", rotulo: "Aguardando pagamento", cods: [3] },
  { id: "confirmacao", rotulo: "Confirmação do cliente", cods: [6, 17, 5] },
  { id: "aprovado", rotulo: "Autorizado / processado", cods: [8, 9, 12] },
  { id: "aberto", rotulo: "Em aberto", cods: [null, 1, 10, 11] },
  { id: "perdido", rotulo: "Cancelado / recusado", cods: [2, 13, 14, 15] },
];
const etapaDe = (o: Orcamento) => ETAPAS.find((e) => e.cods.includes(o.statusCod))?.id ?? "aberto";

function useUrlState() {
  const [q, setQ] = useState<URLSearchParams>(() => new URLSearchParams());
  useEffect(() => setQ(new URLSearchParams(window.location.search)), []);
  const set = (k: string, v: string[] | string | null) => {
    const n = new URLSearchParams(q);
    n.delete(k);
    if (Array.isArray(v)) v.forEach((x) => n.append(k, x));
    else if (v) n.set(k, v);
    setQ(n);
    const s = n.toString();
    window.history.replaceState(null, "", s ? `?${s}` : window.location.pathname);
  };
  const clear = (keep: string[] = [], extra: Record<string, string> = {}) => {
    const n = new URLSearchParams(extra);
    keep.forEach((k) => q.getAll(k).forEach((v) => n.append(k, v)));
    setQ(n);
    const s = n.toString();
    window.history.replaceState(null, "", s ? `?${s}` : window.location.pathname);
  };
  return { q, set, clear };
}

function toggle(arr: string[], v: string) {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

export default function Painel({ dados, sessao }: { dados: Dados; sessao: { nome: string; perfil: string } }) {
  const master = sessao.perfil === "MASTER";
  const { q, set, clear } = useUrlState();
  const aba = master && q.get("aba") === "andamento" ? "andamento" : "pagamentos";

  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <LogoAmels size={36} />
          <div>
            <strong>ELEVA</strong>
            <span>Amels · pagamentos aos vendedores</span>
          </div>
        </div>
        <nav className="tabs" role="tablist">
          <button role="tab" aria-selected={aba === "pagamentos"} onClick={() => clear()}>Pagamentos</button>
          {master ? <button role="tab" aria-selected={aba === "andamento"} onClick={() => clear([], { aba: "andamento" })}>
            Em andamento <span className="pill">{unicos(dados.orcamentos).filter((o) => ["pagamento", "confirmacao", "aprovado"].includes(etapaDe(o)) && !o.naPlanilha).length}</span>
          </button> : null}
        </nav>
        <div className="sync" title={dados.fonte === "planilha" ? "Lido direto da planilha" : "Cópia da planilha (sem acesso ao vivo configurado)"}>
          <i className={dados.fonte === "planilha" ? "on" : "off"} />
          Atualizado {atualizado(dados.atualizadoEm, dados.hoje)}
        </div>
        <div className="user">
          <span>{sessao.nome}</span>
          {master ? <a href="/acessos">Acessos</a> : null}
          <form action={sair}><button>Sair</button></form>
        </div>
      </header>
      <main>{aba === "pagamentos" ? <Pagamentos dados={dados} q={q} set={set} clear={clear} master={master} /> : <Andamento dados={dados} q={q} set={set} clear={clear} />}</main>
    </div>
  );
}

type UrlProps = { master?: boolean; dados: Dados; q: URLSearchParams; set: (k: string, v: string[] | string | null) => void; clear: (keep?: string[], extra?: Record<string, string>) => void };

function Pagamentos({ dados, q, set, clear, master }: UrlProps) {
  const pracas = q.getAll("praca");
  const status = q.getAll("status") as Status[];
  const sup = q.get("sup") ?? "";
  const vend = q.get("vend") ?? "";
  const busca = q.get("q") ?? "";
  const [aberto, setAberto] = useState<string | null>(null);

  const base = useMemo(
    () =>
      dados.contratos.filter((c) => {
        if (pracas.length && !pracas.includes(c.praca)) return false;
        if (sup && (c.supervisor ?? "—") !== sup) return false;
        if (vend && c.vendedor !== vend) return false;
        if (busca) {
          const t = busca.toUpperCase();
          const hay = [c.vendedor, c.supervisor, c.empresa, c.obrigacao, c.filial, ...c.beneficiarios.flatMap((b) => [b.nome, b.codigo])]
            .join(" ")
            .toUpperCase();
          if (!hay.includes(t)) return false;
        }
        return true;
      }),
    [dados.contratos, pracas.join(), sup, vend, busca],
  );
  const lista = status.length ? base.filter((c) => status.includes(c.status)) : base;

  const tot = (s: Status) => base.filter((c) => c.status === s).reduce((a, c) => a + c.valor, 0);
  const qtd = (s: Status) => base.filter((c) => c.status === s).length;
  const proxima = base.filter((c) => c.status === "programado").map((c) => c.dataPgto!).sort()[0];

  const supervisores = [...new Set(dados.contratos.map((c) => c.supervisor ?? "—"))].sort();
  const vendedores = [...new Set(dados.contratos.filter((c) => !sup || (c.supervisor ?? "—") === sup).map((c) => c.vendedor))].sort();

  const grupos = useMemo(() => {
    const m = new Map<string, Contrato[]>();
    for (const c of lista) {
      const k = c.status === "retido" || c.status === "analise" ? c.status : c.dataPgto ?? "analise";
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(c);
    }
    const datas = [...m.keys()].filter((k) => /^\d{4}/.test(k)).sort((a, b) => b.localeCompare(a));
    const futuras = datas.filter((d) => d > dados.pagoAte).reverse();
    const passadas = datas.filter((d) => d <= dados.pagoAte);
    return [...futuras, ...(m.has("retido") ? ["retido"] : []), ...(m.has("analise") ? ["analise"] : []), ...passadas].map((k) => ({ k, itens: m.get(k)! }));
  }, [lista, dados.pagoAte]);

  const porPraca = PRACAS.map((p) => {
    const cs = dados.contratos.filter((c) => c.praca === p.codigo);
    return { ...p, n: cs.length, total: cs.reduce((a, c) => a + c.valor, 0) };
  });

  const algumFiltro = pracas.length || status.length || sup || vend || busca;

  return (
    <>
      <section className={`kpis${master ? "" : " k2"}`}>
        {ORDEM.filter((s) => master || qtd(s) > 0 || s === "programado" || s === "pago").map((s) => (
          <button key={s} className={`kpi k-${s}`} aria-pressed={status.includes(s)} onClick={() => set("status", toggle(status, s))}>
            <span className="kl"><i className={`dot d-${s}`} />{STATUS[s].rotulo}</span>
            <strong>{brl(tot(s))}</strong>
            <span className="ks">
              {qtd(s)} {qtd(s) === 1 ? "contrato" : "contratos"}
              {s === "programado" && proxima ? ` · próximo em ${dt(proxima, { day: "2-digit", month: "2-digit" })}` : ""}
              {s === "retido" ? " · aguardando reconhecimento" : ""}
            </span>
          </button>
        ))}
      </section>

      <section className="pracas">
        {porPraca.map((p) => (
          <button key={p.codigo} aria-pressed={pracas.includes(p.codigo)} onClick={() => set("praca", toggle(pracas, p.codigo))}>
            <span className="pc">{p.codigo}</span>
            <span className="pn">{p.nome}</span>
            <span className="pv">{p.n ? brl(p.total) : "sem lançamentos"}</span>
          </button>
        ))}
      </section>

      <section className="filtros">
        <input type="search" placeholder="Buscar cliente, código, vendedor ou contrato…" value={busca} onChange={(e) => set("q", e.target.value || null)} />
        {supervisores.length > 1 ? <select value={sup} onChange={(e) => { set("sup", e.target.value || null); }} aria-label="Supervisor">
          <option value="">Todos os supervisores</option>
          {supervisores.map((s) => <option key={s} value={s}>{s === "—" ? "Sem supervisor" : s}</option>)}
        </select> : null}
        <select value={vend} onChange={(e) => set("vend", e.target.value || null)} aria-label="Vendedor">
          <option value="">Todos os vendedores</option>
          {vendedores.map((s) => <option key={s}>{s}</option>)}
        </select>
        {algumFiltro ? (
          <button className="limpar" onClick={() => clear()}>Limpar filtros</button>
        ) : null}
      </section>

      {grupos.length === 0 ? (
        <p className="vazio">Nenhum pagamento com esses filtros.</p>
      ) : (
        grupos.map(({ k, itens }) => {
          const soma = itens.reduce((a, c) => a + c.valor, 0);
          const titulo = k === "retido" ? "Retidos — EMPRESA" : k === "analise" ? "Em análise — sem status" : diaSemana(k);
          const sub = k === "retido" ? STATUS.retido.desc : k === "analise" ? STATUS.analise.desc : k > dados.pagoAte ? (k === dados.hoje ? "Programado · pago às 14h" : "Programado") : "Pago";
          return (
            <section key={k} className={`grupo g-${k === "retido" || k === "analise" ? k : k > dados.pagoAte ? "programado" : "pago"}`}>
              <div className="gh">
                <div>
                  <h2>{titulo}</h2>
                  <span>{sub} · {itens.length} {itens.length === 1 ? "contrato" : "contratos"}</span>
                </div>
                <strong>{brl(soma)}</strong>
              </div>
              <div className={`tabela${master ? "" : " sem-base"}`} role="table">
                <div className="tr th" role="row">
                  <span>Cliente</span><span>Praça</span><span>Vendedor</span>{master ? <span className="num">1ª parcela</span> : null}<span className="num">{master ? "Vendedor (50%)" : "Comissão"}</span><span>Pagamento</span><span>Status</span>
                </div>
                {itens.map((c) => {
                  const t = c.beneficiarios[0]; // titular = 1ª linha do contrato
                  const open = aberto === c.id;
                  return (
                    <Fragment key={c.id}>
                      <button className="tr" role="row" aria-expanded={open} onClick={() => setAberto(open ? null : c.id)}>
                        <span className="cli">
                          <b>{c.empresa ?? t.nome}{!c.empresa && t.repique ? <Repique b={t} /> : null}</b>
                          <small>{c.empresa ? `${c.beneficiarios.length} vidas · ${t.codigo}` : `${t.codigo}${c.beneficiarios.length > 1 ? ` · +${c.beneficiarios.length - 1} ${c.beneficiarios.length === 2 ? "vida" : "vidas"}` : ""}`}</small>
                        </span>
                        <span className="pr"><b>{c.praca}</b><small>{c.filial}</small></span>
                        <span className="ve"><b>{c.vendedor}</b><small>{c.supervisor ?? "sem supervisor"}</small></span>
                        {master && c.vlBase != null ? <span className="num">{brl(c.vlBase)}</span> : null}
                        <span className="num val">{brl(c.valor)}{c.valorEstimado ? <small title="Valor ainda não lançado na planilha">estimado</small> : null}</span>
                        <span className="pg">{c.dataPgto ? dt(c.dataPgto) : "—"}</span>
                        <span><em className={`tag t-${c.status}`}>{STATUS[c.status].rotulo}</em></span>
                      </button>
                      {open ? (
                        <div className="det">
                          <dl>
                            <div><dt>Contrato (obrigação)</dt><dd>{c.obrigacao}</dd></div>
                            <div><dt>Vencimento 1ª parcela</dt><dd>{dt(c.vencimento)}</dd></div>
                            <div><dt>Data de pagamento</dt><dd>{dt(c.dataPgto)}</dd></div>
                            {master ? <div><dt>Status na planilha</dt><dd>{c.statusRaw || "—"}</dd></div> : null}
                          </dl>
                          {c.beneficiarios.length > (c.empresa ? 0 : 1) ? (
                            <table>
                              <thead><tr><th>Código</th><th>{c.empresa ? "Beneficiários" : "Outros beneficiários"}</th>{master ? <th className="num">VL base</th> : null}</tr></thead>
                              <tbody>
                                {c.beneficiarios.slice(c.empresa ? 0 : 1).map((b) => (
                                  <tr key={b.codigo}>
                                    <td className="mono">{b.codigo}</td>
                                    <td>{b.nome}{b.repique ? <Repique b={b} /> : null}</td>
                                    {master ? <td className={`num${b.repique ? " riscado" : ""}`}>{b.vlBase != null ? brl(b.vlBase) : "—"}</td> : null}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          ) : (
                            <p className="so-titular">Só o titular neste contrato.</p>
                          )}
                        </div>
                      ) : null}
                    </Fragment>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
      {master ? (
        <p className="nota">
          Valor do vendedor = coluna X (VL PAGO) da planilha, que corresponde a 50% da 1ª parcela. Quando a coluna X ainda está vazia, mostramos 50% do VL BASE como <i>estimado</i>. Supervisoras não veem a coluna da 1ª parcela, só a comissão.
        </p>
      ) : null}
    </>
  );
}

function Andamento({ dados, q, set, clear }: UrlProps) {
  const etapas = q.getAll("etapa");
  const pracas = q.getAll("praca");
  const busca = q.get("q") ?? "";
  const incluirPlanilha = q.get("todos") === "1";
  const base = unicos(dados.orcamentos).filter(
    (o) => (incluirPlanilha || !o.naPlanilha) && (!pracas.length || (o.praca && pracas.includes(o.praca))),
  );
  const lista = base
    // Sem etapa marcada: a lista esconde canceladas/recusadas, mas a busca procura em todas.
    .filter((o) => (etapas.length ? etapas.includes(etapaDe(o)) : busca ? true : etapaDe(o) !== "perdido"))
    .filter((o) => !busca || [o.cliente, o.nu, o.cidade, o.uf].join(" ").toUpperCase().includes(busca.toUpperCase()))
    .sort((a, b) => b.data.localeCompare(a.data));
  const nomePraca = (c: string | null) => PRACAS.find((p) => p.codigo === c)?.nome;

  return (
    <>
      <div className="aviso">
        Vendas do <b>Histórico de orçamentos</b> que ainda não apareceram na planilha de pagamento.
        No site, por enquanto, todas aparecem com supervisora Lívia e promotor Leonardo (fase de testes); o vendedor e o supervisor certos aparecem quando a venda entra na planilha.
        {dados.orcamentosEm ? <> Capturado em {dt(dados.orcamentosEm, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}.</> : null}
      </div>
      <section className="kpis k5">
        {ETAPAS.map((e) => {
          const cs = base.filter((o) => etapaDe(o) === e.id);
                    return (
            <button key={e.id} className="kpi" aria-pressed={etapas.includes(e.id)} onClick={() => set("etapa", toggle(etapas, e.id))}>
              <span className="kl"><i className={`dot tag e-${e.id}`} />{e.rotulo}</span>
              <strong>{cs.length}</strong>
              <span className="ks">{cs.length === 1 ? "venda" : "vendas"}</span>
            </button>
          );
        })}
      </section>
      <section className="pracas">
        {PRACAS.map((p) => {
          const n = unicos(dados.orcamentos).filter((o) => o.praca === p.codigo && !o.naPlanilha && ["pagamento", "confirmacao", "aprovado"].includes(etapaDe(o))).length;
          return (
            <button key={p.codigo} aria-pressed={pracas.includes(p.codigo)} onClick={() => set("praca", toggle(pracas, p.codigo))}>
              <span className="pc">{p.codigo}</span>
              <span className="pn">{p.nome}</span>
              <span className="pv">{n ? `${n} em andamento` : "nenhuma em andamento"}</span>
            </button>
          );
        })}
      </section>
      <section className="filtros">
        <input type="search" placeholder="Buscar cliente, nº do orçamento ou cidade…" value={busca} onChange={(e) => set("q", e.target.value || null)} />
        <label className="chk">
          <input type="checkbox" checked={incluirPlanilha} onChange={(e) => set("todos", e.target.checked ? "1" : null)} />
          Incluir os que já estão na planilha
        </label>
        {etapas.length || pracas.length || busca || incluirPlanilha ? (
          <button className="limpar" onClick={() => clear([], { aba: "andamento" })}>Limpar filtros</button>
        ) : null}
      </section>
      {lista.length === 0 ? (
        <p className="vazio">{dados.orcamentos.length ? "Nenhum orçamento com esses filtros." : "Os orçamentos ainda não foram sincronizados."}</p>
      ) : (
        <div className="tabela and" role="table">
          <div className="tr th" role="row">
            <span>Cliente</span><span>Orçamento</span><span>Praça</span><span className="num">Mensalidade</span><span>Etapa</span>
          </div>
          {lista.map((o, i) => (
            <div className="tr" role="row" key={(o.nu ?? o.cliente ?? "") + i}>
              <span className="cli"><b>{o.cliente ?? "Sem nome ainda"}</b><small>{o.vidas ?? "—"} {o.vidas === 1 ? "vida" : "vidas"} · {o.cidade ? `${titulo(o.cidade)}/${o.uf}` : "—"}{o.naPlanilha ? " · já na planilha" : ""}</small></span>
              <span className="pr"><b>{o.nu ? `Nº ${o.nu}` : "—"}</b><small>{dt(o.data, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</small></span>
              <span className="ve"><b>{o.praca ?? "—"}</b><small>{nomePraca(o.praca) ?? (o.codVendedor ? `cód. ${o.codVendedor}` : "sem código")}</small></span>
              <span className="num">{o.total != null ? brl(o.total) : "—"}</span>
              <span><em className={`tag e-${etapaDe(o)}`}>{o.statusDesc ?? "Sem status"}</em></span>
            </div>
          ))}
        </div>
      )}
      {dados.rascunhos ? <p className="nota">Além destes, há {dados.rascunhos} orçamentos iniciados no site sem cliente identificado (rascunhos), que não entram na lista.</p> : null}
    </>
  );
}

const titulo = (s: string) => s.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

// Um cliente costuma ter várias tentativas no site (canceladas e refeitas): fica a mais avançada, e entre iguais a mais recente.
const PESO: Record<string, number> = { aprovado: 5, pagamento: 4, confirmacao: 3, aberto: 2, perdido: 1 };
const chave = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/\s+/g, " ").trim();
function unicos(orcs: Orcamento[]): Orcamento[] {
  const m = new Map<string, Orcamento>();
  for (const o of orcs) {
    const k = o.cliente ? chave(o.cliente) : `#${o.nu}`;
    const a = m.get(k);
    if (!a || PESO[etapaDe(o)] > PESO[etapaDe(a)] || (PESO[etapaDe(o)] === PESO[etapaDe(a)] && o.data > a.data)) m.set(k, o);
  }
  return [...m.values()];
}

function Repique({ b }: { b: { usuarioAnterior: string | null } }) {
  return (
    <em className="repique" title={`Repique: não gera comissão${b.usuarioAnterior ? ` · usuário anterior ${b.usuarioAnterior}` : ""}`}>
      repique
    </em>
  );
}
