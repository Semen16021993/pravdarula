import { useEffect, useState } from "react";
import { ArrowLeft, Check, Download, FileText, FolderDown, FolderOpen, Loader2, Lock, LogOut, Map, ShieldCheck, ShoppingCart, X } from "lucide-react";
import { isAdminEmail, loadCabinet, recordConsent, saveForm, type Purchase } from "@/lib/cabinet";
import { ConsentRegistry } from "./ConsentRegistry";
import { CONSENT_VERSION, POLICY_VERSION, consentText, policyText } from "@/lib/legal";
import { LegalDialog } from "./LegalDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  COMPLEX_PRICE, DOCS, STAGES, cartTotal, complexDocs, docsForStage, isRecommended, roadmapFrom, rub,
  type Mode, type Stage,
} from "@/lib/catalog";
import { DocumentCard } from "./DocumentCard";
import { checkPayment, createPayment } from "@/lib/payments.functions";
import { FileCabinet } from "./FileCabinet";
import { buildZip, emptyForm, fileName, type FormData } from "@/lib/docgen";
import { deliveryFor, purchasedDocumentCount } from "@/lib/document-delivery";
import { MaterialDownloads } from "./MaterialDownloads";
import { FileDownloadButton } from "./FileDownloadButton";
import { ComplexDownloads } from "./ComplexDownloads";
import { BrandLogo } from "./BrandLogo";
import { prefillQuestionnaireEmail, questionnaireErrors } from "@/lib/questionnaire";

type Step = "mode" | "stage" | "form" | "offer" | "paid" | "cabinet" | "consents";
type OrderStatus = "draft" | "pending" | "paid" | "failed";

interface State {
  step: Step; mode: Mode | null; stage: Stage | null; hasMaterials: boolean | null;
  form: FormData; consent: boolean; cart: string[]; status: OrderStatus; purchased: string[]; emailInitialized: boolean;
}
const initial: State = { step: "mode", mode: null, stage: null, hasMaterials: null, form: emptyForm, consent: false, cart: [], status: "draft", purchased: [], emailInitialized: false };
const KEY = "pravo-rulya-order";

function formatPhone(raw: string) {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("8")) d = "7" + d.slice(1);
  if (!d.startsWith("7")) d = "7" + d;
  d = d.slice(0, 11);
  const p = [d.slice(1, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)];
  let out = "+7";
  if (p[0]) out += ` (${p[0]}`;
  if (p[0]!.length === 3) out += ")";
  if (p[1]) out += ` ${p[1]}`;
  if (p[2]) out += `-${p[2]}`;
  if (p[3]) out += `-${p[3]}`;
  return raw.trim() === "" ? "" : out;
}

const filled = (o: object) => Object.fromEntries(Object.entries(o).filter(([, v]) => String(v ?? "").trim()));

