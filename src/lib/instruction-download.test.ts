// @vitest-environment node
import { describe, expect, it } from "vitest";
import assets from "./preview-documents/assets.json";
import { decodeAsset } from "./document-assets";
import { documentBlob, emptyForm } from "./docgen";

describe("скачивание оригинальной инструкции", () => {
  it("выдаёт исходный PDF «Как подготовиться к ГИБДД и суду» без преобразования", async () => {
    const asset = assets.preparation;
    const blob = await documentBlob("preparation", "pdf", emptyForm, asset);
    expect(blob.type).toBe("application/pdf");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(Array.from(bytes)).toEqual(Array.from(decodeAsset(asset.file)));
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });
});