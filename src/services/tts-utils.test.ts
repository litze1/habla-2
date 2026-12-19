import { describe, it, expect } from 'vitest';
import { sanitizeText, splitTextIntoChunks } from './tts-utils';
import { getTtsErrorExplanation } from './tts-provider';

describe('sanitizeText', () => {
  it('should convert markdown links to plain text', () => {
    expect(sanitizeText('[Hola](https://example.com)')).toBe('Hola');
  });

  it('should remove markdown bold/italic', () => {
    expect(sanitizeText('**Hola**')).toBe('Hola');
    expect(sanitizeText('*Hola*')).toBe('Hola');
    expect(sanitizeText('__Hola__')).toBe('Hola');
    expect(sanitizeText('_Hola_')).toBe('Hola');
  });

  it('should remove backticks', () => {
    expect(sanitizeText('`Hola`')).toBe('Hola');
    expect(sanitizeText('```code```')).toBe('code');
  });

  it('should remove headers', () => {
    expect(sanitizeText('# Hola')).toBe('Hola');
    expect(sanitizeText('## Hola')).toBe('Hola');
  });

  it('should remove list markers and blockquotes', () => {
    expect(sanitizeText('- Hola')).toBe('Hola');
    expect(sanitizeText('* Hola')).toBe('Hola');
    expect(sanitizeText('> Hola')).toBe('Hola');
  });

  it('should remove URLs', () => {
    expect(sanitizeText('Visita https://example.com ahora')).toBe('Visita ahora');
    expect(sanitizeText('http://test.com')).toBe('');
  });

  it('should remove text in parentheses', () => {
    expect(sanitizeText('Hola (das ist ein Test)')).toBe('Hola');
    expect(sanitizeText('Hola (und) Tschüss')).toBe('Hola Tschüss');
  });

  it('should remove emojis', () => {
    expect(sanitizeText('Hola 😀 mundo')).toBe('Hola mundo');
    expect(sanitizeText('😀😁😂')).toBe('');
  });

  it('should handle complex mixed input', () => {
    const input = '**Hola** [amigo](https://test.com) (das ist ein Test) 😀';
    expect(sanitizeText(input)).toBe('Hola amigo');
  });
});

describe('splitTextIntoChunks', () => {
  it('should split long text into chunks', () => {
    const text = 'Hola. ¿Cómo estás? Bien, gracias. Y tú?';
    const chunks = splitTextIntoChunks(text, 20);
    expect(chunks.length).toBeGreaterThan(1);
    // Each chunk should not exceed max length
    chunks.forEach(chunk => {
      expect(chunk.length).toBeLessThanOrEqual(20);
    });
  });

  it('should not split short text', () => {
    const text = 'Hola.';
    const chunks = splitTextIntoChunks(text, 200);
    expect(chunks.length).toBe(1);
    expect(chunks[0]).toBe('Hola.');
  });

  it('should handle text without punctuation', () => {
    const text = 'Hola mundo';
    const chunks = splitTextIntoChunks(text, 5);
    expect(chunks.length).toBeGreaterThan(1);
  });
});

describe('getTtsErrorExplanation', () => {
  it('should return correct explanation for 429 rate limit in German', () => {
    const err = getTtsErrorExplanation(429, 'de');
    expect(err.message).toContain('429');
    expect(err.hint).toContain('50 Anfragen/Tag');
  });

  it('should return correct explanation for 429 rate limit in Spanish', () => {
    const err = getTtsErrorExplanation(429, 'es');
    expect(err.message).toContain('429');
    expect(err.hint).toContain('50');
  });

  it('should return correct explanation for 401/402 auth error', () => {
    const err = getTtsErrorExplanation(401, 'de');
    expect(err.message).toContain('API-Schlüssel');
  });

  it('should return correct explanation for server error', () => {
    const err = getTtsErrorExplanation(500, 'de');
    expect(err.message).toContain('500');
  });
});
