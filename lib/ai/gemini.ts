import "server-only";

import {
  GoogleGenerativeAI,
  type Content,
  type GenerativeModel,
  type Part,
} from "@google/generative-ai";

import { getAiConfig, isAiEnabled } from "@/lib/ai/config";
import {
  AiDisabledError,
  AiRequestError,
  AiTimeoutError,
} from "@/lib/ai/errors";

export type GeminiRole = "user" | "model";

export type GeminiMessage = {
  role: GeminiRole;
  content: string;
};

export type GeminiGenerateOptions = {
  model?: string;
  systemInstruction?: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  json?: boolean;
};

export type GeminiTextResult = {
  text: string;
  model: string;
  finishReason?: string;
};

const MAX_RETRIES = 2;
const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

let geminiClient: GoogleGenerativeAI | null = null;

function assertAiReady(): void {
  if (!isAiEnabled()) {
    throw new AiDisabledError();
  }
}

function getGeminiClient(): GoogleGenerativeAI {
  const { apiKey } = getAiConfig();
  geminiClient ??= new GoogleGenerativeAI(apiKey);
  return geminiClient;
}

function getGenerativeModel(options: GeminiGenerateOptions = {}): GenerativeModel {
  const config = getAiConfig();

  return getGeminiClient().getGenerativeModel({
    model: options.model ?? config.model,
    systemInstruction: options.systemInstruction,
    generationConfig: {
      temperature: options.temperature ?? config.temperature,
      maxOutputTokens: options.maxOutputTokens ?? config.maxOutputTokens,
      ...(options.json ? { responseMimeType: "application/json" } : {}),
    },
  });
}

function toGeminiHistory(messages: GeminiMessage[]): Content[] {
  return messages.map((message) => ({
    role: message.role,
    parts: [{ text: message.content } satisfies Part],
  }));
}

function getErrorStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;

  const status =
    "status" in error && typeof error.status === "number"
      ? error.status
      : "statusCode" in error && typeof error.statusCode === "number"
        ? error.statusCode
        : undefined;

  return status;
}

function isRetryableError(error: unknown): boolean {
  const status = getErrorStatusCode(error);
  if (status !== undefined) return RETRYABLE_STATUS_CODES.has(status);

  if (error instanceof AiTimeoutError) return true;

  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return (
      message.includes("429") ||
      message.includes("503") ||
      message.includes("timeout") ||
      message.includes("network")
    );
  }

  return false;
}

function toAiRequestError(error: unknown): AiRequestError {
  if (error instanceof AiRequestError) return error;

  const statusCode = getErrorStatusCode(error);
  const message =
    error instanceof Error ? error.message : "Gemini request failed.";

  return new AiRequestError(message, {
    cause: error,
    statusCode,
    retryable: isRetryableError(error),
  });
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new AiTimeoutError(timeoutMs)), timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function withRetry<T>(operation: () => Promise<T>): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt >= MAX_RETRIES || !isRetryableError(error)) break;
      await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
    }
  }

  throw toAiRequestError(lastError);
}

function extractTextResult(
  response: Awaited<ReturnType<GenerativeModel["generateContent"]>>,
  model: string,
): GeminiTextResult {
  const text = response.response.text()?.trim();

  if (!text) {
    throw new AiRequestError("Gemini returned an empty response.");
  }

  const finishReason = response.response.candidates?.[0]?.finishReason;

  return {
    text,
    model,
    finishReason,
  };
}

async function runGenerate(
  model: GenerativeModel,
  input: string | { contents: Content[] },
  options: GeminiGenerateOptions,
): Promise<GeminiTextResult> {
  const config = getAiConfig();
  const modelName = options.model ?? config.model;
  const timeoutMs = options.timeoutMs ?? config.timeoutMs;

  const response = await withRetry(() =>
    withTimeout(
      typeof input === "string"
        ? model.generateContent(input)
        : model.generateContent({ contents: input.contents }),
      timeoutMs,
    ),
  );

  return extractTextResult(response, modelName);
}

/**
 * Generate a single-turn text response from Gemini.
 */
export async function generateText(
  prompt: string,
  options: GeminiGenerateOptions = {},
): Promise<GeminiTextResult> {
  assertAiReady();

  const model = getGenerativeModel(options);
  return runGenerate(model, prompt, options);
}

