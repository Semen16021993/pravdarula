import { describe, expect, it } from "vitest";
import { canDownload, deliveryFor, MATERIAL_IDS, TEMPLATE_IDS, purchasedDocumentCount } from "./document-delivery";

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

describe("количество купленных документов в кабинете", () => {
  it("без покупок — 0 документов", () => {
    expect(purchasedDocumentCount([])).toBe(0);
  });
  it("два отдельных документа — 2, а не одна покупка или четыре формата", () => {
    expect(purchasedDocumentCount([{ mode: "single", docs: ["receipt", "attach_court"] }])).toBe(2);
  });
  it("комплект возражений — 3 реальных материала, комплект речей — 2", () => {
    expect(purchasedDocumentCount([{ mode: "single", docs: ["objections_kit"] }])).toBe(3);
    expect(purchasedDocumentCount([{ mode: "single", docs: ["speech_kit"] }])).toBe(2);
  });
  it("комплекс — 11 шаблонов и 6 материалов, всего 17", () => {
    expect(purchasedDocumentCount([{ mode: "complex", docs: [] }])).toBe(17);
  });
  it("повторная покупка не увеличивает количество доступных документов", () => {
    expect(purchasedDocumentCount([
      { mode: "single", docs: ["receipt", "receipt"] },
      { mode: "single", docs: ["receipt", "attach_court"] },
    ])).toBe(2);
    expect(purchasedDocumentCount([
      { mode: "complex", docs: [] },
      { mode: "single", docs: ["receipt", "objections_kit"] },
    ])).toBe(17);
  });
});
