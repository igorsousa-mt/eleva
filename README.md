# ELEVA · Pagamentos aos vendedores

Painel simples do Projeto ELEVA: o que já foi pago, o que está programado e o que está retido para cada vendedor, por praça.

## Telas

- **Pagamentos** — lê a planilha *Parcela Vendedor - PROJETO ELEVA* (abas `COD 5A67`, `5A68`, `5A69`, `5A6A`, `5A71`).
  - Cada contrato = linhas com a mesma OBRIGAÇÃO (col. J). Cliente/código = col. Q / P.
  - Valor do vendedor = col. X (VL PAGO, 50% da 1ª parcela). Se X estiver vazia, mostra 50% do VL BASE como *estimado*.
  - Col. V = `EMPRESA` → **Retido** (venda ainda sem vendedor reconhecido). Vazia → **Em análise**.
  - Col. W = data de pagamento: passou → **Pago**; futura → **Programado**.
- **Em andamento** — vendas do *Histórico de orçamentos* (ai-plans-assistent) que ainda não entraram na planilha, com previsão de 50% da mensalidade. A praça vem do código do vendedor (o mesmo CD VENDEDOR da col. F de cada aba).

Filtros ficam no endereço (`?praca=5A67&status=programado`), dá para mandar o link já filtrado.

## Praças

| Código | Praça |
|---|---|
| 5A67 | Fortaleza |
| 5A68 | São Paulo |
| 5A69 | Minas Gerais |
| 5A6A | Curitiba |
| 5A71 | Porto Alegre |

## Dados

- `lib/dados.ts` lê a planilha ao vivo pela Sheets API quando as variáveis abaixo existem (relê a cada 5 min). Sem elas, usa `data/planilha-snapshot.json`.
- `data/orcamentos.json` — cópia do histórico de orçamentos (capturada pelo navegador logado).

## Variáveis de ambiente (Vercel)

| Nome | Valor |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_JSON` | JSON da service account (o mesmo do painel-vendas: `painel-vendas@painel-amels.iam.gserviceaccount.com`) |
| `ELEVA_SHEET_ID` | opcional; padrão `119wI_BxLgAgkLtjTag9NCs2CAPh2nYiRyNKHWnety80` |

A planilha já está compartilhada (leitura) com essa service account.

## Rodar

```bash
npm install
npm run dev
```
