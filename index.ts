import { defineSingleProviderPluginEntry } from "openclaw/plugin-sdk/provider-entry";
import {
  NEBIUS_MODEL_SOURCE_GENERATED_AT,
  NEBIUS_MODEL_SOURCE_URL,
  NEBIUS_REGIONS,
  NEBIUS_RICH_MODELS,
  type NebiusPricing,
  type NebiusRegion,
  type NebiusRichModel,
} from "./generated/nebius-models.generated.js";

export {
  NEBIUS_MODEL_SOURCE_GENERATED_AT,
  NEBIUS_MODEL_SOURCE_URL,
  NEBIUS_REGIONS,
  NEBIUS_RICH_MODELS,
  type NebiusPricing,
  type NebiusRegion,
  type NebiusRichModel,
};

type NebiusModelInput = "text" | "image";

export interface NebiusModel {
  id: string;
  name: string;
  contextWindow: number;
  maxTokens: number;
  input: NebiusModelInput[];
  cost: { input: number; output: number; cacheRead: number; cacheWrite: number };
  reasoning: boolean;
}

function isDefined<T>(value: T | null): value is T {
  return value !== null;
}

function modalityToInput(modality: string): NebiusModelInput[] | null {
  switch (modality) {
    case "text->text":
      return ["text"];
    case "text+image->text":
      return ["text", "image"];
    default:
      return null;
  }
}

function toNebiusRuntimeModel(model: NebiusRichModel): NebiusModel | null {
  const input = modalityToInput(model.modality);

  if (!input) {
    return null;
  }

  return {
    id: model.id,
    name: model.name,
    contextWindow: model.contextWindow,
    // Nebius exposes context length but not a separate max completion field.
    maxTokens: model.contextWindow,
    input,
    cost: {
      input: model.pricing.promptPerMillion,
      output: model.pricing.completionPerMillion,
      cacheRead: 0,
      cacheWrite: 0,
    },
    reasoning: model.supportedFeatures.includes("reasoning"),
  };
}

// Embedding models remain available in NEBIUS_RICH_MODELS for metadata, but the
// OpenClaw provider catalog only registers text and multimodal completion models.
export const NEBIUS_MODELS: NebiusModel[] = NEBIUS_RICH_MODELS
  .map(toNebiusRuntimeModel)
  .filter(isDefined);

export const PROVIDER_ID = "nebius";
export const BASE_URL = "https://api.tokenfactory.nebius.com/v1";

function buildNebiusProvider() {
  return {
    baseUrl: BASE_URL,
    api: "openai-completions" as const,
    models: NEBIUS_MODELS,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const plugin: any = defineSingleProviderPluginEntry({
  id: PROVIDER_ID,
  name: "Nebius Token Factory",
  description:
    "Nebius Token Factory model provider — live Nebius models via a single OpenAI-compatible endpoint",
  provider: {
    label: "Nebius Token Factory",
    docsPath: "/providers/nebius",
    auth: [{
      methodId: "api-key",
      label: "Nebius Token Factory API key",
      optionKey: "nebiusApiKey",
      flagName: "--nebius-api-key",
      envVar: "NEBIUS_API_KEY",
      promptMessage: "Enter your Nebius Token Factory API key",
      defaultModel: `${PROVIDER_ID}/Qwen/Qwen3.5-397B-A17B`,
    }],
    catalog: { buildProvider: buildNebiusProvider },
  },
});

export default plugin;
