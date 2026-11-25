"use client";

import { useActionState } from "react";
import { entrar } from "../acoes";

export default function Login() {
  const [estado, acao, enviando] = useActionState(entrar, {});
  return (
    <div className="auth">
      <form action={acao} className="authbox">
        <div className="brand">
          <span className="mark" aria-hidden>
            <svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 18 L10 11 L14 14 L20 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M15 6 H20 V11" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </span>
          <div><strong>ELEVA</strong><span>Pagamentos aos vendedores</span></div>
        </div>
        <label>Login<input name="login" autoComplete="username" autoCapitalize="none" required /></label>
        <label>Senha<input name="senha" type="password" autoComplete="current-password" required /></label>
        {estado?.erro ? <p className="erro">{estado.erro}</p> : null}
        <button className="primario" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
      </form>
    </div>
  );
}
