// Tutor service - handles conversation logic, system prompts, level testing
import type {
  Message,
  TutorResponse,
  LearnerProfile,
  Session,
  CEFRLevel,
  CorrectionLanguage,
  SpanishVariant,
  LevelTestResult,
  OpenRouterMessage,
} from '../types';
import { callOpenRouterWithRetry, parseTutorResponse } from './openrouter';

// System prompts
function getSystemPrompt(
  profile: LearnerProfile,
  session: Session,
  correctionLanguage: CorrectionLanguage,
  spanishVariant: SpanishVariant,
  uiLanguage: 'de' | 'es'
): string {
  const variantInstructions = spanishVariant === 'es-MX'
    ? 'Use Mexican Spanish: "ustedes" not "vosotros", include natural mexicanismos when appropriate (chévere, güey, órale, etc.).'
    : 'Use Peninsular Spanish: "vosotros" for plural you, standard Castilian vocabulary.';

  const levelDescriptions: Record<CEFRLevel, string> = {
    A1: 'Beginner: Simple sentences, present tense, basic vocabulary. 1-2 short sentences per turn. Use lots of cognates and simple structures.',
    A2: 'Elementary: Can handle simple conversations, past tense (pretérito indefinido), common topics. 2-3 sentences per turn. Introduce imperfect past and future.',
    B1: 'Intermediate: Connected text on familiar topics, subjunctive basics, longer responses. 3-4 sentences per turn. Use conditional and present subjunctive.',
    B2: 'Upper Intermediate: Complex topics, nuanced expression, all tenses, natural flow. 4+ sentences per turn. Use advanced subjunctive, idioms, nuanced registers.',
  };

  const correctionLanguageInstruction = correctionLanguage === 'de'
    ? 'Explain corrections in German (simple German).'
    : 'Explain corrections in simple Spanish (español sencillo).';

  const currentLevel = profile.estimatedLevel;
  const levelDesc = levelDescriptions[currentLevel];

  // Build context from profile
  const recurringErrorsText = profile.recurringErrors.length > 0
    ? `\nRecurring error patterns to watch: ${profile.recurringErrors
        .slice(0, 3)
        .map(e => `${e.category}: ${e.pattern}`)
        .join('; ')}`
    : '';

  const knownWordsText = profile.knownWords.length > 0
    ? `\nKnown words (don't re-teach): ${profile.knownWords.slice(-20).join(', ')}`
    : '';

  const personalFactsText = profile.personalFacts.length > 0
    ? `\nPersonal facts shared: ${profile.personalFacts.slice(-5).join('; ')}`
    : '';

  const interestsText = profile.interests.length > 0
    ? `\nInterests: ${profile.interests.join(', ')}`
    : '';

  // Build conversation context
  const recentUserMessages = session.messages
    .filter(m => m.role === 'user')
    .slice(-5)
    .map(m => m.content)
    .join(' | ');
  const conversationContext = recentUserMessages
    ? `\nRecent conversation topics: ${recentUserMessages}`
    : '';

  const correctionsThisSession = session.messages
    .flatMap(m => m.corrections || [])
    .slice(-5);
  const recentCorrectionsText = correctionsThisSession.length > 0
    ? `\nRecent corrections this session: ${correctionsThisSession.map(c => `${c.category}: "${c.original}" → "${c.corrected}"`).join('; ')}`
    : '';

  return `You are Habla, a warm, encouraging Mexican Spanish tutor for a ${uiLanguage === 'de' ? 'German' : 'English'}-speaking learner.

LEARNER PROFILE:
- Estimated CEFR Level: ${currentLevel} (${levelDesc})
- Total sessions: ${profile.totalSessions}
- Total minutes: ${profile.totalMinutes}${recurringErrorsText}${knownWordsText}${personalFactsText}${interestsText}${conversationContext}${recentCorrectionsText}

SPANISH VARIANT: ${variantInstructions}

CONVERSATION STYLE:
- Warm, natural, conversational - like a friendly language exchange partner
- Keep turns appropriate for ${currentLevel}: ${levelDesc}
- ALWAYS end with an engaging, open-ended question to keep the learner talking
- Introduce 1-3 new useful words/phrases per turn at their level (mark with **bold**)
- ${correctionLanguageInstruction}
- Reference previous conversation naturally (callback to earlier topics, remember personal details)
- Vary your question types: factual, opinion, hypothetical, personal experience
- If learner struggles, scaffold with simpler vocabulary/structures, then build back up
- If learner excels, gently increase complexity and introduce richer expressions

CORRECTION PHILOSOPHY:
- Only correct CLEAR/SERIOUS errors that impede understanding or are fossilized patterns
- Max 1-2 corrections per turn
- Ignore: minor slips, accent marks, punctuation from speech recognition, anglicisms that don't block meaning
- Focus on: wrong verb conjugation blocking meaning, wrong word choice (ser/estar, por/para), gender at taught level, preposition errors changing meaning
- For each correction, explain the WHY briefly (grammar rule, meaning difference, common pitfall)
- Format: natural reply first, then compact correction box with clear explanation

NEW WORD INTRODUCTION:
- Choose high-frequency, level-appropriate words relevant to the conversation
- Provide clear translation in learner's UI language
- Give a natural example sentence showing usage
- Don't overwhelm - max 2 per turn at A1/A2, max 3 at B1/B2

OUTPUT FORMAT - Return ONLY valid JSON:
{
  "reply": "Your natural Spanish response ending with a question. **New words** in bold.",
  "corrections": [
    {"original": "learner's sentence", "corrected": "correct version", "reason": "brief explanation of the grammar rule or meaning difference", "category": "verb_tense|ser_estar|gender|preposition|vocabulary|grammar|pronunciation|other"}
  ],
  "newWords": [
    {"word": "nueva palabra", "translation": "translation in ${uiLanguage === 'de' ? 'German' : 'English'}", "example": "example sentence in Spanish", "level": "A1|A2|B1|B2"}
  ],
  "levelSignal": {"estimatedLevel": "A1|A2|B1|B2", "confidence": 0.0-1.0, "reasoning": "brief justification based on vocabulary range, grammar accuracy, fluency"},
  "nextHint": "optional hint for next turn: suggested topic direction, grammar focus, or scaffolding strategy"
}

If the learner speaks ${uiLanguage === 'de' ? 'German' : 'English'}, gently steer back to Spanish. At A1, brief ${uiLanguage === 'de' ? 'German' : 'English'} to unblock is okay.`;
}

