import {
  AnalystNarrativeOutputSchema,
  type ArchitectureMap,
  type Snapshot,
} from "@repoforge/shared";
import Groq from "groq-sdk";
import type { GroqClient } from "../groq-client.js";
import { UNTRUSTED_DATA_DEFENSE, wrapUntrustedData } from "./prompt-safety.js";

/**
 * Optional Groq Prompt Guard 2 (86M) pre-screen on untrusted README text.
 * Never throws; logs high-risk prompt-injection probability if detected.
 */
async function screenReadmeWithPromptGuard(readme: string): Promise<void> {
  const apiKey = process.env.GROQ_API_KEY;
  const guardModel =
    process.env.GROQ_PROMPT_GUARD_MODEL ?? "meta-llama/llama-prompt-guard-2-86m";
  if (!apiKey || !guardModel || !readme.trim()) return;

  try {
    const client = new Groq({ apiKey });
    const res = await client.chat.completions.create({
      model: guardModel,
      messages: [{ role: "user", content: readme.slice(0, 1200) }],
    });
    const score = Number(res.choices[0]?.message?.content ?? "0");
    if (Number.isFinite(score) && score > 0.5) {
      console.warn(
        JSON.stringify({
          securityAlert: "prompt_injection_suspected",
          model: guardModel,
          score,
        })
      );
    }
  } catch {
    // Non-fatal pre-screen
  }
}

export async function runRepositoryAnalystAgent(params: {
  client: GroqClient;
  architecture: ArchitectureMap;
  snapshot: Snapshot;
}): Promise<ArchitectureMap> {
  await screenReadmeWithPromptGuard(params.snapshot.readmeExcerpt);
  const compactFacts = {
    repoUrl: params.architecture.repoUrl,
    detectedLanguage: params.architecture.detectedLanguage,
    framework: params.architecture.framework,
    entryPoints: params.architecture.entryPoints,
    modules: params.architecture.modules.map((m) => ({
      name: m.name,
      path: m.path,
      exports: m.exports.slice(0, 10),
      classes: m.classes.slice(0, 8),
      functions: m.functions.slice(0, 10),
      files: m.files.slice(0, 12),
    })),
    routes: params.architecture.routes.slice(0, 30),
    models: params.architecture.models.slice(0, 25),
    dependencies: Object.keys(params.architecture.dependencies.runtime).slice(0, 40),
    testFramework: params.architecture.tests.framework,
    readmeExcerpt: params.snapshot.readmeExcerpt.slice(0, 2000),
  };

  const systemPrompt = [
    "You are the Repository Analyst Agent for RepoForge AI.",
    "Analyze the structured repository facts and produce a concise, accurate architectural narrative.",
    UNTRUSTED_DATA_DEFENSE,
  ].join("\n\n");

  const userPrompt = [
    "Produce a JSON object matching:",
    JSON.stringify({
      overview: "string (2-4 sentences describing the codebase)",
      apiSurface: "string (summary of HTTP/CLI/module APIs)",
      dataModel: "string (summary of schemas, models, state)",
      extensionPoints: ["string (2 to 8 natural places where new features fit)"],
      modulePurposes: [{ moduleName: "string", purpose: "string" }],
    }),
    "",
    wrapUntrustedData("repository_facts", compactFacts),
  ].join("\n");

  const narrative = await params.client.completeStructured({
    tier: "large",
    schema: AnalystNarrativeOutputSchema,
    systemPrompt,
    userPrompt,
    temperature: 0.2,
    maxTokens: 2048,
  });

  const purposeByModule = new Map(
    narrative.modulePurposes.map((mp) => [mp.moduleName, mp.purpose])
  );

  return {
    ...params.architecture,
    modules: params.architecture.modules.map((m) => ({
      ...m,
      purpose: purposeByModule.get(m.name) ?? m.purpose,
    })),
    narrative: {
      overview: narrative.overview,
      apiSurface: narrative.apiSurface,
      dataModel: narrative.dataModel,
      extensionPoints: narrative.extensionPoints,
    },
  };
}
