import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { listarUsuarios } from "@/lib/usuarios";
import { credencial } from "@/lib/google";
import { alternarAtivo, resetarSenha } from "../acoes";

export const dynamic = "force-dynamic";

export default async function Acessos() {
  await exigirSessao("MASTER");
  let usuarios: Awaited<ReturnType<typeof listarUsuarios>> = [];
  let erro = "";
  if (!credencial() && !process.env.ELEVA_USUARIOS_ARQUIVO) erro = "Falta a variável GOOGLE_SERVICE_ACCOUNT_JSON na Vercel: sem ela não dá para ler nem gravar as senhas das supervisoras.";
  else try {
    usuarios = await listarUsuarios();
  } catch (e) {
    erro = "Não consegui ler a aba “ELEVA Usuarios” da planilha Acessos Painel. Confira a variável GOOGLE_SERVICE_ACCOUNT_JSON.";
  }
  return (
    <main className="acessos">
      <Link href="/" className="voltar">← Voltar aos pagamentos</Link>
      <h1>Acessos</h1>
      <p className="sub">Cada supervisora vê só os contratos dos seus vendedores. Para incluir alguém, adicione uma linha na aba “ELEVA Usuarios” da planilha Acessos Painel (login, nome, SUPERVISOR e o nome do supervisor como aparece na coluna E) e use “Voltar senha para 123456”: no primeiro acesso ela é obrigada a trocar.</p>
      {erro ? <p className="erro">{erro}</p> : null}
      <div className="tabela">
        <div className="tr th acc"><span>Usuária</span><span>Supervisor na planilha</span><span>Situação</span><span>Senha</span></div>
        {usuarios.map((u) => (
          <div className="tr acc" key={u.login}>
            <span className="cli"><b>{u.nome}</b><small>login: {u.login}</small></span>
            <span>{u.supervisor}</span>
            <span>
              <em className={`tag ${!u.ativo ? "t-retido" : !u.senhaHash ? "t-analise" : u.trocar ? "t-programado" : "t-pago"}`}>
                {!u.ativo ? "Inativa" : !u.senhaHash ? "Sem senha" : u.trocar ? "Aguardando 1º acesso" : "Ativa"}
              </em>
              <form action={alternarAtivo} className="inline">
                <input type="hidden" name="login" value={u.login} />
                <input type="hidden" name="ativo" value={u.ativo ? "NAO" : "SIM"} />
                <button className="link">{u.ativo ? "Desativar" : "Ativar"}</button>
              </form>
            </span>
            <form action={resetarSenha} className="senhaform">
              <input type="hidden" name="login" value={u.login} />
              <button>Voltar senha para 123456</button>
              <small>{u.trocar ? "Vai trocar no próximo acesso." : "Ela troca no próximo acesso."}</small>
            </form>
          </div>
        ))}
      </div>
    </main>
  );
}