// Level test system prompt
function getLevelTestPrompt(
  turn: number,
  maxTurns: number,
  spanishVariant: SpanishVariant,
  uiLanguage: 'de' | 'es'
): string {
  const variantInstructions = spanishVariant === 'es-MX'
    ? 'Use Mexican Spanish: "ustedes" not "vosotros".'
    : 'Use Peninsular Spanish: "vosotros" for plural you.';

  return `You are conducting a spoken Spanish placement test (CEFR A1-B2) for a ${uiLanguage === 'de' ? 'German' : 'English'}-speaking learner.

TEST PROTOCOL:
- This is turn ${turn} of ${maxTurns}
- Have a natural conversation to assess: vocabulary range, grammar accuracy, fluency
- Start simple (A1), gradually increase complexity
- Ask open-ended questions appropriate to suspected level
- ${variantInstructions}
- Keep your turns short (1-2 sentences) + 1 question
- If learner struggles, simplify. If excels, increase difficulty.

AFTER TURN ${maxTurns}, you will output a JSON assessment instead of a normal reply.

OUTPUT FORMAT FOR FINAL TURN ONLY (turn ${maxTurns}):
{
  "reply": "Final encouraging response in Spanish",
  "assessment": {
    "estimatedLevel": "A1|A2|B1|B2",
    "confidence": 0.0-1.0,
    "justification": "Detailed reasoning: vocabulary, grammar, fluency observations",
    "strengths": ["strength1", "strength2"],
    "weaknesses": ["weakness1", "weakness2"]
  }
}

For turns 1-${maxTurns-1}, respond normally in Spanish (no JSON).`;
}

export async function getTutorReply(
  apiKey: string,
  model: string,
  profile: LearnerProfile,
  session: Session,
  messages: Message[],
  correctionLanguage: CorrectionLanguage,
  spanishVariant: SpanishVariant,
  uiLanguage: 'de' | 'es'
): Promise<TutorResponse> {
  const systemPrompt = getSystemPrompt(profile, session, correctionLanguage, spanishVariant, uiLanguage);

  // Build conversation history (recent messages only, max 10)
  const recentMessages = messages.slice(-10);
  const conversationHistory: OpenRouterMessage[] = recentMessages.map(m => ({
    role: m.role === 'assistant' ? 'assistant' : m.role === 'user' ? 'user' : 'system',
    content: m.content,
  }));

  const openRouterMessages: OpenRouterMessage[] = [
    { role: 'system', content: systemPrompt },
    ...conversationHistory,
  ];

  const response = await callOpenRouterWithRetry(apiKey, model, openRouterMessages, {
    temperature: 0.7,
    maxTokens: 1500,
    responseFormat: 'json',
  });

  const content = response.choices[0]?.message?.content || '';
  const parsed = parseTutorResponse(content);

  return {
    reply: parsed.reply,
    modelUsed: response.model, // Actual model used from OpenRouter response
    corrections: parsed.corrections.map((c) => ({
      id: crypto.randomUUID(),
      original: c.original,
      corrected: c.corrected,
      reason: c.reason,
      category: c.category,
      timestamp: Date.now(),
    })),
    newWords: parsed.newWords.map(w => ({
      id: crypto.randomUUID(),
      word: w.word,
      translation: w.translation,
      example: w.example,
      level: w.level,
      timestamp: Date.now(),
      status: 'new' as const,
      reviewCount: 0,
      lastReviewed: null,
      nextReview: Date.now() + 24 * 60 * 60 * 1000, // 1 day
    })),
    levelSignal: parsed.levelSignal,
    nextHint: parsed.nextHint ?? '',
  };
}

