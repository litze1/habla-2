// Unit tests for API key resolution and settings normalization
// These are pure function tests that don't require IndexedDB

import { describe, it, expect } from 'vitest';
import { defaultSettings, resolveApiKey, normalizeSettings } from './db';

describe('resolveApiKey', () => {
  it('prefers openRouterApiKey over apiKey', () => {
    const settings = { ...defaultSettings, openRouterApiKey: 'sk-or-key1', apiKey: 'sk-or-key2' };
    expect(resolveApiKey(settings)).toBe('sk-or-key1');
  });

  it('falls back to apiKey when openRouterApiKey is empty', () => {
    const settings = { ...defaultSettings, openRouterApiKey: '', apiKey: 'sk-or-fallback' };
    expect(resolveApiKey(settings)).toBe('sk-or-fallback');
  });

  it('returns empty string when both are empty', () => {
    const settings = { ...defaultSettings, openRouterApiKey: '', apiKey: '' };
    expect(resolveApiKey(settings)).toBe('');
  });

  it('trims whitespace from the key', () => {
    const settings = { ...defaultSettings, openRouterApiKey: '  sk-or-key  ', apiKey: '' };
    expect(resolveApiKey(settings)).toBe('sk-or-key');
  });

  it('trims whitespace from apiKey fallback', () => {
    const settings = { ...defaultSettings, openRouterApiKey: '', apiKey: '  sk-or-fallback  ' };
    expect(resolveApiKey(settings)).toBe('sk-or-fallback');
  });
});

describe('normalizeSettings', () => {
  it('syncs both key fields to the same trimmed value when openRouterApiKey is provided', () => {
    const input = { openRouterApiKey: '  sk-or-new  ' };
    const result = normalizeSettings(input);
    expect(result.openRouterApiKey).toBe('sk-or-new');
    expect(result.apiKey).toBe('sk-or-new');
  });

  it('syncs both key fields when apiKey is provided', () => {
    const input = { apiKey: '  sk-or-from-alias  ' };
    const result = normalizeSettings(input);
    expect(result.openRouterApiKey).toBe('sk-or-from-alias');
    expect(result.apiKey).toBe('sk-or-from-alias');
  });

  it('prefers openRouterApiKey when both are provided', () => {
    const input = { openRouterApiKey: 'sk-or-primary', apiKey: 'sk-or-secondary' };
    const result = normalizeSettings(input);
    expect(result.openRouterApiKey).toBe('sk-or-primary');
    expect(result.apiKey).toBe('sk-or-primary');
  });

  it('does not modify keys when neither is provided', () => {
    const input = { model: 'some-model' };
    const result = normalizeSettings(input);
    expect(result.openRouterApiKey).toBeUndefined();
    expect(result.apiKey).toBeUndefined();
    expect(result.model).toBe('some-model');
  });

  it('handles empty strings by setting both to empty', () => {
    const input = { openRouterApiKey: '', apiKey: '' };
    const result = normalizeSettings(input);
    expect(result.openRouterApiKey).toBe('');
    expect(result.apiKey).toBe('');
  });
});

describe('defaultSettings', () => {
  it('has the correct default model', () => {
    expect(defaultSettings.model).toBe('openrouter/free');
  });

  it('has speechDebugLog defaulting to false', () => {
    expect((defaultSettings as any).speechDebugLog).toBe(false);
  });

  it('has both key fields empty by default', () => {
    expect(defaultSettings.openRouterApiKey).toBe('');
    expect(defaultSettings.apiKey).toBe('');
  });
});