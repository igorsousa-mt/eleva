"use client";

import { useActionState } from "react";
import { entrar } from "../acoes";
import LogoAmels from "../logo";

export default function Login() {
  const [estado, acao, enviando] = useActionState(entrar, {});
  return (
    <div className="auth">
      <form action={acao} className="authbox">
        <div className="brand">
          <LogoAmels size={40} />
          <div><strong>ELEVA</strong><span>Amels · pagamentos aos vendedores</span></div>
        </div>
        <label>Login<input name="login" autoComplete="username" autoCapitalize="none" required /></label>
        <label>Senha<input name="senha" type="password" autoComplete="current-password" required /></label>
        {estado?.erro ? <p className="erro">{estado.erro}</p> : null}
        <button className="primario" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
      </form>
    </div>
  );
}