export function Constructor({ userId, email, preview: requestedPreview = false, onIntroduction }: { userId: string; email: string; preview?: boolean; onIntroduction?: () => void }) {
  const preview = import.meta.env.VITE_PREVIEW_DEMO === "true" && requestedPreview;
  const [s, setS] = useState<State>(initial);
  const [loaded, setLoaded] = useState(false);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const key = `${KEY}:${userId}`;
  useEffect(() => {
    let saved: State = initial;
    try {
      const raw = localStorage.getItem(key);
      if (raw) saved = { ...initial, ...JSON.parse(raw) };
    } catch { /* ignore */ }
    if (import.meta.env.VITE_PREVIEW_DEMO === "true" && preview) {
      void import("@/lib/preview-cabinet").then(({ loadPreviewCabinet }) => {
        const cab = loadPreviewCabinet();
        setPurchases(cab.purchases);
        setS({ ...saved, step: "cabinet", form: { ...emptyForm, ...cab.form } as FormData });
        setLoaded(true);
      });
      return;
    }
    loadCabinet(userId).then((cab) => {
      setPurchases(cab.purchases);
      // Real empty fields stay empty; server cabinet values take precedence.
      const form = prefillQuestionnaireEmail({ ...emptyForm, ...filled(saved.form), ...filled(cab.form) } as FormData, email, saved.emailInitialized);
      setS({ ...saved, form, emailInitialized: true });
      setLoaded(true);
    }).catch(() => { setS({ ...saved, form: prefillQuestionnaireEmail({ ...emptyForm, ...filled(saved.form) } as FormData, email, saved.emailInitialized), emailInitialized: true }); setLoaded(true); });
  }, [userId, email, preview]);
  useEffect(() => { if (loaded) localStorage.setItem(key, JSON.stringify(s)); }, [s, loaded]);
  useEffect(() => {
    if (!loaded) return;
    if (import.meta.env.VITE_PREVIEW_DEMO === "true" && preview) {
      void import("@/lib/preview-cabinet").then(({ savePreviewCabinet }) => savePreviewCabinet({ form: s.form, purchases }));
      return;
    }
    const t = setTimeout(() => { saveForm(userId, s.form); }, 800);
    return () => clearTimeout(t);
  }, [s.form, loaded, userId, preview, purchases]);
  const onPaid = async (p: Purchase) => {
    if (preview) { setPurchases((previous) => [...previous, p]); return; }
    setPurchases((await loadCabinet(userId)).purchases);
  };
  const [checking, setChecking] = useState<null | "wait" | "fail">(null);
  useEffect(() => {
    if (!loaded || preview) return;
    const q = new URLSearchParams(window.location.search);
    const orderId = q.get("order");
    if (!orderId) return;
    window.history.replaceState(null, "", window.location.pathname);
    setChecking("wait");
    let stop = false; let tries = 0;
    const tick = async () => {
      if (stop) return;
      tries++;
      try {
        const r = await checkPayment({ data: { orderId } });
        if (r.status === "paid" && r.mode && r.stage) {
          setPurchases((await loadCabinet(userId)).purchases);
          setS((x) => ({ ...x, mode: r.mode, stage: r.stage, purchased: r.docs, cart: [], status: "paid", step: "cabinet" }));
          setChecking(null); return;
        }
        if (r.status === "failed") { setChecking("fail"); setS((x) => ({ ...x, status: "failed" })); return; }
      } catch { /* retry */ }
      if (tries < 40) setTimeout(tick, 3000); else setChecking("fail");
    };
    tick();
    return () => { stop = true; };
  }, [loaded, preview]);
  const signOut = async () => {
    if (preview) { reset(); return; }
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }); window.location.reload();
  };
  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [s.step]);

  const set = (p: Partial<State>) => setS((x) => ({ ...x, ...p }));
  const reset = () => setS((x) => ({ ...initial, emailInitialized: x.emailInitialized, form: { ...emptyForm, ...filled(x.form) } as FormData }));

  const steps: Step[] = ["mode", "stage", "form", "offer", "paid"];
  const documentCount = purchasedDocumentCount(purchases);
  if (!loaded) return <div className="min-h-screen" />;
  const idx = steps.indexOf(s.step);
  const back = () => idx > 0 && s.step !== "paid" && set({ step: steps[idx - 1]! });
  // a progress step opens only when every earlier step is complete
  const done = [!!s.mode, !!s.stage && (s.stage !== 3 || s.hasMaterials !== null), s.consent && questionnaireErrors(s.form).length === 0, s.status === "paid"];
  const canOpen = (i: number) => s.step !== "paid" && i !== idx && i < 4 && done.slice(0, i).every(Boolean);

  return (
    <div className="app-shell min-h-svh">
      <header className="app-header mx-4 mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-3xl bg-card px-4 py-3 shadow-soft sm:mx-auto sm:flex sm:max-w-6xl sm:justify-between sm:px-6 sm:py-4">
        <Button variant="ghost" onClick={reset} className="h-auto min-w-0 flex-col items-start gap-2 whitespace-normal p-0 text-left leading-tight hover:bg-transparent sm:flex-row sm:items-center sm:gap-5">
          <BrandLogo />
          <span className="font-normal text-xs text-muted-foreground sm:border-l sm:border-border sm:py-1 sm:pl-5"><span className="hidden sm:block sm:mb-1 sm:text-sm">Конструктор документов</span><span className="whitespace-nowrap">ст. 12.27 ч. 2</span></span>
        </Button>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Button size="sm" className="h-11 w-11 p-0 sm:h-9 sm:w-auto sm:px-3" aria-label={`Мои документы${documentCount ? ` (${documentCount})` : ""}`} title="Мои документы" variant={s.step === "cabinet" ? "default" : "outline"} onClick={() => set({ step: "cabinet" })}><FolderOpen /><span className="hidden sm:inline">Мои документы{documentCount ? ` (${documentCount})` : ""}</span></Button>
          {isAdminEmail(email) && <Button size="sm" className="h-11 w-11 p-0 sm:h-9 sm:w-auto sm:px-3" aria-label="Реестр согласий" title="Реестр согласий" variant={s.step === "consents" ? "default" : "outline"} onClick={() => set({ step: "consents" })}><ShieldCheck /><span className="hidden sm:inline">Реестр согласий</span></Button>}
          <Button asChild size="sm" variant="ghost" className="hidden md:inline-flex"><a href="tel:+79105086284">Помощь</a></Button>
          <Button size="sm" className="h-11 w-11 p-0 sm:h-9 sm:w-auto sm:px-3" variant="ghost" onClick={signOut} title={email} aria-label="Выйти"><LogOut /><span className="hidden sm:inline">Выйти</span></Button>
        </div>
      </header>

      <main className="mx-auto min-w-0 max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        {preview && <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-border pb-4">
          <span className="w-full text-sm text-muted-foreground sm:mr-2 sm:w-auto">Preview · демонстрационный кабинет</span>
          <Button variant="outline" size="sm" onClick={reset}>Новый заказ</Button>
          <Button variant="outline" size="sm" onClick={() => set({ mode: s.mode ?? "complex", stage: s.stage ?? 1, step: "form", consent: true })}>Анкета</Button>
          <Button variant="outline" size="sm" onClick={() => set({ mode: "complex", stage: s.stage ?? 1, step: "offer" })}>План действий</Button>
          <Button variant="ghost" size="sm" onClick={onIntroduction}>Знакомство</Button>
        </div>}
        {s.step !== "cabinet" && s.step !== "consents" && (
          <div className="mb-6 flex items-center gap-4">
            {s.step !== "paid" && s.step !== "mode" && <Button variant="ghost" size="sm" onClick={back}><ArrowLeft /> Назад</Button>}
            <div className="flex min-w-0 flex-1 gap-2">
              {["Режим", "Стадия", "Анкета", s.mode === "complex" ? "Дорожная карта" : "Документы", "Готово"].map((l, i) => (
                <Button key={l} type="button" variant="ghost" disabled={!canOpen(i)} onClick={() => { const step = steps[i]; if (step) set({ step }); }} aria-label={l} aria-current={i === idx ? "step" : undefined}
                  className="group h-auto min-w-0 flex-1 flex-col items-stretch justify-center gap-0 rounded-sm p-0 text-left font-normal hover:bg-transparent disabled:opacity-100 disabled:cursor-default">
                  <span aria-hidden="true" className={`block h-1.5 w-full shrink-0 rounded-full transition-colors ${i <= idx ? "bg-primary" : "bg-border"}`} />
                  <span className={`mt-1 hidden text-xs sm:block ${i === idx ? "font-semibold text-heading" : canOpen(i) ? "text-primary group-hover:underline" : "text-muted-foreground"}`}>{l}</span>
                </Button>
              ))}
            </div>
          </div>
        )}

        {checking && (
          <div className="panel mb-6 flex flex-wrap items-center gap-3 [&>svg]:shrink-0">
            {checking === "wait" ? <><Loader2 className="animate-spin" /> Проверяем оплату… Обычно это занимает несколько секунд.</> :
              <><X className="text-destructive" /> Оплата не подтверждена, документы не открыты. Можно попробовать оплатить ещё раз. <Button size="sm" variant="ghost" onClick={() => setChecking(null)}>Закрыть</Button></>}
          </div>
        )}
        {s.step === "mode" && <ModeStep onPick={(mode) => set({ mode, step: "stage", ...(mode === "single" && !s.stage ? { stage: 1 as Stage, hasMaterials: null } : {}) })} />}
        {s.step === "stage" && <StageStep s={s} set={set} />}
        {s.step === "form" && <FormStep s={s} set={set} preview={preview} />}
        {s.step === "offer" && s.mode === "single" && <CatalogStep s={s} set={set} onPaid={onPaid} preview={preview} />}
        {s.step === "offer" && s.mode === "complex" && <ComplexStep s={s} set={set} onPaid={onPaid} preview={preview} />}
        {s.step === "paid" && <PaidStep s={s} onReset={reset} />}
        {s.step === "cabinet" && <CabinetDocs form={s.form} email={email} purchases={purchases} onMore={reset} />}
        {s.step === "consents" && (
          <div>
            <div className="mb-6 flex items-center gap-4">
              <Button variant="ghost" size="sm" onClick={() => set({ step: "cabinet" })}><ArrowLeft /> Мои документы</Button>
            </div>
            <ConsentRegistry />
          </div>
        )}
      </main>
    </div>
  );
}

