# ELEVA · Pagamentos aos vendedores

Painel simples do Projeto ELEVA: o que já foi pago, o que está programado e o que está retido para cada vendedor, por praça.

## Telas

- **Pagamentos** — lê a planilha *Parcela Vendedor - PROJETO ELEVA* (abas `COD 5A67`, `5A68`, `5A69`, `5A6A`, `5A71`).
  - Cada contrato = linhas com a mesma OBRIGAÇÃO (col. J). Cliente/código = col. Q / P.
  - Valor do vendedor = col. X (VL PAGO, 50% da 1ª parcela). Se X estiver vazia, mostra 50% do VL BASE como *estimado*.
  - Col. S (REPIQUE/USUARIO ANT.): `N` = normal; `S <código>` = **repique**. Repique não gera receita, então fica fora da soma do VL BASE e da comissão estimada, e aparece com a etiqueta vermelha "repique". Valores já lançados na col. X não são alterados.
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
| `MASTER_LOGIN` | mesmo login master do amels.app |
| `MASTER_PASSWORD` | mesma senha master do amels.app |
| `ELEVA_SHEET_ID` | opcional; padrão `119wI_BxLgAgkLtjTag9NCs2CAPh2nYiRyNKHWnety80` |

A planilha já está compartilhada (leitura) com essa service account.

## Rodar

```bash
npm install
npm run dev
```

## Login

- **Master** (`MASTER_LOGIN`/`MASTER_PASSWORD`): vê tudo, a aba *Em andamento* e a tela **Acessos**.
- **Supervisoras**: ficam na aba **ELEVA Usuarios** da planilha *Acessos Painel* (senha em bcrypt; inicial 123456 com troca obrigatória no 1º acesso). Cada uma vê só os contratos em que a coluna E (SUPERVISOR) tem o seu nome — o filtro é feito no servidor.
  - Logins: `patricia.caula`, `patricia.maia`, `antonia`.
  - Senha inicial **123456**; no primeiro login ela é obrigada a criar a própria. O master pode voltar a senha para 123456 em **Acessos**.
  - Supervisoras não veem o valor da 1ª parcela (VL BASE), só a comissão — removido no servidor.
  - Para incluir outra supervisora, adicione uma linha na aba (Login, Nome, SUPERVISOR, nome como na coluna E, vazio, SIM, SIM).
- Sessão em JWT (cookie httpOnly, 7 dias). O segredo é derivado da senha master + chave da service account.
