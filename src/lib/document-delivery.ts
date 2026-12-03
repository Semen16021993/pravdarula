import { DOCS, type Mode } from "./catalog";

export const MATERIALS = {
  preparation: { title: "Как подготовиться к ГИБДД и суду", extension: "pdf" },
  objections_guide: { title: "Как составить письменные возражения", extension: "pdf" },
  objections_template: { title: "Письменные возражения — шаблон для заполнения", extension: "docx" },
  objections_examples: { title: "Право Руля — Письменные возражения. Избранное.", extension: "pdf" },
  speech_examples: { title: "Право Руля — Сборник судебных речей", extension: "pdf" },
  speech_configurator: { title: "Конфигуратор судебных речей", extension: "pdf" },
} as const;

export type MaterialId = keyof typeof MATERIALS;
export const TEMPLATE_IDS = Object.values(DOCS).filter((doc) => doc.kind === "template").map((doc) => doc.id);
export const MATERIAL_IDS = Object.keys(MATERIALS) as MaterialId[];
export const KIT_MATERIALS: Record<string, MaterialId[]> = {
  objections_kit: ["objections_guide", "objections_template", "objections_examples"],
  speech_kit: ["speech_examples", "speech_configurator"],
};
export type DownloadPurchase = { mode: Mode; docs: string[] };

/** Cabinet entries are written by confirmed payments, never by browser form values. */
export function deliveryFor(purchase: DownloadPurchase): { templates: string[]; materials: MaterialId[] } {
  if (purchase.mode === "complex") return { templates: [...TEMPLATE_IDS], materials: [...MATERIAL_IDS] };
  return {
    templates: [...new Set(purchase.docs.filter((id) => TEMPLATE_IDS.includes(id)))],
    materials: [...new Set(purchase.docs.flatMap((id) => KIT_MATERIALS[id] ?? []))],
  };
}

export function canDownload(purchases: DownloadPurchase[], id: string): boolean {
  return purchases.some((purchase) => {
    const delivery = deliveryFor(purchase);
    return [...delivery.templates, ...delivery.materials].includes(id);
  });
}

/** Count distinct delivered documents, not orders, kits, or export formats. */
export function purchasedDocumentCount(purchases: DownloadPurchase[]): number {
  return new Set(purchases.flatMap((purchase) => {
    const delivery = deliveryFor(purchase);
    return [...delivery.templates, ...delivery.materials];
  })).size;
}

export type DocumentAsset = { pdf?: string; file?: string; template?: string };