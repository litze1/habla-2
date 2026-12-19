// Core types for Habla Spanish Tutor App

export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2';
export type UILanguage = 'de' | 'es';
export type CorrectionLanguage = 'de' | 'es';
export type SpanishVariant = 'es-MX' | 'es-ES';
export type Topic = 'everyday' | 'travel' | 'work' | 'surprise';
export type SessionStatus = 'in_progress' | 'completed' | 'level_test';

export interface UserSettings {
  id?: string;
  openRouterApiKey: string;
  apiKey: string; // alias for backwards compatibility
  model: string;
  uiLanguage: UILanguage;
  correctionLanguage: CorrectionLanguage;
  spanishVariant: SpanishVariant;
  ttsVoice: string;
  ttsSpeed: number;
  ttsAutoPlay: boolean;
  sttAutoStop: boolean;
  levelOverride: CEFRLevel | null;
  theme: 'light' | 'dark' | 'system';
  onboardingComplete: boolean;
  speechDebugLog: boolean;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  corrections?: Correction[];
  newWords?: NewWord[];
  levelSignal?: LevelSignal;
  nextHint?: string;
  audioUrl?: string;
  modelUsed?: string; // Actual model from OpenRouter response (assistant messages)
}

/** Alias for ChatPage compatibility */
export type ChatMessage = Message;

export interface Correction {
  id: string;
  original: string;
  corrected: string;
  reason: string;
  category: CorrectionCategory;
  timestamp: number;
}

export type CorrectionCategory =
  | 'verb_tense'
  | 'ser_estar'
  | 'gender'
  | 'preposition'
  | 'vocabulary'
  | 'grammar'
  | 'pronunciation'
  | 'other';

export interface NewWord {
  id: string;
  word: string;
  translation: string;
  example: string;
  level: CEFRLevel;
  timestamp: number;
  status: 'new' | 'learning' | 'known';
  reviewCount: number;
  lastReviewed: number | null;
  nextReview: number;
  interval?: number;     // SM-2 interval in days
  repetition?: number;   // SM-2 successful repetitions
  easeFactor?: number;   // SM-2 ease factor (default 2.5)
}

export interface LevelSignal {
  estimatedLevel: CEFRLevel;
  confidence: number; // 0-1
  reasoning: string;
}

export interface LearnerProfile {
  id: string;
  estimatedLevel: CEFRLevel;
  levelHistory: LevelHistoryEntry[];
  recurringErrors: RecurringError[];
  knownWords: string[];
  interests: string[];
  personalFacts: string[];
  totalSessions: number;
  totalMinutes: number;
  streak: number;
  lastSessionDate: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface LevelHistoryEntry {
  id: string;
  date: number;
  level: CEFRLevel;
  source: 'test' | 'conversation' | 'manual';
}

export interface RecurringError {
  id: string;
  category: CorrectionCategory;
  pattern: string;
  count: number;
  lastSeen: number;
  examples: string[];
}

export interface Session {
  id: string;
  topic: Topic;
  status: SessionStatus;
  messages: Message[];
  startedAt: number;
  endedAt: number | null;
  levelAtStart: CEFRLevel;
  levelAtEnd: CEFRLevel | null;
  currentLevel: CEFRLevel; // current estimated level during session
  summary: string;
  correctionsCount: number;
  newWordsCount: number;
}

export interface LevelTestResult {
  estimatedLevel: CEFRLevel;
  confidence: number;
  justification: string;
  strengths: string[];
  weaknesses: string[];
  turns: number;
}

export interface TutorResponse {
  reply: string;
  modelUsed?: string; // Actual model used from OpenRouter response
  corrections: Correction[];
  newWords: NewWord[];
  levelSignal: LevelSignal;
  nextHint: string;
}

export interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface OpenRouterRequest {
  model: string;
  messages: OpenRouterMessage[];
  temperature: number;
  max_tokens: number;
  response_format?: { type: 'json_object' };
}

export interface OpenRouterResponse {
  id: string;
  model: string;
  choices: Array<{
    message: OpenRouterMessage;
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface SpeechRecognitionResult {
  transcript: string;
  isFinal: boolean;
  confidence: number;
}

export interface SpeechError {
  code: string;
  message: string;
}

export interface VoiceOption {
  name: string;
  lang: string;
  localService: boolean;
  default: boolean;
}

export interface ExportData {
  version: number;
  exportedAt: number;
  settings: UserSettings;
  profile: LearnerProfile;
  sessions: Session[];
  vocabulary: NewWord[];
}