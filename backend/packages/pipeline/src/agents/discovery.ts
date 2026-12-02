import {
  FeatureDiscoveryOutputSchema,
  type ArchitectureMap,
  type FeatureOpportunity,
} from "@repoforge/shared";
import type { GroqClient } from "../groq-client.js";
import { UNTRUSTED_DATA_DEFENSE, wrapUntrustedData } from "./prompt-safety.js";

export async function runFeatureDiscoveryAgent(params: {
  client: GroqClient;
  architecture: ArchitectureMap;
}): Promise<FeatureOpportunity[]> {
  const systemPrompt = [
    "You are the Feature Discovery Agent for RepoForge AI.",
    "Identify 10 to 15 genuinely NEW, non-overlapping feature opportunities grounded in the repository architecture.",
    "Rules:",
    "- Every opportunity MUST be a net-new feature or capability, NEVER a bug fix, refactor, dependency upgrade, or docs update.",
    "- Spread opportunities across DIFFERENT modules, routes, models, and user workflows so they are maximally distinct.",
    "- Only reference modules that exist in the provided ArchitectureMap.",
    UNTRUSTED_DATA_DEFENSE,
  ].join("\n");

  const mapSummary = {
    framework: params.architecture.framework,
    language: params.architecture.detectedLanguage,
    narrative: params.architecture.narrative,
    modules: params.architecture.modules.map((m) => ({
      name: m.name,
      path: m.path,
      purpose: m.purpose,
      files: m.files.slice(0, 10),
    })),
    routes: params.architecture.routes.slice(0, 25),
    models: params.architecture.models.slice(0, 20),
  };

  const userPrompt = [
    "Return JSON matching:",
    JSON.stringify({
      opportunities: [
        {
          id: "OPP-01",
          title: "string",
          rationale: "string",
          touchedModules: ["existing module name"],
          newBusinessRules: ["string"],
          userInteraction: "string",
        },
      ],
    }),
    "",
    wrapUntrustedData("architecture_map", mapSummary),
  ].join("\n");

  const result = await params.client.completeStructured({
    tier: "large",
    schema: FeatureDiscoveryOutputSchema,
    systemPrompt,
    userPrompt,
    temperature: 0.6,
    maxTokens: 3500,
  });

  return result.opportunities;
}
