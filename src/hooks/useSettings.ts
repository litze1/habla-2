// Settings hook
import { useState, useEffect, useCallback } from 'react';
import { getSettings, saveSettings, defaultSettings } from '../store/db';
import { testConnection, OpenRouterError, type TestConnectionResult } from '../services/openrouter';
import type { UserSettings } from '../types';

export function useSettings() {
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const s = await getSettings();
      setSettings(s);
    } catch (error) {
      console.error('Failed to load settings:', error);
      setSettings(defaultSettings);
    } finally {
      setLoading(false);
    }
  };

  const updateSettings = useCallback(async (updates: Partial<UserSettings>) => {
    try {
      // Trim API key if it's being updated
      const trimmedUpdates = { ...updates };
      if ('openRouterApiKey' in trimmedUpdates && typeof trimmedUpdates.openRouterApiKey === 'string') {
        trimmedUpdates.openRouterApiKey = trimmedUpdates.openRouterApiKey.trim();
      }
      if ('apiKey' in trimmedUpdates && typeof trimmedUpdates.apiKey === 'string') {
        trimmedUpdates.apiKey = trimmedUpdates.apiKey.trim();
      }

      const updated = await saveSettings(trimmedUpdates);
      setSettings(updated);
      return updated;
    } catch (error) {
      console.error('Failed to save settings:', error);
      throw error;
    }
  }, []);

  const updateSetting = useCallback(async <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
    try {
      // Trim API key if it's being updated
      let trimmedValue = value;
      if ((key === 'openRouterApiKey' || key === 'apiKey') && typeof value === 'string') {
        trimmedValue = value.trim() as UserSettings[K];
      }

      const updated = await saveSettings({ [key]: trimmedValue } as Partial<UserSettings>);
      setSettings(updated);
      return updated;
    } catch (error) {
      console.error('Failed to save setting:', error);
      throw error;
    }
  }, []);

  const resetSettings = useCallback(async () => {
    await saveSettings(defaultSettings);
    setSettings(defaultSettings);
  }, []);

  const testApiConnection = useCallback(async (apiKey: string): Promise<TestConnectionResult> => {
    if (!apiKey.trim()) return { success: false, error: undefined };
    try {
      return await testConnection(apiKey, settings.model);
    } catch (error) {
      console.error('Connection test failed:', error);
      if (error instanceof OpenRouterError) {
        return { success: false, error };
      }
      return { success: false, error: new OpenRouterError('Unknown error', 0, false) };
    }
  }, [settings.model]);

  return { settings, loading, updateSettings, updateSetting, resetSettings, testConnection: testApiConnection };
}