/**
 * I18n key-coverage guard.
 *
 * Fails if any key passed to t() in src is missing from de.ts or es.ts.
 *
 * - Static keys: literal strings 'key.path' / `key.path`.
 * - Template keys: a dynamic suffix like `progress.vocab.filter.${f}` is
 *   registered with its known dynamic variants (mapped per call site).
 * - Arrays of literal keys mapped with t(locale, key) are collected too.
 *
 * Run with: npx vitest run src/i18n/key-coverage.test.ts
 * (or: npx tsx scripts/i18n-key-coverage.ts)
 */
import { describe, it, expect } from 'vitest';
import { de } from '../i18n/de';
import { es } from '../i18n/es';
import { readFileSync } from 'node:fs';
import { globSync } from 'node:fs';
import path from 'node:path';

/** Dynamic keys registered as "prefix|variant1|variant2|..." per call site. */
const dynamicKeys: Array<[string, string[]]> = [
  ['progress.vocab.filter', ['all', 'known', 'learning', 'new']],
  ['progress.vocab.status', ['new', 'learning', 'known']],
  ['levelTest.phaseIndicator', ['conversation', 'grammar', 'listening']],
  ['progress.corrections.category', [
    'verb_tense', 'ser_estar', 'gender', 'preposition',
    'vocabulary', 'grammar', 'pronunciation', 'other',
  ]],
  ['settings.theme', ['light', 'dark', 'system']],
  ['session.topics', ['everyday', 'travel', 'work', 'surprise']],
  ['help', [
    'apiKey', 'correctionLanguage', 'levelOverride', 'model',
    'spanishVariant', 'stt', 'theme', 'tts', 'uiLanguage',
  ]],
];

const dynamicPatterns = dynamicKeys.map(([prefix, variants]) =>
  new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.(.*)$`)
);

function getStaticKeys(code: string): string[] {
  // t(locale, 'some.key') and t(locale, `some.key`) — only fully literal keys.
  const keys: string[] = [];
  const re = /t\(\s*locale\s*,\s*(['"`])([^'"`]*)\1\s*[,)]|\bt\(\s*[^,]+,\s*(['"`])([^'"`]*)\3\s*[,)]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    const key = m[2] ?? m[4];
    if (key && !key.includes('${')) keys.push(key);
  }
  return keys;
}

function resolveKey(root: unknown, key: string): boolean {
  let value: any = root;
  for (const k of key.split('.')) {
    if (value && typeof value === 'object' && k in value) {
      value = value[k];
    } else {
      return false;
    }
  }
  return typeof value === 'string';
}

const isDynamic = (key: string): boolean => {
  const m = key.match(/^(.*)\.\$\{([^}]+)\}$/);
  if (!m) return false;
  const [prefix, expr] = [m[1], m[2]];
  const entry = dynamicKeys.find(([p]) => p === prefix);
  if (!entry) throw new Error(`Unknown dynamic key prefix "${prefix}" in "${key}" — add its variants to the dynamicKeys table in this test.`);
  return entry;
};

function expandDynamic(key: string): string[] | null {
  const m = key.match(/^(.*)\.\$\{([^}]+)\}$/);
  if (!m) return null;
  const [, prefix] = m;
  const entry = dynamicKeys.find(([p]) => p === prefix);
  if (!entry) return null;
  return entry[1].map((v) => `${prefix}.${v}`);
}

function collectTKeys(code: string): string[] {
  const keys: string[] = [];
  // Static t(locale, 'key') / t(locale, `key`)
  const re = /t\(\s*(?:locale|i18nLocale|currentLocale|theLocale)\s*,\s*(['"`])((?:(?!\1).)*)\1\s*[,)]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    keys.push(m[2]);
  }
  return keys;
}

/** Keys bundled in string arrays passed to .map((key) => t(locale, key)). */
function collectArrayKeyArgs(code: string): string[] {
  const keys: string[] = [];
  const re = /\[([^\]]*)\]\s*\.map\(\s*\(\s*\w+\s*(?::\s*[^)]+)?\s*,\s*\w+\s*\)\s*=>\s*\{(?:[^}]*?)t\([^)]*,\s*(['"`])([^'"`]*)\2/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    const inner = m[1];
    const literalKeys = [...inner.matchAll(/['"`]([^'"`]+)['"`]/g)].map((x) => x[1]);
    keys.push(...literalKeys);
  }
  // Also catch arrays immediately followed by .map((key) => t(locale, key)) on separate lines.
  const re2 = /\[([^\]]*)\]\s*\.map\(\s*\(\s*key\s*\)\s*=>\s*\{[^}]*t\(\s*(?:locale|i18nLocale|currentLocale|theLocale)\s*,\s*key\s*\)/gs;
  while ((m = re2.exec(code)) !== null) {
    const literalKeys = [...m[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map((x) => x[1]);
    keys.push(...literalKeys);
  }
  return keys;
}

const localeRoot = de as unknown as Record<string, unknown>;
const esRoot = es as unknown as Record<string, unknown>;

const files = globSync('src/**/*.{ts,tsx}', { ignore: ['**/*.test.*', '**/*.spec.*'] }).filter(
  (f) =>
    !f.startsWith('src/i18n/de') &&
    !f.startsWith('src/i18n/es') &&
    !f.startsWith('src/i18n/index') &&
    !f.startsWith('src/i18n/key-coverage')
);

const usedKeys = new Set<string>();
const sources: Array<{ file: string; keys: string[] }> = [];

for (const file of files) {
  const code = readFileSync(path.resolve(file), 'utf8');
  const staticKeys = collectTKeys(code);
  const arrayKeys = collectArrayKeyArgs(code);
  const all = [...staticKeys, ...arrayKeys];
  // Drop pure TS code fragments that aren't i18n calls
  const real = all.filter((k) => /^[a-zA-Z][\w]*(\.[a-zA-Z_$][\w$]*)+$/.test(k) && !k.includes('${'));
  if (real.length) sources.push({ file, keys: real });
  real.forEach((k) => usedKeys.add(k));
}

describe('i18n key coverage', () => {
  it('every de/es key used via t() exists in BOTH locales', () => {
    const problems: string[] = [];
    for (const file of sources) {
      for (const key of file.keys) {
        const expanded = expandDynamic(key) ?? [key];
        for (const k of expanded) {
          if (!resolveKey(localeRoot, k)) problems.push(`DE: missing ${k}  (${file.file})`);
          if (!resolveKey(esRoot, k)) problems.push(`ES: missing ${k}  (${file.file})`);
        }
      }
    }
    // Verify the dynamic table itself is complete: any `${var}` prefix must be registered.
    for (const file of files) {
      const code = readFileSync(path.resolve(file), 'utf8');
      const re = /t\(\s*(?:locale|i18nLocale|currentLocale|theLocale)\s*,\s*([`'])((?:(?!\1).)*\$\{[^}]+\}[^'"`]*)\1\s*[,)]/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(code)) !== null) {
        const key = m[2];
        if (!expandDynamic(key)) {
          problems.push(`Unregistered dynamic template key "${key}" in ${file.file} — add its variants to the dynamicKeys table.`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('reports how many distinct keys are covered (sanity)', () => {
    expect(usedKeys.size).toBeGreaterThan(100);
  });
});