import { describe, expect, it } from "vitest";
import { emptyForm } from "./docgen";
import { prefillQuestionnaireEmail, questionnaireErrors, requiredQuestionnaireFields } from "./questionnaire";

const complete = { ...emptyForm, fio: "Петров Иван Сергеевич", phone: "+7 (900) 123-45-67", email: "client@example.ru", birthYear: "1985" };

describe("required questionnaire fields", () => {
  for (const field of requiredQuestionnaireFields) {
    it(`blocks proceeding without ${field}`, () => {
      expect(questionnaireErrors({ ...complete, [field]: "   " })).toEqual([field]);
    });
  }
  it("allows the other fields to remain empty", () => {
    expect(questionnaireErrors(complete)).toEqual([]);
  });
  it("rejects an unfinished phone number, invalid email and short year", () => {
    expect(questionnaireErrors({ ...complete, phone: "+7 (900)", email: "client", birthYear: "19" })).toEqual(["phone", "email", "birthYear"]);
  });
});

describe("login email prefilling", () => {
  it("prefills an untouched questionnaire from the signed-in email", () => {
    expect(prefillQuestionnaireEmail(emptyForm, "owner@example.ru", false).email).toBe("owner@example.ru");
  });
  it("preserves an email entered by the client", () => {
    expect(prefillQuestionnaireEmail(complete, "owner@example.ru", false).email).toBe("client@example.ru");
  });
  it("does not restore a deliberately deleted email", () => {
    expect(prefillQuestionnaireEmail(emptyForm, "owner@example.ru", true).email).toBe("");
  });
});