type P = { s: State; set: (p: Partial<State>) => void; onPaid?: ((p: Purchase) => void | Promise<void>) | undefined; preview?: boolean | undefined };

function ModeStep({ onPick }: { onPick: (m: Mode) => void }) {
  return (
    <section>
      <h1 className="text-3xl font-bold leading-tight md:text-4xl lg:text-5xl">Документы для ГИБДД и суда</h1>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
        Для водителей, которым грозит ч. 2 ст. 12.27 КоАП РФ. Выберите стадию, заполните анкету один раз — получите готовые документы с вашими данными, соответствующие стадии дела и инстанции рассмотрения.
      </p>
      <div className="mt-6 grid gap-4 md:mt-10 md:grid-cols-2 md:gap-6">
        <div className="panel flex flex-col">
          <FileText className="size-9 text-primary" />
          <h2 className="mt-4 text-2xl font-bold">Отдельные документы</h2>
          <p className="mt-2 text-muted-foreground">Если вы юрист или хорошо разбираетесь в вопросах КоАП - выберите нужные документы своей стадии, отправьте в корзину и оплатите одним платежом.</p>
          <p className="mt-3 text-sm text-muted-foreground">План действий и письменная инструкция <b>не входят</b>.</p>
          <p className="mt-4 font-bold text-heading">от 790 ₽ за документ</p>
          <Button className="mt-6" size="lg" variant="outline" onClick={() => onPick("single")}>Выбрать документы</Button>
        </div>
        <div className="panel flex flex-col border-primary bg-secondary">
          <div className="flex items-start justify-between"><Map className="size-9 text-primary" /><span className="chip">Всё вместе</span></div>
          <h2 className="mt-4 text-2xl font-bold">Комплексное сопровождение</h2>
          <p className="mt-2 text-muted-foreground">Персональный план действий по шагам, весь комплект документов к каждому шагу и письменная инструкция: когда, куда и как подавать.</p>
          <p className="mt-3 text-sm text-muted-foreground">Оплачивается <b>одной суммой</b>.</p>
          <p className="mt-4 font-bold text-heading">от 7 990 ₽ за комплекс</p>
          <Button className="mt-6" size="lg" onClick={() => onPick("complex")}>Собрать комплекс</Button>
        </div>
      </div>
    </section>
  );
}

