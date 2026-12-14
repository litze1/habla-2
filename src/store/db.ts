// IndexedDB database using Dexie
import Dexie, { type Table } from 'dexie';
import type {
  UserSettings,
  Session,
  Message,
  NewWord,
  LearnerProfile,
  LevelHistoryEntry,
  RecurringError,
  Correction,
} from '../types';

export class HablaDB extends Dexie {
  settings!: Table<UserSettings>;
  sessions!: Table<Session>;
  messages!: Table<Message>;
  vocabulary!: Table<NewWord>;
  profile!: Table<LearnerProfile>;
  levelHistory!: Table<LevelHistoryEntry>;
  recurringErrors!: Table<RecurringError>;

  constructor() {
    super('HablaDB');
    this.version(1).stores({
      settings: 'id',
      sessions: 'id, topic, status, startedAt, endedAt',
      messages: 'id, sessionId, role, timestamp',
      vocabulary: 'id, word, level, status, nextReview',
      profile: 'id',
      levelHistory: 'id, date, level',
      recurringErrors: 'id, category, pattern',
    });
  }
}

export const db = new HablaDB();

// Default settings
export const defaultSettings: UserSettings = {
  id: 'main',
  openRouterApiKey: '',
  apiKey: '',
  model: 'openrouter/free',
  uiLanguage: 'de',
  correctionLanguage: 'de',
  spanishVariant: 'es-MX',
  ttsVoice: '',
  ttsSpeed: 0.9,
  ttsAutoPlay: true,
  sttAutoStop: true,
  levelOverride: null,
  theme: 'system',
  onboardingComplete: false,
  speechDebugLog: false,
};

// Pure helper: resolves the canonical API key from settings (prefers openRouterApiKey, falls back to apiKey)
export function resolveApiKey(settings: UserSettings): string {
  return (settings.openRouterApiKey || settings.apiKey || '').trim();
}

// Pure helper: normalizes settings by syncing both key fields to the same trimmed value
export function normalizeSettings(settings: Partial<UserSettings>): Partial<UserSettings> {
  const normalized = { ...settings };
  if ('openRouterApiKey' in normalized || 'apiKey' in normalized) {
    const key = resolveApiKey({ ...defaultSettings, ...normalized } as UserSettings);
    normalized.openRouterApiKey = key;
    normalized.apiKey = key;
  }
  return normalized;
}

// Settings helpers
export async function getSettings(): Promise<UserSettings> {
  let settings = await db.settings.get('main');
  if (!settings) {
    settings = { ...defaultSettings, id: 'main' };
    await db.settings.put(settings);
  }
  return settings;
}

export async function saveSettings(settings: Partial<UserSettings>): Promise<UserSettings> {
  const current = await getSettings();
  const normalized = normalizeSettings(settings);
  const updated = { ...current, ...normalized, id: 'main' };
  await db.settings.put(updated);
  return updated;
}

// Single source of truth for API key: reads from canonical settings, returns trimmed key
export async function getApiKey(): Promise<string> {
  const settings = await getSettings();
  return resolveApiKey(settings);
}

