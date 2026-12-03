import preparation from "@/assets/brochure-covers/preparation.webp.asset.json";
import objectionsGuide from "@/assets/brochure-covers/objections_guide.webp.asset.json";
import objectionsTemplate from "@/assets/brochure-covers/objections_template.webp.asset.json";
import objectionsExamples from "@/assets/brochure-covers/objections_examples.webp.asset.json";
import speechExamples from "@/assets/brochure-covers/speech_examples.webp.asset.json";
import speechConfigurator from "@/assets/brochure-covers/speech_configurator.webp.asset.json";
import type { MaterialId } from "./document-delivery";

const bundledCovers = import.meta.glob<string>("../assets/brochure-covers/*/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});

function coverUrl(pointer: { url: string; asset_id: string; original_filename: string }) {
  if (import.meta.env.VITE_BUNDLE_BROCHURE_COVERS !== "true") return pointer.url;
  return bundledCovers[`../assets/brochure-covers/${pointer.asset_id}/${pointer.original_filename}`] ?? pointer.url;
}

/** First pages of the original supplementary files, shown beside their downloads. */
export const BROCHURE_COVERS: Record<MaterialId, string> = {
  preparation: coverUrl(preparation),
  objections_guide: coverUrl(objectionsGuide),
  objections_template: coverUrl(objectionsTemplate),
  objections_examples: coverUrl(objectionsExamples),
  speech_examples: coverUrl(speechExamples),
  speech_configurator: coverUrl(speechConfigurator),
};
