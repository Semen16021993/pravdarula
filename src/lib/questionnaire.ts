import { z } from "zod";
import type { FormData } from "./docgen";

export const requiredQuestionnaireFields = ["fio", "phone", "email", "birthYear"] as const;
export type RequiredQuestionnaireField = typeof requiredQuestionnaireFields[number];

const schema = z.object({
  fio: z.string().trim().min(1),
  phone: z.string().refine((value) => /^7\d{10}$/.test(value.replace(/\D/g, ""))),
  email: z.string().trim().email(),
  birthYear: z.string().regex(/^\d{4}$/),
});

export function questionnaireErrors(form: FormData): RequiredQuestionnaireField[] {
  const result = schema.safeParse(form);
  if (result.success) return [];
  return requiredQuestionnaireFields.filter((field) => result.error.issues.some((issue) => issue.path[0] === field));
}

/** Prefill once per user; a saved replacement or deliberately cleared email wins. */
export function prefillQuestionnaireEmail(form: FormData, email: string, initialized: boolean): FormData {
  if (initialized || form.email.trim()) return form;
  return { ...form, email };
}