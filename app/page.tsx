import { exigirSessao } from "@/lib/auth";
import { carregarDados } from "@/lib/dados";
import Painel from "./painel";

export const dynamic = "force-dynamic";

const norm = (s?: string | null) => (s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().trim();

export default async function Page() {
  const sessao = await exigirSessao();
  const dados = await carregarDados();
  if (sessao.perfil !== "MASTER") {
    // Supervisora: só os contratos dos seus vendedores, filtrados no servidor.
    dados.contratos = dados.contratos.filter((c) => norm(c.supervisor) === norm(sessao.supervisor));
    dados.orcamentos = [];
    dados.rascunhos = 0;
  }
  return <Painel dados={dados} sessao={{ nome: sessao.nome, perfil: sessao.perfil }} />;
}