function StageStep({ s, set }: P) {
  return (
    <section className="max-w-3xl">
      <h1 className="text-3xl font-bold md:text-4xl">Где вы сейчас?</h1>
      <p className="mt-2 text-muted-foreground">От стадии зависит, какие документы вам пригодятся.</p>
      <div className="mt-6 space-y-3">
        {STAGES.map((st) => (
          <button key={st.id} className="choice" data-active={s.stage === st.id} onClick={() => set({ stage: st.id, hasMaterials: st.id === 3 ? s.hasMaterials : null })}>
            <span className="text-xs font-bold uppercase tracking-wide text-primary">Стадия {st.id}</span>
            <span className="mt-1 block text-lg font-bold text-heading">{st.text}</span>
          </button>
        ))}
      </div>
      {s.stage === 3 && (
        <div className="panel mt-6">
          <p className="font-bold text-heading">У вас есть материалы административного дела?</p>
          <div className="mt-3 flex gap-3">
            {[["Да", true], ["Нет", false]].map(([l, val]) => (
              <Button key={String(l)} variant={s.hasMaterials === val ? "default" : "outline"} onClick={() => set({ hasMaterials: val as boolean })}>{l as string}</Button>
            ))}
          </div>
        </div>
      )}
      <Button className="mt-6 w-full sm:mt-8 sm:w-auto" size="lg" disabled={!s.stage || (s.stage === 3 && s.hasMaterials === null)} onClick={() => set({ step: "form" })}>Дальше — анкета</Button>
    </section>
  );
}

function Field({ id, label, hint, value, onChange, type = "text", placeholder, required = false, invalid = false }: { id: string; label: string; hint: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; required?: boolean; invalid?: boolean }) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="font-bold text-heading">{label}{required && <span className="ml-1 text-destructive" aria-hidden="true">*</span>}</Label>
      <Input id={id} type={type} value={value} placeholder={placeholder} required={required} aria-invalid={invalid} aria-describedby={`${id}-hint`} onChange={(e) => onChange(e.target.value)} className={`mt-1.5 min-w-0 ${invalid ? "border-destructive/50 bg-destructive/10 focus-visible:ring-destructive/50" : "bg-background"}`} />
      <p id={`${id}-hint`} className="field-hint">{hint}</p>
    </div>
  );
}

