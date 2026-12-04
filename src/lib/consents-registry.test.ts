import { describe, expect, it } from "vitest";
import { consentsCsv, isAdminEmail } from "./cabinet";

describe("consent registry", () => {
  it("is visible only to the owner email", () => {
    expect(isAdminEmail("Semen.Vereskunov@gmail.com ")).toBe(true);
    expect(isAdminEmail("client@mail.ru")).toBe(false);
  });
  it("exports every record with escaped quotes", () => {
    const csv = consentsCsv([{ id: "1", user_id: "u", email: "a@b.ru", consent_version: "2026-12-04", policy_version: "2026-12-04", ip: "1.2.3.4", user_agent: 'Mozilla "X"', created_at: "2026-12-04T10:00:00Z" }]);
    expect(csv.split("\r\n")).toHaveLength(2);
    expect(csv).toContain('"Mozilla ""X"""');
  });
});
