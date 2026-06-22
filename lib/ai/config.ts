import "server-only";

import { z } from "zod";

import { AiConfigError } from "@/lib/ai/errors";

const aiEnvSchema = z.object({
  GEMINI_API_KEY: z.string().trim().min(1).optional(),
  GEMINI_MODEL: z.string().trim().min(1).default("gemini-2.0-flash"),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
  GEMINI_MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().default(2048),
  GEMINI_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.7),
  AI_ENABLED: z
    .string()
    .optional()
    .transform((value) => value !== "false" && value !== "0"),
});

export type AiConfig = {
  apiKey: string;
  model: string;
  timeoutMs: number;
  maxOutputTokens: number;
  temperature: number;
  enabled: boolean;
};

let cachedConfig: AiConfig | null = null;

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function isAiEnabled(): boolean {
  if (!isAiConfigured()) return false;

  const flag = process.env.AI_ENABLED;
  if (flag === undefined) return true;

  return flag !== "false" && flag !== "0";
}

export function getAiConfig(): AiConfig {
  if (cachedConfig) return cachedConfig;

  const parsed = aiEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new AiConfigError("Invalid AI environment configuration.", {
      cause: parsed.error.flatten(),
    });
  }

  const apiKey = parsed.data.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AiConfigError("GEMINI_API_KEY is not configured.");
  }

  cachedConfig = {
    apiKey,
    model: parsed.data.GEMINI_MODEL,
    timeoutMs: parsed.data.GEMINI_TIMEOUT_MS,
    maxOutputTokens: parsed.data.GEMINI_MAX_OUTPUT_TOKENS,
    temperature: parsed.data.GEMINI_TEMPERATURE,
    enabled: parsed.data.AI_ENABLED,
  };

  return cachedConfig;
}

export function resetAiConfigCache(): void {
  cachedConfig = null;
}
