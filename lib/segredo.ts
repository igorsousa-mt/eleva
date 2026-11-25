import { createHash } from "node:crypto";

// Chave privada da service account, aceitando o JSON inteiro (como no painel-vendas) ou as variáveis separadas.
export function chavePrivada(): { email?: string; key?: string } {
  let email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  let key = process.env.GOOGLE_PRIVATE_KEY;
  const saJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (saJson) {
    try {
      const sa = JSON.parse(saJson) as { client_email: string; private_key: string };
      email = sa.client_email;
      key = sa.private_key;
    } catch {}
  }
  return { email, key: key?.replace(/\\n/g, "\n") };
}

// Segredo das sessões derivado de valores que só o servidor tem (sem variável extra para configurar).
export function segredoSessao(): Uint8Array {
  const base = [process.env.SESSION_SECRET, process.env.MASTER_PASSWORD, chavePrivada().key].filter(Boolean).join("|");
  if (!base) throw new Error("Configure MASTER_LOGIN e MASTER_PASSWORD na Vercel");
  return new Uint8Array(createHash("sha256").update("eleva:" + base).digest());
}
