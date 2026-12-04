import type { FormData } from "./docgen";
import type { Mode, Stage } from "./catalog";

export interface Purchase {
  mode: Mode;
  stage: Stage;
  docs: string[];
  at: string;
  orderId?: string;
}

export interface Cabinet {
  form: Partial<FormData>;
  purchases: Purchase[];
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Не удалось сохранить данные.");
  return data as T;
}

export async function loadCabinet(_userId?: string): Promise<Cabinet> {
  const data = await apiRequest<Cabinet>("/api/cabinet");
  return {
    form: data.form ?? {},
    purchases: Array.isArray(data.purchases) ? data.purchases : [],
  };
}

export async function saveForm(_userId: string, form: FormData) {
  await apiRequest<{ ok: boolean }>("/api/cabinet/form", {
    method: "PUT",
    body: JSON.stringify({ form }),
  });
}

export async function recordConsent(consentVersion: string, policyVersion: string, fio: string) {
  await apiRequest<{ ok: boolean }>("/api/consents", {
    method: "POST",
    body: JSON.stringify({ consentVersion, policyVersion, fio }),
  });
}

export interface ConsentRecord {
  id: string;
  user_id: string;
  email: string;
  fio?: string;
  consent_version: string;
  policy_version: string;
  ip: string;
  user_agent: string;
  created_at: string;
}

/** Owner emails that see the consent registry; the server enforces the same list. */
export const ADMIN_EMAILS = ["semen.vereskunov@gmail.com"];
export const isAdminEmail = (email: string) => ADMIN_EMAILS.includes(email.trim().toLowerCase());

export async function loadConsents(): Promise<ConsentRecord[]> {
  const data = await apiRequest<{ consents?: ConsentRecord[] }>("/api/admin/consents");
  return Array.isArray(data.consents) ? data.consents : [];
}

export function consentsCsv(list: ConsentRecord[]): string {
  const cell = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["Дата и время (UTC)", "ФИО", "Email", "ID пользователя", "Версия согласия", "Версия политики", "IP", "Браузер/устройство", "ID записи"];
  const body = list.map((c) => [c.created_at, c.fio ?? "", c.email, c.user_id, c.consent_version, c.policy_version, c.ip, c.user_agent, c.id].map(cell).join(";"));
  return "\uFEFF" + [head.map(cell).join(";"), ...body].join("\r\n");
}