function FormStep({ s, set, preview }: P) {
  const f = s.form;
  const [saving, setSaving] = useState(false);
  const [consentError, setConsentError] = useState("");
  const [attempted, setAttempted] = useState(false);
  const errors = questionnaireErrors(f);
  const next = async () => {
    setConsentError("");
    setAttempted(true);
    if (errors.length) {
      const first = errors[0];
      if (first) document.getElementById(first)?.focus();
      return;
    }
    if (!s.consent || saving) return;
    if (!preview) {
      setSaving(true);
      try { await recordConsent(CONSENT_VERSION, POLICY_VERSION, f.fio); }
      catch (e) { setConsentError(e instanceof Error ? e.message : "Не удалось сохранить согласие. Попробуйте ещё раз."); setSaving(false); return; }
      setSaving(false);
    }
    set({ step: "offer" });
  };
  const up = (k: keyof FormData) => (val: string) => set({ form: { ...f, [k]: val } });
  const needPassport = s.stage === 1;
  return (
    <section className="max-w-3xl">
      <h1 className="text-3xl font-bold md:text-4xl">Анкета - ваши документы будут сразу заполнены реальными данными.</h1>
      <p className="mt-2 text-muted-foreground">ФИО, телефон, электронная почта и год рождения обязательны. Остальные поля можно оставить пустыми — в документе останется место, чтобы вписать от руки.</p>

      <div className="panel mt-6">
        <h2 className="text-xl font-bold">О вас</h2>
        {attempted && errors.length > 0 && <p role="alert" className="mt-3 text-sm text-destructive">Заполните обязательные поля: ФИО, полный номер телефона, корректную электронную почту и год рождения из четырёх цифр.</p>}
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <Field id="fio" required invalid={attempted && errors.includes("fio")} label="ФИО" hint="Полностью, как в паспорте." value={f.fio} onChange={up("fio")} />
          <Field id="phone" required invalid={attempted && errors.includes("phone")} label="Телефон" hint="Российский номер." placeholder="+7 (___) ___-__-__" value={f.phone} onChange={(x) => up("phone")(formatPhone(x))} type="tel" />
          <Field id="email" required invalid={attempted && errors.includes("email")} label="Электронная почта" hint="Укажите ваш адрес электронной почты. Купленные документы доступны в разделе «Мои документы»." type="email" value={f.email} onChange={up("email")} />
          <Field id="birthYear" required invalid={attempted && errors.includes("birthYear")} label="Год рождения" hint="Четыре цифры, например 1985." value={f.birthYear} onChange={(x) => up("birthYear")(x.replace(/\D/g, "").slice(0, 4))} />
          <div className="sm:col-span-2"><Field id="address" label="Фактический адрес" hint="Где вы живёте сейчас, с индексом." value={f.address} onChange={up("address")} /></div>
          <Field id="carNumber" label="Госномер вашего автомобиля" hint="Например, А123ВС77." value={f.carNumber} onChange={(x) => up("carNumber")(x.toUpperCase())} />
          {needPassport && <Field id="passport" label="Паспорт (для расписки)" hint="Серия, номер, кем и когда выдан. Нужно только для расписки." value={f.passport} onChange={up("passport")} />}
        </div>
      </div>

      <div className="panel mt-6">
        <h2 className="text-xl font-bold">О ДТП</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <Field id="accidentDate" label="Дата ДТП" hint="Выберите дату." type="date" value={f.accidentDate} onChange={up("accidentDate")} />
          <Field id="accidentTime" label="Примерное время" hint="Можно примерно: «около 18:30»." value={f.accidentTime} onChange={up("accidentTime")} />
          <div className="sm:col-span-2"><Field id="accidentPlace" label="Место ДТП" hint="Адрес или описание: «г. Москва, ул. Ленина, 5, парковка ТЦ»" value={f.accidentPlace} onChange={up("accidentPlace")} /></div>
          <div className="sm:col-span-2"><Field id="victim" label="Потерпевший" hint="ФИО или только фамилия — этого достаточно. Если не знаете фамилию в поле ввода напишите: потерпевший" value={f.victim} onChange={up("victim")} /></div>
        </div>
      </div>

      <div className="panel mt-6">
        <h2 className="text-xl font-bold">Куда подавать</h2>
        <p className="mt-1 text-sm text-muted-foreground">Найдите подразделение ГИБДД и суд в интернете. Мы не подставляем адреса сами.</p>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <Field id="gibddName" label="Подразделение ГИБДД" hint="Например: ОБ ДПС ГИБДД УМВД по г. Иваново." value={f.gibddName} onChange={up("gibddName")} />
          <Field id="gibddAddress" label="Адрес ГИБДД" hint="Индекс, город, улица, дом. Если не знаете — оставьте пустым." value={f.gibddAddress} onChange={up("gibddAddress")} />
          <Field id="courtName" label="Суд" hint="Название суда. Если не знаете — оставьте пустым." value={f.courtName} onChange={up("courtName")} />
          <Field id="courtAddress" label="Адрес суда" hint="Индекс, город, улица, дом. Если не знаете — оставьте пустым." value={f.courtAddress} onChange={up("courtAddress")} />
        </div>
      </div>

      <div className="consent-line mt-6 flex items-start gap-3 text-sm leading-normal">
        <Checkbox aria-label="Даю согласие на обработку персональных данных и принимаю политику обработки" checked={s.consent} onCheckedChange={(c) => set({ consent: c === true })} className="mt-0.5 shrink-0" />
        <span>Даю <LegalDialog title="Согласие на обработку персональных данных" sections={consentText} version={CONSENT_VERSION}>согласие на обработку персональных данных</LegalDialog> и принимаю <LegalDialog title="Политика обработки персональных данных" sections={policyText} version={POLICY_VERSION}>политику обработки</LegalDialog>.</span>
      </div>
      {consentError && <p role="alert" className="mt-3 text-sm text-destructive">{consentError}</p>}
      <Button className="mt-5 w-full sm:mt-6 sm:w-auto" size="lg" disabled={!s.consent || saving} onClick={() => void next()}>
        {saving && <Loader2 className="animate-spin" />}Далее
      </Button>
    </section>
  );
}

