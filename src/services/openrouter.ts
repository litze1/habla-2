// OpenRouter API service
import type { OpenRouterRequest, OpenRouterResponse, OpenRouterMessage } from '../types';
import { z } from 'zod';

// Zod schema for structured tutor response
const TutorResponseSchema = z.object({
  reply: z.string().min(1),
  corrections: z.array(z.object({
    original: z.string().min(1),
    corrected: z.string().min(1),
    reason: z.string().min(1),
    category: z.enum([
      'verb_tense', 'ser_estar', 'gender', 'preposition',
      'vocabulary', 'grammar', 'pronunciation', 'other'
    ]),
  })).max(2).default([]),
  newWords: z.array(z.object({
    word: z.string().min(1),
    translation: z.string().min(1),
    example: z.string().min(1),
    level: z.enum(['A1', 'A2', 'B1', 'B2']),
  })).max(3).default([]),
  levelSignal: z.object({
    estimatedLevel: z.enum(['A1', 'A2', 'B1', 'B2']),
    confidence: z.number().min(0).max(1),
    reasoning: z.string().min(1),
  }),
  nextHint: z.string().optional(),
});

export type ParsedTutorResponse = z.infer<typeof TutorResponseSchema>;

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1/chat/completions';

export class OpenRouterError extends Error {
  statusCode: number;
  isRateLimited: boolean;
  retryAfter?: number;

  constructor(
    message: string,
    statusCode: number,
    isRateLimited: boolean = false,
    retryAfter?: number
  ) {
    super(message);
    this.name = 'OpenRouterError';
    this.statusCode = statusCode;
    this.isRateLimited = isRateLimited;
    this.retryAfter = retryAfter;
  }
}

export async function callOpenRouter(
  apiKey: string,
  model: string,
  messages: OpenRouterMessage[],
  options: {
    temperature?: number;
    maxTokens?: number;
    responseFormat?: 'json' | 'text';
  } = {}
): Promise<OpenRouterResponse> {
  const { temperature = 0.7, maxTokens = 1000, responseFormat = 'text' } = options;

  const requestBody: OpenRouterRequest = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    response_format: undefined as OpenRouterRequest['response_format'],
  };

  if (responseFormat === 'json') {
    requestBody.response_format = { type: 'json_object' };
  }

  const response = await fetch(OPENROUTER_BASE_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': window.location.origin,
      'X-Title': 'Habla Spanish Tutor',
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const isRateLimited = response.status === 429;
    const retryAfter = response.headers.get('Retry-After')
      ? parseInt(response.headers.get('Retry-After')!, 10)
      : undefined;

    throw new OpenRouterError(
      errorData.error?.message || `API Error: ${response.status}`,
      response.status,
      isRateLimited,
      retryAfter
    );
  }

  return response.json();
}

export async function callOpenRouterWithRetry(
  apiKey: string,
  model: string,
  messages: OpenRouterMessage[],
  options: {
    temperature?: number;
    maxTokens?: number;
    responseFormat?: 'json' | 'text';
    maxRetries?: number;
    onRetry?: (attempt: number, delay: number) => void;
  } = {}
): Promise<OpenRouterResponse> {
  const { maxRetries = 3, onRetry, ...callOptions } = options;

  let lastError: OpenRouterError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await callOpenRouter(apiKey, model, messages, callOptions);
    } catch (error) {
      lastError = error as OpenRouterError;

      // Don't retry on client errors (4xx except 429)
      if (error instanceof OpenRouterError && error.statusCode >= 400 && error.statusCode < 500 && error.statusCode !== 429) {
        throw error;
      }

      // Don't retry on last attempt
      if (attempt === maxRetries) {
        throw error;
      }

      // Calculate delay with exponential backoff
      const baseDelay = error instanceof OpenRouterError && error.retryAfter
        ? error.retryAfter * 1000
        : Math.min(1000 * Math.pow(2, attempt), 30000);

      // Add jitter
      const delay = baseDelay + Math.random() * 1000;

      if (onRetry) {
        onRetry(attempt + 1, delay);
      }

      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

export function parseTutorResponse(content: string): ParsedTutorResponse {
  // Try to parse as JSON first
  try {
    const parsed = JSON.parse(content);
    return TutorResponseSchema.parse(parsed);
  } catch {
    // If JSON parsing fails, try to extract JSON from markdown code blocks
    const jsonMatch = content.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        return TutorResponseSchema.parse(parsed);
      } catch {
        // Fall through to text fallback
      }
    }

    // Fallback: treat entire response as reply with no structured data
    return {
      reply: content,
      corrections: [],
      newWords: [],
      levelSignal: {
        estimatedLevel: 'A1',
        confidence: 0.5,
        reasoning: 'Fallback parsing - no structured data',
      },
      nextHint: undefined,
    };
  }
}

// Model presets
export const MODEL_PRESETS = [
  { id: 'google/gemma-2-9b-it:free', name: 'Gemma 2 9B (Free)', free: true, recommended: true },
  { id: 'meta-llama/llama-3.1-8b-instruct:free', name: 'Llama 3.1 8B (Free)', free: true, recommended: false },
  { id: 'microsoft/phi-3-mini-128k-instruct:free', name: 'Phi-3 Mini (Free)', free: true, recommended: false },
  { id: 'qwen/qwen-2.5-7b-instruct:free', name: 'Qwen 2.5 7B (Free)', free: true, recommended: false },
  { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini (Paid)', free: false, recommended: true },
  { id: 'anthropic/claude-3.5-haiku', name: 'Claude 3.5 Haiku (Paid)', free: false, recommended: false },
  { id: 'google/gemini-flash-1.5', name: 'Gemini 1.5 Flash (Paid)', free: false, recommended: false },
] as const;

export type ModelPreset = typeof MODEL_PRESETS[number];

export function getModelPresets(): ModelPreset[] {
  return [...MODEL_PRESETS];
}

export function getDefaultModel(): string {
  return 'google/gemma-2-9b-it:free';
}

export async function testConnection(apiKey: string, model: string): Promise<boolean> {
  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: 'Test' }],
        max_tokens: 5,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}