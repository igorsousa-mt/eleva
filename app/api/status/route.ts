import { carregarDados } from "@/lib/dados";
import { credencial } from "@/lib/google";

export const dynamic = "force-dynamic";

// Saúde do sistema, sem dados de clientes: de onde vêm os dados e quantos contratos foram lidos.
export async function GET() {
  const d = await carregarDados();
  return Response.json({
    planilha: d.fonte === "planilha" ? "ao vivo" : "cópia local (sem acesso à planilha)",
    credencialGoogle: !!credencial(),
    loginMaster: !!(process.env.MASTER_LOGIN && process.env.MASTER_PASSWORD),
    contratos: d.contratos.length,
    orcamentosCapturadosEm: d.orcamentosEm,
    verificadoEm: new Date().toISOString(),
  });
}