function PayBox({ total, items, s, set, preview, onPaid }: P & { total: number; items: string[] }) {
  const [err, setErr] = useState("");
  const pay = async () => {
    if (!s.mode || !s.stage || !items.length) return;
    if (import.meta.env.VITE_PREVIEW_DEMO === "true" && preview) {
      const { previewPurchase } = await import("@/lib/preview-cabinet");
      await onPaid?.(previewPurchase(s.mode, s.stage, items));
      set({ purchased: [...items], cart: [], status: "paid", step: "paid" });
      return;
    }
    setErr(""); set({ status: "pending" });
    try {
      const { paymentUrl } = await createPayment({ data: { mode: s.mode, stage: s.stage, docs: items } });
      window.location.href = paymentUrl;
    } catch (e) {
      set({ status: "failed" });
      setErr(e instanceof Error ? e.message : "Не удалось перейти к оплате");
    }
  };
  return (
    <div className="panel payment-summary lg:sticky lg:top-6">
      <div className="payment-total">
        <p className="text-sm text-muted-foreground">К оплате</p>
        <p className="font-serif text-4xl font-bold text-heading">{rub(total)}</p>
      </div>
      {s.status === "failed" && <p className="mt-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{err || "Оплата не подтверждена — доступ не открыт. Попробуйте ещё раз."}</p>}
      <Button className="mt-3 w-full sm:mt-5" size="lg" disabled={!items.length || s.status === "pending"} onClick={pay}>
        {s.status === "pending" ? <><Loader2 className="animate-spin" /> Переходим к оплате…</> : preview ? "Открыть демо-документы" : "Оплатить"}
      </Button>
      <p className="mt-3 text-xs text-muted-foreground">Оплата через Яндекс Пэй: картой, СБП или частями со Сплитом.</p>
    </div>
  );
}

function CatalogStep({ s, set, onPaid, preview }: P) {
  const stage = s.stage!;
  const toggle = (id: string) => set({ cart: s.cart.includes(id) ? s.cart.filter((x) => x !== id) : [...s.cart, id], status: "draft" });
  return (
    <section>
      <h1 className="text-3xl font-bold md:text-4xl">Документы для стадии {stage}</h1>
      <p className="mt-2 text-muted-foreground">Выберите один или несколько — оплата одним платежом.</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {docsForStage(stage).map((d) => {
            const inCart = s.cart.includes(d.id);
            const rec = isRecommended(stage, d.id, s.hasMaterials);
            return (
              <DocumentCard key={d.id} id={d.id} recommended={rec}>
                <span className="text-xl font-bold text-heading">{rub(d.price)}</span>
                <Button variant={inCart ? "secondary" : "default"} onClick={() => toggle(d.id)}>
                  {inCart ? <><Check /> В корзине</> : <><ShoppingCart /> В корзину</>}
                </Button>
              </DocumentCard>
            );
          })}
        </div>
        <div>
          <div className="panel mb-4">
            <h3 className="text-lg font-bold">Корзина</h3>
            {s.cart.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Пока пусто.</p> : (
              <ul className="mt-3 text-sm">
                {s.cart.map((id, i) => (
                  <li key={id} className={`flex items-start justify-between gap-3 py-2.5 ${i > 0 ? "border-t border-border" : ""}`}>
                    <span className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/12 text-[11px] font-bold text-primary">{i + 1}</span>
                      <span>{DOCS[id]!.title}</span>
                    </span>
                    <button aria-label="Убрать" onClick={() => toggle(id)}><X className="size-4 text-muted-foreground" /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <PayBox s={s} set={set} onPaid={onPaid} preview={preview} total={cartTotal(s.cart)} items={s.cart} />
        </div>
      </div>
    </section>
  );
}

const ROADMAP_TITLES: Record<Stage, string> = { 1: "До вызова в ГИБДД", 2: "Перед визитом в ГИБДД", 3: "Подготовка к суду" };

function RoadmapView({ stage, locked, onDoc }: { stage: Stage; locked: boolean; onDoc?: (id: string) => void }) {
  const groups = roadmapFrom(stage);
  let n = 0;
  return (
    <div className="space-y-10">
      {groups.map((g) => (
        <div key={g.stage}>
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-muted-foreground">
            {ROADMAP_TITLES[g.stage]}
          </h2>
          <ol className="relative space-y-6 border-l-2 border-primary/30 pl-5 sm:pl-8">
            {g.steps.map((st, i) => {
              n += 1;
              return (
                <li key={i} className="relative min-w-0">
                  <span className="absolute -left-[2.2rem] flex size-7 sm:-left-[3.05rem] sm:size-9 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">{n}</span>
                  <div className="panel">
                    <span className="text-xs font-bold uppercase tracking-wide text-primary">{st.when}</span>
                    <h3 className="mt-1 text-xl font-bold">{st.title}</h3>
                    <p className="mt-1 text-muted-foreground">{st.why}</p>
                    {st.docs.length > 0 && (
                      <div className="mt-4 grid gap-3">
                        {st.docs.map((d) => (
                          <DocumentCard key={d} id={d} compact>
                            {locked ? <Lock className="size-4 text-muted-foreground" aria-label="Откроется после оплаты" /> : <Button size="sm" onClick={() => onDoc?.(d)}><Download /> DOCX</Button>}
                          </DocumentCard>
                        ))}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}

function ComplexStep({ s, set, onPaid, preview }: P) {
  const stage = s.stage!;
  const items = complexDocs(stage);
  const sum = cartTotal(items);
  return (
    <section>
      <h1 className="text-3xl font-bold md:text-4xl">Порядок действий{"\u00a0"}</h1>
      <p className="mt-2 text-muted-foreground">Документы и ДЕТАЛЬНАЯ ИНСТРУКЦИЯ откроются после оплаты комплекса.</p>
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <RoadmapView stage={stage} locked />
        <div>
          <div className="panel mb-4">
            <h3 className="text-lg font-bold">В комплекс входит</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex gap-2"><Check className="size-4 shrink-0 text-primary" /> Персональная дорожная карта</li>
              <li className="flex gap-2"><Check className="size-4 shrink-0 text-primary" /> {items.length} документов с вашими данными</li>
              <li className="flex gap-2"><Check className="size-4 shrink-0 text-primary" /> Письменная инструкция: когда, куда и как подать</li>
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">По отдельности документы стоили бы {rub(sum)}.</p>
          </div>
          <PayBox s={s} set={set} onPaid={onPaid} preview={preview} total={COMPLEX_PRICE[stage]} items={items} />
        </div>
      </div>
    </section>
  );
}

function ZipAllButton({ ids, form, instruction, name }: { ids: string[]; form: FormData; instruction?: Stage; name: string }) {
  return <FileDownloadButton size="lg" className="w-full sm:w-auto" variant="outline" icon={FolderDown}
    label="Скачать всё одним архивом" name={fileName(name, ".zip")}
    generate={() => buildZip(ids, form, { instruction, archiveName: name })} />;
}

function PaidStep({ s, onReset }: { s: State; onReset: () => void }) {
  const delivery = deliveryFor({ mode: s.mode ?? "single", docs: s.purchased });
  return (
    <section>
      <span className="chip">Оплачено · документы доступны</span>
      <h1 className="mt-3 text-3xl font-bold md:text-4xl">Ваши документы готовы</h1>
      <p className="mt-2 text-muted-foreground">Незаполненные поля и подпись впишите от руки перед подачей.</p>

      {s.mode === "complex" ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0"><FileCabinet sections={[{ docs: delivery.templates }]} form={s.form} /></div>
          <ComplexDownloads materials={delivery.materials} form={s.form} archive={<ZipAllButton ids={delivery.templates} form={s.form} instruction={s.stage ?? 1} name="Комплекс Право Руля" />} />
        </div>
      ) : (
        <div className="mt-6">
          <FileCabinet sections={[{ docs: delivery.templates }]} form={s.form} />
          <MaterialDownloads ids={delivery.materials} form={s.form} />
          <div className="mt-6"><ZipAllButton ids={s.purchased} form={s.form} name="Документы Право Руля" /></div>
        </div>
      )}

      <div className="panel mt-10 border-primary bg-secondary">
        <h2 className="text-2xl font-bold">Не получилось разобраться или нужен документ под вашу ситуацию?</h2>
        <p className="mt-2 text-muted-foreground">Свяжитесь с «Право Руля» — мы поможем разобраться и подготовить необходимые документы. Индивидуальная помощь оплачивается отдельно.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild size="lg"><a href="https://12-27.ru/contacts" target="_blank" rel="noreferrer">Связаться с юристом</a></Button>
          <Button size="lg" variant="outline" onClick={onReset}>Начать заново</Button>
        </div>
      </div>
    </section>
  );
}

function CabinetDocs({ form, email, purchases, onMore }: { form: FormData; email: string; purchases: Purchase[]; onMore: () => void }) {
  const list = [...purchases].reverse();
  return (
    <section>
      <span className="chip max-w-full whitespace-normal break-all">Личный кабинет · {email}</span>
      <h1 className="mt-3 text-3xl font-bold md:text-4xl">Мои документы</h1>
      <p className="mt-2 text-muted-foreground">Все купленные документы. Скачивайте заново сколько угодно раз — в них подставляются актуальные данные вашей анкеты.</p>
      {list.length === 0 ? (
        <div className="panel mt-8">
          <p className="text-muted-foreground">Пока здесь пусто — вы ещё ничего не покупали.</p>
          <Button className="mt-4" size="lg" onClick={onMore}>Выбрать документы</Button>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          {list.map((p) => {
            const delivery = deliveryFor(p);
            return (
            <div key={p.at}>
              <h2 className="text-xl font-bold">
                {p.mode === "complex" ? "Комплекс" : "Документы"} · стадия {p.stage}
                <span className="ml-2 text-sm font-normal text-muted-foreground">от {new Date(p.at).toLocaleDateString("ru-RU")}</span>
              </h2>
              <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="min-w-0"><FileCabinet sections={[{ docs: delivery.templates }]} form={form} />{p.mode !== "complex" && <MaterialDownloads ids={delivery.materials} form={form} />}</div>
                {p.mode === "complex" && (
                  <ComplexDownloads materials={delivery.materials} form={form} archive={<ZipAllButton ids={complexDocs(p.stage)} form={form} instruction={p.stage} name="Комплекс Право Руля" />} />
                )}
                {p.mode !== "complex" && (
                  <div className="mt-4 lg:col-span-2"><ZipAllButton ids={p.docs} form={form} name="Документы Право Руля" /></div>
                )}
              </div>
            </div>
          ); })}
          <div className="panel border-primary bg-secondary">
            <h2 className="text-2xl font-bold">Нужны ещё документы?</h2>
            <p className="mt-2 text-muted-foreground">Дело перешло на новую стадию или понадобился другой документ — докупите его, анкету заполнять заново не нужно.</p>
            <Button className="mt-4" size="lg" onClick={onMore}>Докупить документы</Button>
          </div>
        </div>
      )}
    </section>
  );
}