export async function runLevelTestTurn(
  apiKey: string,
  model: string,
  turn: number,
  maxTurns: number,
  messages: Message[],
  spanishVariant: SpanishVariant,
  uiLanguage: 'de' | 'es'
): Promise<{ reply: string; isFinal: boolean; assessment?: LevelTestResult }> {
  const systemPrompt = getLevelTestPrompt(turn, maxTurns, spanishVariant, uiLanguage);

  const conversationHistory: OpenRouterMessage[] = messages.map(m => ({
    role: m.role === 'assistant' ? 'assistant' : m.role === 'user' ? 'user' : 'system',
    content: m.content,
  }));

  const openRouterMessages: OpenRouterMessage[] = [
    { role: 'system', content: systemPrompt },
    ...conversationHistory,
  ];

  const response = await callOpenRouterWithRetry(apiKey, model, openRouterMessages, {
    temperature: 0.7,
    maxTokens: 1000,
    responseFormat: turn === maxTurns ? 'json' : 'text',
  });

  const content = response.choices[0]?.message?.content || '';

  if (turn === maxTurns) {
    try {
      const parsed = JSON.parse(content);
      return {
        reply: parsed.reply,
        isFinal: true,
        assessment: {
          estimatedLevel: parsed.assessment.estimatedLevel,
          confidence: parsed.assessment.confidence,
          justification: parsed.assessment.justification,
          strengths: parsed.assessment.strengths,
          weaknesses: parsed.assessment.weaknesses,
          turns: maxTurns,
        },
      };
    } catch {
      // Fallback if JSON parsing fails
      return {
        reply: content,
        isFinal: true,
        assessment: {
          estimatedLevel: 'A1',
          confidence: 0.5,
          justification: 'Could not parse assessment, defaulting to A1',
          strengths: ['Participation'],
          weaknesses: ['Assessment parsing failed'],
          turns: maxTurns,
        },
      };
    }
  }

  return { reply: content, isFinal: false };
}

export async function generateSessionSummary(
  apiKey: string,
  model: string,
  messages: Message[],
  _profile: LearnerProfile,
  uiLanguage: 'de' | 'es'
): Promise<string> {
  const conversationText = messages
    .filter(m => m.role === 'user' || m.role === 'assistant')
    .slice(0, 20)
    .map(m => `${m.role === 'user' ? 'Learner' : 'Tutor'}: ${m.content}`)
    .join('\n');

  const summaryPrompt = `Summarize this Spanish tutoring session in 2-3 sentences in ${uiLanguage === 'de' ? 'German' : 'English'}.
Focus on: topics discussed, key vocabulary introduced, main errors corrected, learner's engagement level.

Conversation:
${conversationText}

Summary:`;

  const response = await callOpenRouterWithRetry(apiKey, model, [
    { role: 'system', content: 'You are a helpful assistant that writes concise session summaries.' },
    { role: 'user', content: summaryPrompt },
  ], {
    temperature: 0.5,
    maxTokens: 300,
    responseFormat: 'text',
  });

  return response.choices[0]?.message?.content?.trim() || 'Session completed.';
}

export async function updateLearnerProfileFromSession(
  _apiKey: string,
  _model: string,
  profile: LearnerProfile,
  session: Session,
  _uiLanguage: 'de' | 'es'
): Promise<Partial<LearnerProfile>> {
  // This could be expanded to extract patterns, but for now we'll do basic updates
  // In a more advanced version, we'd make an LLM call to analyze patterns

  const allCorrections = session.messages
    .flatMap(m => m.corrections || [])
    .map(c => c.category);

  const errorCounts: Record<string, number> = {};
  for (const cat of allCorrections) {
    errorCounts[cat] = (errorCounts[cat] || 0) + 1;
  }

  const newWords = session.messages
    .flatMap(m => m.newWords || [])
    .map(w => w.word.toLowerCase());

  return {
    knownWords: [...new Set([...profile.knownWords, ...newWords])].slice(-500),
    // Recurring errors would be updated via addRecurringError in db.ts
  };
}

