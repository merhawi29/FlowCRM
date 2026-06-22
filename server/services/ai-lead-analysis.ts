import "server-only";

import { z } from "zod";

import { generateJson } from "@/lib/ai/gemini";
import {
  AiConfigError,
  AiDisabledError,
  AiError,
  AiRequestError,
} from "@/lib/ai/errors";

const leadAnalysisInputSchema = z.object({
  name: z.string().trim().min(1, "Lead name is required.").max(200),
  company: z.string().trim().max(200).optional().nullable(),
  industry: z.string().trim().max(120).optional().nullable(),
  status: z.string().trim().max(80).optional().nullable(),
  notes: z.string().trim().max(10_000).optional().nullable(),
  source: z.string().trim().max(120).optional().nullable(),
});

const leadAnalysisOutputSchema = z.object({
  leadScore: z.number().min(0).max(100),
  summary: z.string().trim().min(1),
  strengths: z.array(z.string().trim().min(1)).min(1),
  risks: z.array(z.string().trim().min(1)).min(1),
  recommendation: z.string().trim().min(1),
  nextAction: z.string().trim().min(1),
});

export type LeadAnalysisInput = z.infer<typeof leadAnalysisInputSchema>;

export type LeadAnalysisResult = z.infer<typeof leadAnalysisOutputSchema>;

export type LeadAnalysisErrorCode =
  | "INVALID_INPUT"
  | "AI_NOT_CONFIGURED"
  | "AI_DISABLED"
  | "AI_REQUEST_FAILED"
  | "INVALID_RESPONSE";

export class LeadAnalysisError extends Error {
  readonly code: LeadAnalysisErrorCode;
  readonly cause?: unknown;

  constructor(
    code: LeadAnalysisErrorCode,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message);
    this.name = "LeadAnalysisError";
    this.code = code;
    this.cause = options?.cause;
  }
}

export type LeadAnalysisResponse =
  | { ok: true; data: LeadAnalysisResult }
  | { ok: false; error: { code: LeadAnalysisErrorCode; message: string } };

const SYSTEM_INSTRUCTION = [
  "You are FlowCRM's AI sales analyst.",
  "Analyze B2B CRM leads and return practical, actionable sales insights.",
  "Score leads from 0 (poor fit) to 100 (high priority).",
  "Be concise, specific, and grounded only in the provided lead data.",
  "Do not invent facts that are not supported by the input.",
].join(" ");

function formatLeadContext(input: LeadAnalysisInput): string {
  const lines = [`Lead name: ${input.name}`];

  if (input.company) lines.push(`Company: ${input.company}`);
  if (input.industry) lines.push(`Industry: ${input.industry}`);
  if (input.status) lines.push(`Status: ${input.status}`);
  if (input.source) lines.push(`Source: ${input.source}`);
  if (input.notes) lines.push(`Notes: ${input.notes}`);

  return lines.join("\n");
}

function buildAnalysisPrompt(input: LeadAnalysisInput): string {
  return [
    "Analyze the CRM lead below and respond with JSON only.",
    "",
    "Required JSON shape:",
    "{",
    '  "leadScore": number,',
    '  "summary": string,',
    '  "strengths": string[],',
    '  "risks": string[],',
    '  "recommendation": string,',
    '  "nextAction": string',
    "}",
    "",
    "Guidelines:",
    "- leadScore must be an integer from 0 to 100.",
    "- strengths and risks must each contain at least one item.",
    "- recommendation should explain how to pursue or deprioritize the lead.",
    "- nextAction must be a single concrete step for the sales rep.",
    "",
    "Lead data:",
    formatLeadContext(input),
  ].join("\n");
}

function mapAiError(error: unknown): LeadAnalysisError {
  if (error instanceof AiConfigError) {
    return new LeadAnalysisError(
      "AI_NOT_CONFIGURED",
      "AI is not configured. Set GEMINI_API_KEY in the environment.",
      { cause: error },
    );
  }

  if (error instanceof AiDisabledError) {
    return new LeadAnalysisError(
      "AI_DISABLED",
      "AI features are currently disabled.",
      { cause: error },
    );
  }

  if (error instanceof AiRequestError) {
    return new LeadAnalysisError(
      "AI_REQUEST_FAILED",
      error.message || "Gemini failed to analyze the lead.",
      { cause: error },
    );
  }

  if (error instanceof AiError) {
    return new LeadAnalysisError("AI_REQUEST_FAILED", error.message, {
      cause: error,
    });
  }

  return new LeadAnalysisError(
    "AI_REQUEST_FAILED",
    "An unexpected error occurred while analyzing the lead.",
    { cause: error },
  );
}

function toErrorResponse(error: LeadAnalysisError): LeadAnalysisResponse {
  return {
    ok: false,
    error: {
      code: error.code,
      message: error.message,
    },
  };
}

/**
 * Analyze a CRM lead with Gemini and return structured sales insights.
 *
 * @throws {LeadAnalysisError} When input is invalid or AI processing fails.
 */
export async function analyzeLead(
  input: LeadAnalysisInput,
): Promise<LeadAnalysisResult> {
  const parsedInput = leadAnalysisInputSchema.safeParse(input);
  if (!parsedInput.success) {
    const message =
      parsedInput.error.issues[0]?.message ?? "Invalid lead analysis input.";
    throw new LeadAnalysisError("INVALID_INPUT", message, {
      cause: parsedInput.error,
    });
  }

  let rawResponse: unknown;

  try {
    rawResponse = await generateJson<unknown>(buildAnalysisPrompt(parsedInput.data), {
      temperature: 0.3,
      systemInstruction: SYSTEM_INSTRUCTION,
    });
  } catch (error) {
    if (error instanceof LeadAnalysisError) throw error;
    throw mapAiError(error);
  }

  const parsedOutput = leadAnalysisOutputSchema.safeParse(rawResponse);
  if (!parsedOutput.success) {
    throw new LeadAnalysisError(
      "INVALID_RESPONSE",
      "Gemini returned an invalid lead analysis response.",
      { cause: parsedOutput.error },
    );
  }

  return parsedOutput.data;
}

/**
 * Same as {@link analyzeLead} but returns a result object instead of throwing.
 */
export async function analyzeLeadSafe(
  input: LeadAnalysisInput,
): Promise<LeadAnalysisResponse> {
  try {
    const data = await analyzeLead(input);
    return { ok: true, data };
  } catch (error) {
    if (error instanceof LeadAnalysisError) {
      return toErrorResponse(error);
    }

    return toErrorResponse(
      new LeadAnalysisError(
        "AI_REQUEST_FAILED",
        "An unexpected error occurred while analyzing the lead.",
        { cause: error },
      ),
    );
  }
}
