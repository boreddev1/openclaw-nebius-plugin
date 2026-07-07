import { describe, expect, it } from "vitest";
import * as pluginModule from "./index.js";

async function loadGeneratedCatalog() {
  return import("./generated/nebius-models.generated.js");
}

const { NEBIUS_MODELS, PROVIDER_ID, BASE_URL } = pluginModule;

describe("nebius provider plugin", () => {
  describe("generated catalog", () => {
    it("loads generated rich model metadata", async () => {
      const generated = await loadGeneratedCatalog();

      expect(generated.NEBIUS_RICH_MODELS.length).toBeGreaterThan(0);
      expect(generated.NEBIUS_REGIONS.length).toBeGreaterThan(0);
    });

    it("re-exports generated rich metadata from the plugin module", () => {
      expect("NEBIUS_RICH_MODELS" in pluginModule).toBe(true);
      expect("NEBIUS_REGIONS" in pluginModule).toBe(true);
    });

    it("normalizes, deduplicates, and sorts region metadata", async () => {
      const { NEBIUS_RICH_MODELS, NEBIUS_REGIONS } = await loadGeneratedCatalog();
      const expectedRegions = Array.from(
        new Map(
          NEBIUS_RICH_MODELS.flatMap((model) =>
            model.regions.map((region) => [
              `${region.name}:${region.countryCode}`,
              region,
            ]),
          ),
        ).values(),
      ).sort((left, right) =>
        left.name.localeCompare(right.name) ||
        left.countryCode.localeCompare(right.countryCode),
      );

      expect(NEBIUS_REGIONS).toEqual(expectedRegions);
      expect(NEBIUS_REGIONS).toEqual(
        [...NEBIUS_REGIONS].sort((left, right) =>
          left.name.localeCompare(right.name) ||
          left.countryCode.localeCompare(right.countryCode),
        ),
      );

      for (const region of NEBIUS_REGIONS) {
        expect(region.name).toBeTruthy();
        expect(region.countryCode).toMatch(/^[A-Z]{2}$/);
      }
    });
  });

  describe("runtime catalog", () => {
    it("exports a non-empty runtime model list", () => {
      expect(NEBIUS_MODELS.length).toBeGreaterThan(0);
    });

    it("has no duplicate model IDs", () => {
      const ids = NEBIUS_MODELS.map((model) => model.id);
      const unique = new Set(ids);

      expect(unique.size).toBe(ids.length);
    });

    it("every model has required fields", () => {
      for (const model of NEBIUS_MODELS) {
        expect(model.id).toBeTruthy();
        expect(model.name).toBeTruthy();
        expect(model.contextWindow).toBeGreaterThan(0);
        expect(model.maxTokens).toBeGreaterThan(0);
        expect(model.input).toBeInstanceOf(Array);
        expect(model.input.length).toBeGreaterThan(0);
        expect(model.cost).toBeDefined();
        expect(typeof model.cost.input).toBe("number");
        expect(typeof model.cost.output).toBe("number");
        expect(typeof model.cost.cacheRead).toBe("number");
        expect(typeof model.cost.cacheWrite).toBe("number");
        expect(typeof model.reasoning).toBe("boolean");
      }
    });

    it("model IDs do NOT include the provider prefix", () => {
      for (const model of NEBIUS_MODELS) {
        expect(model.id).not.toMatch(
          /^nebius\//,
          `Model "${model.id}" should not include the "nebius/" prefix — ` +
            `OpenClaw adds it automatically. Users reference as nebius/${model.id}`,
        );
      }
    });

    it("all input types are SDK-compatible (text or image only)", () => {
      for (const model of NEBIUS_MODELS) {
        for (const inputType of model.input) {
          expect(["text", "image"]).toContain(inputType);
        }
      }
    });

    it("model IDs follow org/name format", () => {
      for (const model of NEBIUS_MODELS) {
        expect(model.id).toMatch(
          /^[A-Za-z0-9_-]+\/.+$/,
          `Model "${model.id}" should follow org/model-name format`,
        );
      }
    });

    it("maxTokens does not exceed contextWindow for any model", () => {
      for (const model of NEBIUS_MODELS) {
        expect(model.maxTokens).toBeLessThanOrEqual(
          model.contextWindow,
          `Model "${model.id}": maxTokens (${model.maxTokens}) exceeds contextWindow (${model.contextWindow})`,
        );
      }
    });
  });

  describe("model types", () => {
    it("derives every runtime model from the generated rich catalog", async () => {
      const { NEBIUS_RICH_MODELS } = await loadGeneratedCatalog();
      const richIds = new Set(NEBIUS_RICH_MODELS.map((model) => model.id));

      for (const model of NEBIUS_MODELS) {
        expect(richIds.has(model.id)).toBe(true);
      }
    });

    it("keeps embedding models in metadata but out of the runtime catalog", async () => {
      const { NEBIUS_RICH_MODELS } = await loadGeneratedCatalog();
      const embeddingIds = new Set(
        NEBIUS_RICH_MODELS
          .filter((model) => model.modality === "text->embedding")
          .map((model) => model.id),
      );

      expect(embeddingIds.size).toBeGreaterThan(0);
      expect(NEBIUS_MODELS.some((model) => embeddingIds.has(model.id))).toBe(false);
    });

    it("maps multimodal rich models to text and image runtime inputs", async () => {
      const { NEBIUS_RICH_MODELS } = await loadGeneratedCatalog();
      const multimodalIds = new Set(
        NEBIUS_RICH_MODELS
          .filter((model) => model.modality === "text+image->text")
          .map((model) => model.id),
      );

      expect(multimodalIds.size).toBeGreaterThan(0);

      const runtimeMatches = NEBIUS_MODELS.filter((model) =>
        multimodalIds.has(model.id),
      );

      expect(runtimeMatches.length).toBe(multimodalIds.size);

      for (const model of runtimeMatches) {
        expect(model.input).toEqual(["text", "image"]);
      }
    });

    it("does not register image-only runtime models", () => {
      const imageOnly = NEBIUS_MODELS.filter(
        (model) => model.input.length === 1 && model.input[0] === "image",
      );

      expect(imageOnly).toEqual([]);
    });

    it("derives the reasoning flag from the live model metadata", async () => {
      const { NEBIUS_RICH_MODELS } = await loadGeneratedCatalog();
      const reasoningIds = new Set(
        NEBIUS_RICH_MODELS
          .filter((model) => model.supportedFeatures.includes("reasoning"))
          .map((model) => model.id),
      );

      expect(reasoningIds.size).toBeGreaterThan(0);

      for (const model of NEBIUS_MODELS) {
        expect(model.reasoning).toBe(reasoningIds.has(model.id));
      }
    });
  });

  describe("constants", () => {
    it("PROVIDER_ID is 'nebius'", () => {
      expect(PROVIDER_ID).toBe("nebius");
    });

    it("BASE_URL uses the default token factory endpoint", () => {
      expect(BASE_URL).toBe("https://api.tokenfactory.nebius.com/v1");
    });
  });

  describe("qualified model names", () => {
    it("all models resolve correctly with nebius/ prefix", () => {
      for (const model of NEBIUS_MODELS) {
        const qualified = `${PROVIDER_ID}/${model.id}`;
        expect(qualified).toMatch(/^nebius\/.+\/.+$/);
        expect(qualified).not.toMatch(/^nebius\/nebius\//);
      }
    });
  });
});
