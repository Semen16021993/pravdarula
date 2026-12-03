import { it, vi } from "vitest";
vi.mock("@/lib/document-assets", async (orig) => {
  const real = await orig<typeof import("@/lib/document-assets")>();
  const assets = (await import("@/lib/preview-documents/assets.json")).default as Record<string, object>;
  const { TEMPLATES } = await import("@/lib/document-templates");
  return { ...real, loadDocumentAsset: async (id: string) => ({ ...assets[id], ...(TEMPLATES[id] ? { template: TEMPLATES[id] } : {}) }) };
});
import { mkdirSync, writeFileSync } from "node:fs";
mkdirSync("/tmp/gen", { recursive: true });
import { buildZip, documentBlob, emptyForm } from "@/lib/docgen";
import { loadDocumentAsset } from "@/lib/document-assets";
import { MATERIAL_IDS, TEMPLATE_IDS } from "@/lib/document-delivery";
import { PREVIEW_FULL } from "./gen-fixture";

import { readFileSync } from "node:fs";
const realFetch = globalThis.fetch;
globalThis.fetch = (async (u: string | URL | Request, i?: RequestInit) => typeof u === "string" && u.startsWith("/") ? new Response(readFileSync("public" + u)) : realFetch(u, i)) as typeof fetch;
const bytes = (b: Blob) => new Promise<ArrayBuffer>((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result as ArrayBuffer); fr.readAsArrayBuffer(b); });
const forms = { empty: emptyForm, partial: { ...emptyForm, ...Object.fromEntries(Object.entries(PREVIEW_FULL).slice(0, 4)) }, full: PREVIEW_FULL } as const;
it("gen", async () => {
  for (const [name, f] of Object.entries(forms)) for (const id of TEMPLATE_IDS) for (const fmt of ["pdf", "docx"] as const) {
    const b = await documentBlob(id, fmt, f as typeof emptyForm, await loadDocumentAsset(id));
    writeFileSync(`/tmp/gen/${name}-${id}.${fmt}`, new Uint8Array(await bytes(b)));
  }
  for (const id of MATERIAL_IDS) { const b = await documentBlob(id, "pdf", emptyForm, await loadDocumentAsset(id)); writeFileSync(`/tmp/gen/mat-${id}`, new Uint8Array(await bytes(b))); }
  const z = await buildZip([...TEMPLATE_IDS, ...MATERIAL_IDS], PREVIEW_FULL as typeof emptyForm);
  writeFileSync("/tmp/gen/all.zip", new Uint8Array(await bytes(z)));
}, 120000);