/**
 * Generate a multi-turn chat response from Gemini.
 */
export async function generateChat(
  messages: GeminiMessage[],
  options: GeminiGenerateOptions = {},
): Promise<GeminiTextResult> {
  assertAiReady();

  if (messages.length === 0) {
    throw new AiRequestError("At least one chat message is required.");
  }

  const model = getGenerativeModel(options);
  const history = toGeminiHistory(messages.slice(0, -1));
  const latestMessage = messages.at(-1);

  if (!latestMessage || latestMessage.role !== "user") {
    throw new AiRequestError("The latest chat message must be from the user.");
  }

  if (history.length === 0) {
    return runGenerate(model, latestMessage.content, options);
  }

  const chat = model.startChat({ history });
  const config = getAiConfig();
  const timeoutMs = options.timeoutMs ?? config.timeoutMs;
  const modelName = options.model ?? config.model;

  const response = await withRetry(() =>
    withTimeout(chat.sendMessage(latestMessage.content), timeoutMs),
  );

  return extractTextResult(response, modelName);
}

/**
 * Generate structured JSON output and parse it into the requested type.
 * Pass a Zod schema in callers for runtime validation when needed.
 */
export async function generateJson<T>(
  prompt: string,
  options: GeminiGenerateOptions = {},
): Promise<T> {
  const result = await generateText(prompt, { ...options, json: true });

  try {
    return JSON.parse(result.text) as T;
  } catch (error) {
    throw new AiRequestError("Gemini returned invalid JSON.", { cause: error });
  }
}

/**
 * Summarize long CRM text such as notes, emails, or activity logs.
 */
export async function summarizeText(
  text: string,
  options: GeminiGenerateOptions = {},
): Promise<GeminiTextResult> {
  return generateText(
    [
      "Summarize the following CRM content in 2-4 concise bullet points.",
      "Focus on actionable insights for a sales team.",
      "",
      text,
    ].join("\n"),
    {
      temperature: 0.3,
      ...options,
      systemInstruction:
        options.systemInstruction ??
        "You are FlowCRM's AI assistant. Be concise, factual, and CRM-focused.",
    },
  );
}

/**
 * Draft a professional CRM email from a short prompt and optional context.
 */
export async function draftEmail(
  prompt: string,
  context?: string,
  options: GeminiGenerateOptions = {},
): Promise<GeminiTextResult> {
  const sections = [
    "Draft a professional sales email.",
    `Request: ${prompt}`,
  ];

  if (context?.trim()) {
    sections.push("", "Context:", context.trim());
  }

  sections.push("", "Return only the email body.");

  return generateText(sections.join("\n"), {
    temperature: 0.6,
    ...options,
    systemInstruction:
      options.systemInstruction ??
      "You are FlowCRM's AI writing assistant. Write clear, polite B2B emails.",
  });
}

/**
 * Extract CRM entities such as contacts, companies, and deals from unstructured text.
 */
export async function extractCrmEntities(
  text: string,
  options: GeminiGenerateOptions = {},
): Promise<{
  contacts: Array<{ name?: string; email?: string; phone?: string }>;
  companies: Array<{ name?: string; website?: string }>;
  deals: Array<{ title?: string; value?: number; stage?: string }>;
  tasks: Array<{ title?: string; dueDate?: string }>;
}> {
  const parsed = await generateJson<{
    contacts?: Array<{ name?: string; email?: string; phone?: string }>;
    companies?: Array<{ name?: string; website?: string }>;
    deals?: Array<{ title?: string; value?: number; stage?: string }>;
    tasks?: Array<{ title?: string; dueDate?: string }>;
  }>(
    [
      "Extract CRM entities from the text below.",
      "Return JSON with keys: contacts, companies, deals, tasks.",
      "Use empty arrays when nothing is found.",
      "",
      text,
    ].join("\n"),
    {
      temperature: 0.2,
      ...options,
      systemInstruction:
        options.systemInstruction ??
        "You extract structured CRM data from unstructured business text.",
    },
  );

  return {
    contacts: parsed.contacts ?? [],
    companies: parsed.companies ?? [],
    deals: parsed.deals ?? [],
    tasks: parsed.tasks ?? [],
  };
}

export { getAiConfig, isAiConfigured, isAiEnabled } from "@/lib/ai/config";
