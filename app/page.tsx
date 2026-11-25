import { carregarDados } from "@/lib/dados";
import Painel from "./painel";

export const revalidate = 300; // relê a planilha a cada 5 minutos

export default async function Page() {
  const dados = await carregarDados();
  return <Painel dados={dados} />;
}
