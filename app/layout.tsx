import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ELEVA · Pagamentos",
  description: "Pagamentos aos vendedores do Projeto ELEVA",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
