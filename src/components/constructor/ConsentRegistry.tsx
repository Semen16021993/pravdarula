import { useEffect, useMemo, useState } from "react";
import { Download, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { consentsCsv, loadConsents, type ConsentRecord } from "@/lib/cabinet";

const fmt = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("ru-RU", { timeZone: "Europe/Moscow" });
};

/** Owner-only registry of personal-data consents stored in YDB. */
export function ConsentRegistry() {
  const [list, setList] = useState<ConsentRecord[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    loadConsents().then(setList).catch((e: Error) => setError(e.message));
  }, []);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (list ?? []).filter((c) => !t || c.email.toLowerCase().includes(t) || c.ip.includes(t) || (c.fio ?? "").toLowerCase().includes(t));
  }, [list, q]);
  const download = () => {
    const url = URL.createObjectURL(new Blob([consentsCsv(shown)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `soglasiya-pd-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <section>
      <h1 className="text-3xl font-bold md:text-4xl">Реестр согласий</h1>
      <p className="mt-2 text-muted-foreground">Все согласия на обработку персональных данных: кто, когда, с какого IP и под какой редакцией текста.</p>
      <div className="mt-6 grid gap-3 sm:flex sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Поиск по ФИО, email или IP" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск по ФИО, email или IP" />
        </div>
        <Button variant="outline" onClick={download} disabled={!shown.length}><Download /> Скачать в Excel</Button>
      </div>
      {error ? (
        <p className="panel mt-6 text-destructive">{error}</p>
      ) : list === null ? (
        <p className="mt-6 flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Загрузка…</p>
      ) : (
        <>
          <p className="mt-4 text-sm text-muted-foreground">Найдено: {shown.length} из {list.length}</p>
          <div className="mt-2 overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-secondary">
                <tr>
                  <th className="p-3 font-semibold">Дата и время (МСК)</th>
                  <th className="p-3 font-semibold">ФИО</th>
                  <th className="p-3 font-semibold">Email</th>
                  <th className="p-3 font-semibold">IP</th>
                  <th className="p-3 font-semibold">Редакции</th>
                  <th className="p-3 font-semibold">Устройство</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.id} className="border-t align-top">
                    <td className="whitespace-nowrap p-3">{fmt(c.created_at)}</td>
                    <td className="p-3 font-medium">{c.fio || "—"}</td>
                    <td className="break-all p-3 font-medium">{c.email}</td>
                    <td className="whitespace-nowrap p-3">{c.ip || "—"}</td>
                    <td className="whitespace-nowrap p-3">согласие {c.consent_version}<br />политика {c.policy_version}</td>
                    <td className="max-w-xs break-words p-3 text-muted-foreground">{c.user_agent || "—"}</td>
                  </tr>
                ))}
                {!shown.length && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Записей нет</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
