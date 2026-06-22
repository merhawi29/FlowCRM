import "server-only";

import { isAiConfigured, isAiEnabled } from "@/lib/ai/config";
import { AiConfigError, AiDisabledError } from "@/lib/ai/errors";

export {
  generateChat,
  generateJson,
  generateText,
  summarizeText,
  draftEmail,
  extractCrmEntities,
  getAiConfig,
  isAiConfigured,
  isAiEnabled,
} from "@/lib/ai/gemini";

export type {
  GeminiGenerateOptions,
  GeminiMessage,
  GeminiRole,
  GeminiTextResult,
} from "@/lib/ai/gemini";

export type { AiConfig } from "@/lib/ai/config";
export { resetAiConfigCache } from "@/lib/ai/config";

export {
  AiConfigError,
  AiDisabledError,
  AiError,
  AiRequestError,
  AiTimeoutError,
} from "@/lib/ai/errors";

/**
 * Guard for server actions and route handlers before calling Gemini.
 */
export function assertAiAvailable(): void {
  if (!isAiConfigured()) {
    throw new AiConfigError("GEMINI_API_KEY is not configured.");
  }

  if (!isAiEnabled()) {
    throw new AiDisabledError();
  }
}
