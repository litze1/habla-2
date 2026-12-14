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

export interface OpenRouterErrorDetails {
  statusCode: number;
  errorCode?: string;
  errorMessage?: string;
  isRateLimited: boolean;
  retryAfter?: number;
}

export class OpenRouterError extends Error {
  statusCode: number;
  isRateLimited: boolean;
  retryAfter?: number;
  errorCode?: string;
  errorMessage?: string;

  constructor(
    message: string,
    statusCode: number,
    isRateLimited: boolean = false,
    retryAfter?: number,
    errorCode?: string,
    errorMessage?: string
  ) {
    super(message);
    this.name = 'OpenRouterError';
    this.statusCode = statusCode;
    this.isRateLimited = isRateLimited;
    this.retryAfter = retryAfter;
    this.errorCode = errorCode;
    this.errorMessage = errorMessage;
  }

  toDetails(): OpenRouterErrorDetails {
    return {
      statusCode: this.statusCode,
      errorCode: this.errorCode,
      errorMessage: this.errorMessage,
      isRateLimited: this.isRateLimited,
      retryAfter: this.retryAfter,
    };
  }
}

// Map OpenRouter errors to user-friendly German explanations
export function getOpenRouterErrorExplanation(error: OpenRouterError): string {
  const { statusCode, errorCode, errorMessage } = error;

  // Network/CORS errors (no status code or 0)
  if (!statusCode || statusCode === 0) {
    return 'Netzwerkfehler: Keine Verbindung zu OpenRouter möglich. Prüfe deine Internetverbindung oder versuche es später erneut.';
  }

  switch (statusCode) {
    case 401:
      return 'Ungültiger API-Schlüssel: Der OpenRouter API-Key ist falsch oder abgelaufen. Bitte prüfe deinen Key auf openrouter.ai/keys und erstelle ggf. einen neuen.';
    case 402:
      return 'Keine Credits: Dein OpenRouter-Konto hat kein Guthaben mehr. Lade dein Konto auf openrouter.ai auf oder nutze ein kostenloses Modell (mit :free).';
    case 404:
      if (errorCode === 'model_not_found' || errorMessage?.includes('model')) {
        return 'Modell nicht gefunden: Das gewählte Modell existiert nicht oder ist nicht verfügbar. Wähle ein anderes Modell in den Einstellungen.';
      }
      if (errorMessage?.includes('privacy') || errorMessage?.includes('policy')) {
        return 'Datenschutz-Richtlinie: Du musst den OpenRouter-Nutzungsbedingungen zustimmen. Melde dich auf openrouter.ai an und akzeptiere die Bedingungen.';
      }
      return 'Nicht gefunden: Die angeforderte Ressource wurde nicht gefunden. Prüfe das Modell und versuche es erneut.';
    case 429:
      const retryInfo = error.retryAfter ? ` Warte ca. ${error.retryAfter} Sekunden.` : '';
      return `Rate Limit erreicht: Zu viele Anfragen in kurzer Zeit.${retryInfo} Kostenlose Modelle haben strenge Limits (~20 Anfragen/Min, ~50/Tag).`;
    case 500:
    case 502:
    case 503:
    case 504:
      return 'Serverfehler bei OpenRouter: Der Dienst ist vorübergehend nicht verfügbar. Versuche es in wenigen Minuten erneut.';
    default:
      if (statusCode >= 400 && statusCode < 500) {
        return `Client-Fehler (${statusCode}): ${errorMessage || 'Ungültige Anfrage.'} Prüfe deinen API-Key und die Modell-Auswahl.`;
      }
      if (statusCode >= 500) {
        return `Server-Fehler (${statusCode}): OpenRouter hat einen internen Fehler. Versuche es später erneut.`;
      }
      return `Fehler (${statusCode}): ${errorMessage || 'Unbekannter Fehler.'}`;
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

  // Trim API key to handle accidental whitespace
  const trimmedApiKey = apiKey.trim();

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
      'Authorization': `Bearer ${trimmedApiKey}`,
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

    // Extract error code and message from OpenRouter response
    const errorCode = errorData.error?.code;
    const errorMessage = errorData.error?.message;

    throw new OpenRouterError(
      errorMessage || `API Error: ${response.status}`,
      response.status,
      isRateLimited,
      retryAfter,
      errorCode,
      errorMessage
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
  { id: 'openrouter/free', name: 'OpenRouter Auto (Free)', free: true, recommended: true },
  { id: 'google/gemma-2-9b-it:free', name: 'Gemma 2 9B (Free)', free: true, recommended: false },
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
  return 'openrouter/free';
}

export interface TestConnectionResult {
  success: boolean;
  error?: OpenRouterError;
}

// Fetch free models from OpenRouter API
export interface OpenRouterModel {
  id: string;
  name: string;
  pricing: {
    prompt: string;
    completion: string;
  };
  context_length: number;
  architecture: {
    modality: string;
    tokenizer: string;
    instruct_type?: string;
  };
  top_provider?: {
    max_completion_tokens?: number;
    is_moderated: boolean;
  };
  per_request_limits?: {
    prompt_tokens: number;
    completion_tokens: number;
  };
}

export async function fetchFreeModels(): Promise<OpenRouterModel[]> {
  try {
    const response = await fetch('https://openrouter.ai/api/v1/models', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'HTTP-Referer': window.location.origin,
        'X-Title': 'Habla Spanish Tutor',
      },
    });

    if (!response.ok) {
      console.warn('Failed to fetch models from OpenRouter:', response.status);
      return [];
    }

    const data = await response.json();
    const models = data.data || [];

    // Filter for free models (pricing.prompt === "0" and pricing.completion === "0")
    const freeModels = models.filter((model: OpenRouterModel) => {
      const promptPrice = parseFloat(model.pricing?.prompt || '0');
      const completionPrice = parseFloat(model.pricing?.completion || '0');
      return promptPrice === 0 && completionPrice === 0;
    });

    // Sort by name
    freeModels.sort((a: OpenRouterModel, b: OpenRouterModel) => a.name.localeCompare(b.name));

    return freeModels;
  } catch (error) {
    console.error('Error fetching free models:', error);
    return [];
  }
}

export async function testConnection(apiKey: string, model: string): Promise<TestConnectionResult> {
  // Trim API key to handle accidental whitespace
  const trimmedApiKey = apiKey.trim();

  if (!trimmedApiKey) {
    return { success: false, error: new OpenRouterError('API Key is empty', 0, false) };
  }

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${trimmedApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: 'Test' }],
        max_tokens: 5,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const isRateLimited = response.status === 429;
      const retryAfter = response.headers.get('Retry-After')
        ? parseInt(response.headers.get('Retry-After')!, 10)
        : undefined;
      const errorCode = errorData.error?.code;
      const errorMessage = errorData.error?.message;

      const error = new OpenRouterError(
        errorMessage || `API Error: ${response.status}`,
        response.status,
        isRateLimited,
        retryAfter,
        errorCode,
        errorMessage
      );

      return { success: false, error };
    }

    return { success: true };
  } catch (error) {
    if (error instanceof OpenRouterError) {
      return { success: false, error };
    }
    // Network/CORS error
    return {
      success: false,
      error: new OpenRouterError('Network error', 0, false, undefined, 'network_error', 'Netzwerkfehler: Keine Verbindung möglich')
    };
  }
}