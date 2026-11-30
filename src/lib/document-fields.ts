import petrovich from "petrovich";
import type { FormData } from "./docgen";

const clean = (value: unknown) => typeof value === "string" ? value.trim() : "";
export const FIELD_HINTS: Record<string, string> = {
  trafficPoliceUnit: "наименование подразделения Госавтоинспекции", trafficPoliceAddress: "адрес подразделения",
  courtName: "наименование суда или судебного участка", courtAddress: "адрес суда",
  driverFullName: "ФИО заявителя полностью", actualAddress: "фактический адрес заявителя", birthYear: "год рождения",
  phone: "телефон заявителя", email: "электронная почта заявителя", accidentDate: "дата ДТП",
  accidentTime: "примерное время ДТП", accidentPlace: "место ДТП", driverPlate: "госномер автомобиля водителя",
  driverPassport: "паспорт плательщика", victimFullName: "ФИО потерпевшего полностью",
  driverShort: "фамилия и инициалы заявителя", driverGen: "ФИО водителя в родительном падеже",
  driverDat: "ФИО водителя в дательном падеже", driverShortGen: "фамилия и инициалы водителя",
  driverShortDat: "фамилия и инициалы водителя", victimGen: "ФИО потерпевшего в родительном падеже",
  victimShort: "фамилия и инициалы потерпевшего",
};

export function initials(name: string): string {
  const parts = clean(name).split(/\s+/);
  const last = parts[0];
  return last && parts.length >= 2 ? `${last} ${parts.slice(1).map((part) => `${part.charAt(0)}.`).join(" ")}` : "";
}

export function declinedName(name: string, grammaticalCase: "genitive" | "dative"): string {
  const [last, first, middle, extra] = clean(name).split(/\s+/);
  // Without a verified patronymic, grammatical gender is unknown; leave a handwriting line.
  if (!last || !first || !middle || extra || !/(ич|на)$/i.test(middle)) return "";
  const person = petrovich({ last, first, middle }, grammaticalCase);
  return [person.last, person.first, person.middle].map(clean).join(" ");
}

/** Explicit ownership mapping: actual address is never used as registration address. */
export function documentFields(form: Partial<FormData>): Record<string, string> {
  const fio = clean(form.fio);
  const victim = clean(form.victim);
  const victimName = victim.split(/\s+/).length >= 2 && !/^потерпевший$/i.test(victim) ? victim : "";
  const driverGen = declinedName(fio, "genitive"), driverDat = declinedName(fio, "dative");
  const date = clean(form.accidentDate);
  return {
    driverFullName: fio, driverShort: initials(fio), phone: clean(form.phone), email: clean(form.email),
    actualAddress: clean(form.address), birthYear: clean(form.birthYear), driverPlate: clean(form.carNumber),
    driverPassport: clean(form.passport), accidentDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.split("-").reverse().join(".") : date,
    accidentTime: clean(form.accidentTime), accidentPlace: clean(form.accidentPlace),
    trafficPoliceUnit: clean(form.gibddName), trafficPoliceAddress: clean(form.gibddAddress),
    courtName: clean(form.courtName), courtAddress: clean(form.courtAddress), victimFullName: victimName,
    driverGen, driverDat, driverShortGen: initials(driverGen), driverShortDat: initials(driverDat),
    victimGen: declinedName(victimName, "genitive"), victimShort: initials(victimName),
  };
}