// Profile helpers
export async function getProfile(): Promise<LearnerProfile> {
  let profile = await db.profile.get('main');
  if (!profile) {
    const now = Date.now();
    profile = {
      id: 'main',
      estimatedLevel: 'A1',
      levelHistory: [],
      recurringErrors: [],
      knownWords: [],
      interests: [],
      personalFacts: [],
      totalSessions: 0,
      totalMinutes: 0,
      streak: 0,
      lastSessionDate: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.profile.put(profile);
  }
  return profile;
}

export async function updateProfile(updates: Partial<LearnerProfile>): Promise<LearnerProfile> {
  const profile = await getProfile();
  const updated = { ...profile, ...updates, updatedAt: Date.now() };
  await db.profile.put(updated);
  return updated;
}

// Session helpers
export async function createSession(topic: Session['topic'], levelAtStart: Session['levelAtStart']): Promise<Session> {
  const now = Date.now();
  const session: Session = {
    id: crypto.randomUUID(),
    topic,
    status: 'in_progress',
    messages: [],
    startedAt: now,
    endedAt: null,
    levelAtStart,
    levelAtEnd: null,
    currentLevel: levelAtStart,
    summary: '',
    correctionsCount: 0,
    newWordsCount: 0,
  };
  await db.sessions.put(session);
  return session;
}

export async function getSession(id: string): Promise<Session | undefined> {
  return db.sessions.get(id);
}

export async function getAllSessions(): Promise<Session[]> {
  return db.sessions.orderBy('startedAt').reverse().toArray();
}

export async function updateSession(session: Session): Promise<void> {
  await db.sessions.put(session);
}

export async function endSession(sessionId: string, summary: string, levelAtEnd: Session['levelAtEnd']): Promise<void> {
  const session = await getSession(sessionId);
  if (session) {
    session.status = 'completed';
    session.endedAt = Date.now();
    session.summary = summary;
    session.levelAtEnd = levelAtEnd;
    session.correctionsCount = session.messages.filter(m => m.corrections && m.corrections.length > 0).length;
    session.newWordsCount = session.messages.filter(m => m.newWords && m.newWords.length > 0).reduce((sum, m) => sum + (m.newWords?.length || 0), 0);
    await db.sessions.put(session);

    // Update profile stats
    const profile = await getProfile();
    const durationMinutes = Math.round((session.endedAt - session.startedAt) / 60000);
    await updateProfile({
      totalSessions: profile.totalSessions + 1,
      totalMinutes: profile.totalMinutes + durationMinutes,
      lastSessionDate: session.endedAt,
      estimatedLevel: levelAtEnd || profile.estimatedLevel,
    });
  }
}

export async function addMessage(sessionId: string, message: Message): Promise<void> {
  await db.messages.put(message);

  // Update session message count
  const session = await getSession(sessionId);
  if (session) {
    session.messages.push(message);
    await db.sessions.put(session);
  }
}

export async function getSessionMessages(sessionId: string): Promise<Message[]> {
  return db.messages.where('sessionId').equals(sessionId).sortBy('timestamp');
}

// Corrections helpers
export async function getCorrections(): Promise<Correction[]> {
  // Get all messages and extract corrections
  const allMessages = await db.messages.toArray();
  const allCorrections: Correction[] = [];
  for (const message of allMessages) {
    if (message.corrections && message.corrections.length > 0) {
      allCorrections.push(...message.corrections);
    }
  }
  // Sort by timestamp descending
  return allCorrections.sort((a, b) => b.timestamp - a.timestamp);
}

// Vocabulary helpers
export async function addVocabulary(word: NewWord): Promise<void> {
  // Check if word already exists
  const existing = await db.vocabulary.where('word').equalsIgnoreCase(word.word).first();
  if (existing) {
    // Update existing
    await db.vocabulary.update(existing.id, {
      ...word,
      reviewCount: existing.reviewCount + 1,
      lastReviewed: Date.now(),
    });
  } else {
    await db.vocabulary.put(word);
  }
}

export async function getVocabulary(status?: NewWord['status']): Promise<NewWord[]> {
  let query = db.vocabulary.orderBy('timestamp').reverse();
  if (status) {
    query = query.filter(w => w.status === status);
  }
  return query.toArray();
}

export async function updateVocabularyStatus(id: string, status: NewWord['status']): Promise<void> {
  await db.vocabulary.update(id, { status });
}

export async function updateVocabularyItem(id: string, updates: Partial<NewWord>): Promise<void> {
  await db.vocabulary.update(id, updates);
}

export async function getDueForReview(): Promise<NewWord[]> {
  const now = Date.now();
  return db.vocabulary.where('nextReview').belowOrEqual(now).toArray();
}

// Level history
export async function addLevelHistoryEntry(entry: Omit<LevelHistoryEntry, 'id'>): Promise<void> {
  await db.levelHistory.put(entry as LevelHistoryEntry);
}

export async function getLevelHistory(): Promise<LevelHistoryEntry[]> {
  return db.levelHistory.orderBy('date').toArray();
}

// Recurring errors
export async function addRecurringError(error: Omit<RecurringError, 'id'>): Promise<void> {
  const existing = await db.recurringErrors
    .where('category')
    .equals(error.category)
    .and(e => e.pattern === error.pattern)
    .first();

  if (existing) {
    await db.recurringErrors.update(existing.id, {
      count: existing.count + 1,
      lastSeen: error.lastSeen,
      examples: [...existing.examples, ...error.examples].slice(-5),
    });
  } else {
    await db.recurringErrors.put({ ...error, id: crypto.randomUUID() } as RecurringError);
  }
}

export async function getRecurringErrors(): Promise<RecurringError[]> {
  return db.recurringErrors.orderBy('count').reverse().toArray();
}

// Export/Import
export async function exportAllData(): Promise<string> {
  const [settings, profile, sessions, vocabulary, levelHistory, recurringErrors] = await Promise.all([
    getSettings(),
    getProfile(),
    getAllSessions(),
    getVocabulary(),
    getLevelHistory(),
    getRecurringErrors(),
  ]);

  const exportData = {
    version: 1,
    exportedAt: Date.now(),
    settings,
    profile,
    sessions,
    vocabulary,
    levelHistory,
    recurringErrors,
  };

  return JSON.stringify(exportData, null, 2);
}

export async function importAllData(json: string): Promise<void> {
  const data = JSON.parse(json);

  if (!data.version || !data.settings || !data.profile) {
    throw new Error('Invalid import format');
  }

  await db.transaction('rw', [db.settings, db.profile, db.sessions, db.vocabulary, db.levelHistory, db.recurringErrors], async () => {
    await db.settings.clear();
    await db.profile.clear();
    await db.sessions.clear();
    await db.vocabulary.clear();
    await db.levelHistory.clear();
    await db.recurringErrors.clear();

    const normalizedSettings = normalizeSettings({ ...data.settings, id: 'main' });
    await db.settings.put(normalizedSettings as UserSettings);
    await db.profile.put({ ...data.profile, id: 'main' });

    if (data.sessions?.length) {
      await db.sessions.bulkPut(data.sessions);
    }
    if (data.vocabulary?.length) {
      await db.vocabulary.bulkPut(data.vocabulary);
    }
    if (data.levelHistory?.length) {
      await db.levelHistory.bulkPut(data.levelHistory);
    }
    if (data.recurringErrors?.length) {
      await db.recurringErrors.bulkPut(data.recurringErrors);
    }
  });
}

export async function deleteAllData(): Promise<void> {
  await db.transaction('rw', [db.settings, db.profile, db.sessions, db.messages, db.vocabulary, db.levelHistory, db.recurringErrors], async () => {
    await db.settings.clear();
    await db.profile.clear();
    await db.sessions.clear();
    await db.messages.clear();
    await db.vocabulary.clear();
    await db.levelHistory.clear();
    await db.recurringErrors.clear();
  });

  // Recreate default settings
  await db.settings.put({ ...defaultSettings, id: 'main' });
  const now = Date.now();
  await db.profile.put({
    id: 'main',
    estimatedLevel: 'A1',
    levelHistory: [],
    recurringErrors: [],
    knownWords: [],
    interests: [],
    personalFacts: [],
    totalSessions: 0,
    totalMinutes: 0,
    streak: 0,
    lastSessionDate: null,
    createdAt: now,
    updatedAt: now,
  });
}