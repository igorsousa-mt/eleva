"use client";

import { useActionState } from "react";
import { trocarSenha } from "../acoes";

export default function TrocarSenha() {
  const [estado, acao, enviando] = useActionState(trocarSenha, {});
  return (
    <div className="auth">
      <form action={acao} className="authbox">
        <h1>Crie sua senha</h1>
        <p className="sub">Este é seu primeiro acesso ao ELEVA. Escolha uma senha só sua, com pelo menos 8 caracteres.</p>
        <label>Nova senha<input name="nova" type="password" autoComplete="new-password" minLength={8} required /></label>
        <label>Repita a senha<input name="confirma" type="password" autoComplete="new-password" minLength={8} required /></label>
        {estado?.erro ? <p className="erro">{estado.erro}</p> : null}
        <button className="primario" disabled={enviando}>{enviando ? "Salvando…" : "Salvar e entrar"}</button>
      </form>
    </div>
  );
}
