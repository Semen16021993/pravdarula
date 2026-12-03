import { afterEach, expect, it } from "vitest";
import { emptyForm } from "@/lib/docgen";
import { loadPreviewCabinet, savePreviewCabinet } from "@/lib/preview-cabinet";

afterEach(() => localStorage.clear());

it("starts with all questionnaire fields empty", () => {
  localStorage.clear();
  const form = loadPreviewCabinet().form;
  expect(form).toEqual(emptyForm);
  expect(Object.values(form).every((value) => value === "")).toBe(true);
});

it("does not restore the old prefilled demo questionnaire", () => {
  localStorage.clear();
  localStorage.setItem("pravo-rulya-preview-cabinet-v1", JSON.stringify({ form: { fio: "Иванов Иван Иванович" }, purchases: [] }));
  expect(loadPreviewCabinet().form.fio).toBe("");
});

it("preserves manually entered values and empty fields in the new cabinet", () => {
  const form = { ...emptyForm, fio: "Сидоров Александр Сергеевич" };
  savePreviewCabinet({ form, purchases: [] });
  expect(loadPreviewCabinet().form).toEqual(form);
  expect(loadPreviewCabinet().form.phone).toBe("");
});