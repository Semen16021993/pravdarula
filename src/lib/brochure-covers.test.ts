import { afterEach, expect, it, vi } from "vitest";
import { MATERIAL_IDS } from "./document-delivery";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("resolves every Yandex cover to a bundled image", async () => {
  vi.stubEnv("VITE_BUNDLE_BROCHURE_COVERS", "true");
  const { BROCHURE_COVERS } = await import("./brochure-covers");
  for (const id of MATERIAL_IDS) {
    expect(BROCHURE_COVERS[id], id).toBeTruthy();
    expect(BROCHURE_COVERS[id]).not.toContain("/__l5e/");
  }
});

it("uses the original project cover URLs in Lovable", async () => {
  vi.stubEnv("VITE_BUNDLE_BROCHURE_COVERS", "");
  const { BROCHURE_COVERS } = await import("./brochure-covers");
  for (const id of MATERIAL_IDS) expect(BROCHURE_COVERS[id]).toMatch(/^\/__l5e\/assets-v1\//);
});
