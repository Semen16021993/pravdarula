import { describe, expect, it } from "vitest";
import { canDownload, deliveryFor, MATERIAL_IDS, TEMPLATE_IDS } from "./document-delivery";

describe("выдача оплаченных документов", () => {
  it("«Под ключ» даёт все шаблоны и все 6 материалов", () => {
    const d = deliveryFor({ mode: "complex", docs: [] });
    expect(d.templates).toEqual(TEMPLATE_IDS);
    expect(d.materials).toHaveLength(6);
    expect(d.materials).toEqual(MATERIAL_IDS);
  });
  it("отдельная покупка даёт только купленный шаблон", () => {
    const first = TEMPLATE_IDS[0]!;
    const second = TEMPLATE_IDS[1]!;
    const d = deliveryFor({ mode: "single" as never, docs: [first] });
    expect(d.templates).toEqual([first]);
    expect(canDownload([{ mode: "single" as never, docs: [first] }], second)).toBe(false);
  });
  it("без покупки скачать нельзя", () => {
    expect(canDownload([], TEMPLATE_IDS[0]!)).toBe(false);
  });
});
