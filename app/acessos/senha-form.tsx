"use client";

import { useActionState } from "react";
import { definirSenhaUsuario } from "../acoes";

export default function SenhaForm({ login }: { login: string }) {
  const [estado, acao, enviando] = useActionState(definirSenhaUsuario, {});
  return (
    <form action={acao} className="senhaform">
      <input type="hidden" name="login" value={login} />
      <input name="senha" type="text" placeholder="Nova senha provisória" minLength={8} required autoComplete="off" aria-label={`Senha provisória de ${login}`} />
      <button disabled={enviando}>{enviando ? "…" : "Definir"}</button>
      {estado?.ok ? <small className="ok">{estado.ok}</small> : estado?.erro ? <small className="erro">{estado.erro}</small> : null}
    </form>
  );
}