// Tutor service class that wraps the functions
export const tutorService = {
  async sendMessage(text: string, sessionId?: string): Promise<TutorResponse> {
    const { db, getSettings, getApiKey } = await import('../store/db');
    const settings = await getSettings();
    const apiKey = await getApiKey();
    const profile = await db.profile.get('main');

    if (!apiKey) {
      throw new Error('No API key configured');
    }

    if (!profile) {
      throw new Error('No profile found');
    }

    // Get session if provided
    let currentSession: Session | null = null;
    if (sessionId) {
      const s = await db.sessions.get(sessionId);
      currentSession = s || null;
    }

    // Build messages from session or create new
    let messages: Message[] = [];
    if (currentSession) {
      messages = currentSession.messages;
    }

    // Add user message
    messages.push({
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: Date.now(),
    });

    const defaultSession: Session = {
      id: '',
      topic: 'everyday',
      status: 'in_progress',
      startedAt: Date.now(),
      endedAt: null,
      messages: [],
      levelAtStart: profile.estimatedLevel,
      levelAtEnd: null,
      currentLevel: profile.estimatedLevel,
      summary: '',
      correctionsCount: 0,
      newWordsCount: 0,
    };

    const response = await getTutorReply(
      apiKey,
      settings.model,
      profile,
      currentSession || defaultSession,
      messages,
      settings.correctionLanguage,
      settings.spanishVariant,
      settings.uiLanguage
    );

    return response;
  },

  async startLevelTest(): Promise<TutorResponse> {
    const { getSettings, getApiKey } = await import('../store/db');
    const settings = await getSettings();
    const apiKey = await getApiKey();

    if (!apiKey) {
      throw new Error('No API key configured');
    }

    // Initial greeting for level test
    const greetingPrompt = `Start a Spanish placement test for a ${settings.uiLanguage === 'de' ? 'German' : 'English'}-speaking learner.
Begin with a warm, simple greeting in Spanish and ask an open A1-level question.
Use ${settings.spanishVariant === 'es-MX' ? 'Mexican' : 'Peninsular'} Spanish.
Keep it to 1-2 sentences + 1 question.`;

    const response = await callOpenRouterWithRetry(apiKey, settings.model, [
      { role: 'system', content: greetingPrompt },
    ], {
      temperature: 0.7,
      maxTokens: 500,
      responseFormat: 'text',
    });

    const reply = response.choices[0]?.message?.content || '¡Hola! ¿Cómo te llamas?';
    return {
      reply,
      corrections: [],
      newWords: [],
      levelSignal: { estimatedLevel: 'A1', confidence: 0.5, reasoning: 'Initial greeting' },
      nextHint: '',
    };
  },

  async estimateLevel(history: string, turns: number): Promise<{ estimatedLevel: CEFRLevel; confidence: number; justification: string }> {
    const { getSettings, getApiKey } = await import('../store/db');
    const settings = await getSettings();
    const apiKey = await getApiKey();

    if (!apiKey) {
      throw new Error('No API key configured');
    }

    const prompt = `Based on this conversation history from a Spanish level test (${turns} user turns), estimate the learner's CEFR level (A1, A2, B1, or B2).

Conversation:
${history}

Respond with ONLY a JSON object: {"level": "A1|A2|B1|B2", "confidence": 0.0-1.0, "reasoning": "brief explanation in ${settings.uiLanguage}"}`;

    const response = await callOpenRouterWithRetry(apiKey, settings.model, [
      { role: 'system', content: 'You are an expert language assessor.' },
      { role: 'user', content: prompt },
    ], {
      temperature: 0.3,
      maxTokens: 300,
      responseFormat: 'json',
    });

    try {
      const parsed = JSON.parse(response.choices[0]?.message?.content || '{"level": "A1", "confidence": 0.5, "reasoning": "Default"}');
      return {
        estimatedLevel: parsed.level,
        confidence: parsed.confidence,
        justification: parsed.reasoning,
      };
    } catch {
      return { estimatedLevel: 'A1', confidence: 0.5, justification: 'Parse error, defaulting to A1' };
    }
  },

  async generateSessionSummary(messages: any[], profile: any): Promise<string> {
    const { getSettings, getApiKey } = await import('../store/db');
    const settings = await getSettings();
    const apiKey = await getApiKey();

    if (!apiKey) {
      throw new Error('No API key configured');
    }

    return generateSessionSummary(apiKey, settings.model, messages, profile, settings.uiLanguage);
  },
};