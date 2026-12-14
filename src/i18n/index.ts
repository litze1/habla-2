// i18n system for Habla
import { de } from './de';
import { es } from './es';

export type Locale = 'de' | 'es';

export const translations: Record<Locale, typeof de> = {
  de,
  es,
};

export const defaultLocale: Locale = 'de';

export function t(locale: Locale, key: string, params?: Record<string, string | number>): string {
  const keys = key.split('.');
  let value: any = translations[locale];

  for (const k of keys) {
    if (value && typeof value === 'object' && k in value) {
      value = value[k];
    } else {
      // Fallback to German
      value = translations.de;
      for (const fk of keys) {
        if (value && typeof value === 'object' && fk in value) {
          value = value[fk];
        } else {
          return key; // Return key if not found
        }
      }
      break;
    }
  }

  if (typeof value !== 'string') {
    return key;
  }

  // Replace parameters
  if (params) {
    return value.replace(/\{(\w+)(?:,([^}]+))?\}/g, (match, paramKey) => {
      if (paramKey in params) {
        return String(params[paramKey]);
      }
      return match;
    });
  }

  return value;
}

export function getNestedTranslation(locale: Locale, prefix: string): Record<string, string> {
  const keys = prefix.split('.');
  let value: any = translations[locale];

  for (const k of keys) {
    if (value && typeof value === 'object' && k in value) {
      value = value[k];
    } else {
      return {};
    }
  }

  if (typeof value === 'object' && value !== null) {
    return value as Record<string, string>;
  }

  return {};
}