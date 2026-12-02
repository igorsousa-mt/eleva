import "server-only";
import { JWT } from "google-auth-library";

import { chavePrivada, segredoSessao } from "./segredo";
export { segredoSessao };

export function credencial(): { email: string; key: string } | null {
  const { email, key } = chavePrivada();
  return email && key ? { email, key } : null;
}

let cliente: JWT | null = null;
export async function tokenGoogle(): Promise<string | null> {
  const c = credencial();
  if (!c) return null;
  cliente ??= new JWT({ email: c.email, key: c.key, scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  const { token } = await cliente.getAccessToken();
  return token ?? null;
}

export async function sheetsGet(id: string, ranges: string[], revalidate = 300) {
  const token = await tokenGoogle();
  if (!token) return null;
  const qs = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join("&");
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values:batchGet?${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
    ...(revalidate ? { next: { revalidate } } : { cache: "no-store" as const }),
  });
  if (!res.ok) throw new Error(`Sheets API ${res.status}`);
  return ((await res.json()) as { valueRanges: { values?: string[][] }[] }).valueRanges.map((v) => v.values ?? []);
}

export async function sheetsTitulos(id: string): Promise<string[] | null> {
  const token = await tokenGoogle();
  if (!token) return null;
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}?fields=sheets.properties.title`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Sheets API ${res.status}`);
  return ((await res.json()) as { sheets: { properties: { title: string } }[] }).sheets.map((s) => s.properties.title);
}

export async function sheetsUpdate(id: string, range: string, values: string[][]) {
  const token = await tokenGoogle();
  if (!token) throw new Error("Sem credencial do Google");
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
    { method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ values }) },
  );
  if (!res.ok) throw new Error(`Sheets API ${res.status}`);
}

