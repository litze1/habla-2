// Store Hook - Wrapper around Dexie database
import { useCallback, useEffect } from 'react';
import {
  db,
  getSettings,
  saveSettings,
  getProfile,
  updateProfile,
  createSession,
  getSession,
  getAllSessions,
  updateSession,
  endSession,
  addMessage,
  getSessionMessages,
  addVocabulary,
  getVocabulary,
  updateVocabularyStatus,
  updateVocabularyItem,
  getDueForReview,
  addLevelHistoryEntry,
  getLevelHistory,
  addRecurringError,
  getRecurringErrors,
  getCorrections,
  exportAllData,
  importAllData,
  deleteAllData,
} from '../store/db';
import type { UserSettings, Session, Message, NewWord, LearnerProfile, LevelHistoryEntry, RecurringError, Correction } from '../types';

interface UseStoreReturn {
  // Settings
  getSettings: () => Promise<UserSettings>;
  updateSetting: <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => Promise<void>;
  saveSettings: (settings: Partial<UserSettings>) => Promise<UserSettings>;

  // Profile
  getProfile: () => Promise<LearnerProfile>;
  updateProfile: (updates: Partial<LearnerProfile>) => Promise<LearnerProfile>;

  // Sessions
  getSessions: () => Promise<Session[]>;
  getSession: (id: string) => Promise<Session | undefined>;
  createSession: (topic: Session['topic'], levelAtStart: Session['levelAtStart']) => Promise<Session>;
  updateSession: (session: Session) => Promise<void>;
  endSession: (sessionId: string, summary: string, levelAtEnd: Session['levelAtEnd']) => Promise<void>;
  addMessage: (sessionId: string, message: Message) => Promise<void>;
  getSessionMessages: (sessionId: string) => Promise<Message[]>;

  // Vocabulary
  getVocabulary: (status?: NewWord['status']) => Promise<NewWord[]>;
  addVocabulary: (word: NewWord) => Promise<void>;
  updateVocabularyStatus: (id: string, status: NewWord['status']) => Promise<void>;
  updateVocabularyItem: (id: string, updates: Partial<NewWord>) => Promise<void>;
  getDueForReview: () => Promise<NewWord[]>;

  // Level History
  getLevelHistory: () => Promise<LevelHistoryEntry[]>;
  addLevelHistoryEntry: (entry: Omit<LevelHistoryEntry, 'id'>) => Promise<void>;

  // Recurring Errors
  getRecurringErrors: () => Promise<RecurringError[]>;
  addRecurringError: (error: Omit<RecurringError, 'id'>) => Promise<void>;

  // Corrections
  getCorrections: () => Promise<Correction[]>;

  // Data Management
  exportAllData: () => Promise<string>;
  importAllData: (json: string) => Promise<void>;
  deleteAllData: () => Promise<void>;
}

export function useStore(): UseStoreReturn {
  useEffect(() => {
    db.open().catch(console.error);
  }, []);

  // Settings
  const getSettingsHook = useCallback(async () => {
    return getSettings();
  }, []);

  const updateSetting = useCallback(async <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
    await saveSettings({ [key]: value } as Partial<UserSettings>);
  }, []);

  const saveSettingsHook = useCallback(async (settings: Partial<UserSettings>) => {
    return saveSettings(settings);
  }, []);

  // Profile
  const getProfileHook = useCallback(async () => {
    return getProfile();
  }, []);

  const updateProfileHook = useCallback(async (updates: Partial<LearnerProfile>) => {
    return updateProfile(updates);
  }, []);

  // Sessions
  const getSessions = useCallback(async () => {
    return getAllSessions();
  }, []);

  const getSessionHook = useCallback(async (id: string) => {
    return getSession(id);
  }, []);

  const createSessionHook = useCallback(async (topic: Session['topic'], levelAtStart: Session['levelAtStart']) => {
    return createSession(topic, levelAtStart);
  }, []);

  const updateSessionHook = useCallback(async (session: Session) => {
    return updateSession(session);
  }, []);

  const endSessionHook = useCallback(async (sessionId: string, summary: string, levelAtEnd: Session['levelAtEnd']) => {
    return endSession(sessionId, summary, levelAtEnd);
  }, []);

  const addMessageHook = useCallback(async (sessionId: string, message: Message) => {
    return addMessage(sessionId, message);
  }, []);

  const getSessionMessagesHook = useCallback(async (sessionId: string) => {
    return getSessionMessages(sessionId);
  }, []);

  // Vocabulary
  const getVocabularyHook = useCallback(async (status?: NewWord['status']) => {
    return getVocabulary(status);
  }, []);

  const addVocabularyHook = useCallback(async (word: NewWord) => {
    return addVocabulary(word);
  }, []);

  const updateVocabularyStatusHook = useCallback(async (id: string, status: NewWord['status']) => {
    return updateVocabularyStatus(id, status);
  }, []);

  const updateVocabularyItemHook = useCallback(async (id: string, updates: Partial<NewWord>) => {
    return updateVocabularyItem(id, updates);
  }, []);

  const getDueForReviewHook = useCallback(async () => {
    return getDueForReview();
  }, []);

  // Level History
  const getLevelHistoryHook = useCallback(async () => {
    return getLevelHistory();
  }, []);

  const addLevelHistoryEntryHook = useCallback(async (entry: Omit<LevelHistoryEntry, 'id'>) => {
    return addLevelHistoryEntry(entry);
  }, []);

  // Recurring Errors
  const getRecurringErrorsHook = useCallback(async () => {
    return getRecurringErrors();
  }, []);

  const addRecurringErrorHook = useCallback(async (error: Omit<RecurringError, 'id'>) => {
    return addRecurringError(error);
  }, []);

  // Corrections
  const getCorrectionsHook = useCallback(async () => {
    return getCorrections();
  }, []);

  // Data Management
  const exportAllDataHook = useCallback(async () => {
    return exportAllData();
  }, []);

  const importAllDataHook = useCallback(async (json: string) => {
    return importAllData(json);
  }, []);

  const deleteAllDataHook = useCallback(async () => {
    return deleteAllData();
  }, []);

  return {
    getSettings: getSettingsHook,
    updateSetting,
    saveSettings: saveSettingsHook,
    getProfile: getProfileHook,
    updateProfile: updateProfileHook,
    getSessions,
    getSession: getSessionHook,
    createSession: createSessionHook,
    updateSession: updateSessionHook,
    endSession: endSessionHook,
    addMessage: addMessageHook,
    getSessionMessages: getSessionMessagesHook,
    getVocabulary: getVocabularyHook,
    addVocabulary: addVocabularyHook,
    updateVocabularyStatus: updateVocabularyStatusHook,
    updateVocabularyItem: updateVocabularyItemHook,
    getDueForReview: getDueForReviewHook,
    getLevelHistory: getLevelHistoryHook,
    addLevelHistoryEntry: addLevelHistoryEntryHook,
    getRecurringErrors: getRecurringErrorsHook,
    addRecurringError: addRecurringErrorHook,
    getCorrections: getCorrectionsHook,
    exportAllData: exportAllDataHook,
    importAllData: importAllDataHook,
    deleteAllData: deleteAllDataHook,
  };
}