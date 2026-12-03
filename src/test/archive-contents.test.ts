import { expect, it, vi } from "vitest";

vi.mock("@/lib/document-assets", async (orig) => {
  const real = await orig<typeof import("@/lib/document-assets")>();
  const assets = (await import("@/lib/preview-documents/assets.json")).default as Record<string, object>;
  const { TEMPLATES } = await import("@/lib/document-templates");
  return { ...real, loadDocumentAsset: async (id: string) => ({ ...assets[id], ...(TEMPLATES[id] ? { template: TEMPLATES[id] } : {}) }) };
});

import { readFileSync } from "node:fs";
import { buildZip, emptyForm, fileName, type FormData } from "@/lib/docgen";
import { DOCS, complexDocs } from "@/lib/catalog";
import { MATERIALS, MATERIAL_IDS, TEMPLATE_IDS } from "@/lib/document-delivery";
import { PREVIEW_FULL } from "./gen-fixture";

const realFetch = globalThis.fetch;
globalThis.fetch = (async (u: string | URL | Request, i?: RequestInit) =>
  typeof u === "string" && u.startsWith("/") ? new Response(readFileSync("public" + u)) : realFetch(u, i)) as typeof fetch;

const bytes = (b: Blob) => new Promise<ArrayBuffer>((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result as ArrayBuffer); fr.readAsArrayBuffer(b); });

async function entries(blob: Blob): Promise<string[]> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await bytes(blob));
  return Object.keys(zip.files);
}

it("архив комплекса содержит все документы и все брошюры", async () => {
  const list = await entries(await buildZip(complexDocs(1), PREVIEW_FULL as FormData, { instruction: 1, archiveName: "Комплекс Право Руля" }));
  for (const id of TEMPLATE_IDS) {
    const title = DOCS[id]!.title;
    expect(list).toContain(fileName(title, ".docx"));
    expect(list).toContain(fileName(title, ".pdf"));
  }
  for (const id of MATERIAL_IDS) expect(list).toContain(fileName(MATERIALS[id].title, `.${MATERIALS[id].extension}`));
  expect(list).toContain("Инструкция Право Руля.docx");
}, 180000);

it("архив отдельных документов содержит купленное и брошюры к купленным комплектам", async () => {
  const list = await entries(await buildZip(["receipt", "objections_kit"], emptyForm, { archiveName: "Документы Право Руля" }));
  expect(list).toContain(fileName(DOCS["receipt"]!.title, ".pdf"));
  expect(list).toContain(fileName(MATERIALS.objections_guide.title, ".pdf"));
  expect(list).not.toContain(fileName(MATERIALS.speech_examples.title, ".pdf"));
  expect(list).not.toContain(fileName(DOCS["attach_court"]!.title, ".pdf"));
}, 180000);
