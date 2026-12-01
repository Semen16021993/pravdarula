import type { DocumentAsset } from "./document-delivery";
import { isProjectPreview } from "./preview-mode";

export async function loadDocumentAsset(id: string): Promise<DocumentAsset> {
  if (import.meta.env.VITE_PREVIEW_DEMO === "true" && isProjectPreview(window.location.hostname)) {
    const [{ default: assets }, { TEMPLATES }] = await Promise.all([
      import("./preview-documents/assets.json"), import("./document-templates"),
    ]);
    const asset = (assets as Record<string, DocumentAsset>)[id];
    if (!asset) throw new Error("Документ не найден.");
    return { ...asset, ...(TEMPLATES[id] ? { template: TEMPLATES[id] } : {}) };
  }
  const response = await fetch(`/api/cabinet?document=${encodeURIComponent(id)}`, { credentials: "same-origin", cache: "no-store" });
  const asset = await response.json() as DocumentAsset & { error?: string };
  if (!response.ok || (!asset.pdf && !asset.file)) throw new Error(asset.error ?? "Не удалось получить документ. Попробуйте позже.");
  return asset;
}

export function decodeAsset(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}