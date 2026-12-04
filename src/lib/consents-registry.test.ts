import { describe, expect, it } from "vitest";
import { consentsCsv, isAdminEmail } from "./cabinet";

describe("consent registry", () => {
  it("is visible only to the owner email", () => {
    expect(isAdminEmail("Semen.Vereskunov@gmail.com ")).toBe(true);
    expect(isAdminEmail("client@mail.ru")).toBe(false);
  });
  it("exports every record with escaped quotes", () => {
    const csv = consentsCsv([{ id: "1", user_id: "u", email: "a@b.ru", fio: "Иванов Иван Иванович", consent_version: "2026-12-04", policy_version: "2026-12-04", ip: "1.2.3.4", user_agent: 'Mozilla "X"', created_at: "2026-12-04T10:00:00Z" }]);
    expect(csv.split("\r\n")).toHaveLength(2);
    expect(csv).toContain('"Mozilla ""X"""');
    expect(csv).toContain("ФИО");
    expect(csv).toContain('"Иванов Иван Иванович"');
  });
  it("leaves the name cell empty when the record has no name", () => {
    const csv = consentsCsv([{ id: "2", user_id: "u", email: "c@d.ru", consent_version: "2026-12-04", policy_version: "2026-12-04", ip: "", user_agent: "", created_at: "2026-12-04T10:00:00Z" }]);
    const row = csv.split("\r\n")[1] ?? "";
    expect(row.startsWith('"2026-12-04T10:00:00Z";"";"c@d.ru"')).toBe(true);
  });
});
