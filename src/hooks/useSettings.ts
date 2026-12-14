// Settings hook
import { useState, useEffect, useCallback } from 'react';
import { getSettings, saveSettings, defaultSettings } from '../store/db';
import { testConnection } from '../services/openrouter';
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
      const updated = await saveSettings(updates);
      setSettings(updated);
      return updated;
    } catch (error) {
      console.error('Failed to save settings:', error);
      throw error;
    }
  }, []);

  const updateSetting = useCallback(async <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
    try {
      const updated = await saveSettings({ [key]: value } as Partial<UserSettings>);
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

  const testApiConnection = useCallback(async (apiKey: string) => {
    if (!apiKey.trim()) return false;
    try {
      return await testConnection(apiKey, settings.model);
    } catch (error) {
      console.error('Connection test failed:', error);
      return false;
    }
  }, [settings.model]);

  return { settings, loading, updateSettings, updateSetting, resetSettings, testConnection: testApiConnection };
}