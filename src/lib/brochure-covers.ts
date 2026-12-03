import preparation from "@/assets/brochure-covers/preparation.webp.asset.json";
import objectionsGuide from "@/assets/brochure-covers/objections_guide.webp.asset.json";
import objectionsTemplate from "@/assets/brochure-covers/objections_template.webp.asset.json";
import objectionsExamples from "@/assets/brochure-covers/objections_examples.webp.asset.json";
import speechExamples from "@/assets/brochure-covers/speech_examples.webp.asset.json";
import speechConfigurator from "@/assets/brochure-covers/speech_configurator.webp.asset.json";
import type { MaterialId } from "./document-delivery";

/** First pages of the original supplementary files, shown beside their downloads. */
export const BROCHURE_COVERS: Record<MaterialId, string> = {
  preparation: preparation.url,
  objections_guide: objectionsGuide.url,
  objections_template: objectionsTemplate.url,
  objections_examples: objectionsExamples.url,
  speech_examples: speechExamples.url,
  speech_configurator: speechConfigurator.url,
};
