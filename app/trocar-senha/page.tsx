"use client";

import { useActionState } from "react";
import { trocarSenha } from "../acoes";

export default function TrocarSenha() {
  const [estado, acao, enviando] = useActionState(trocarSenha, {});
  return (
    <div className="auth">
      <form action={acao} className="authbox">
        <h1>Crie sua senha</h1>
        <p className="sub">Este é seu primeiro acesso ao ELEVA. Troque a senha inicial (123456) por uma só sua, com pelo menos 6 caracteres.</p>
        <label>Nova senha<input name="nova" type="password" autoComplete="new-password" minLength={6} required /></label>
        <label>Repita a senha<input name="confirma" type="password" autoComplete="new-password" minLength={6} required /></label>
        {estado?.erro ? <p className="erro">{estado.erro}</p> : null}
        <button className="primario" disabled={enviando}>{enviando ? "Salvando…" : "Salvar e entrar"}</button>
      </form>
    </div>
  );
}
