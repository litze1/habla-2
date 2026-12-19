import { useState } from 'react';
import { ArrowLeft, BookOpen, Volume2, Sparkles, Filter } from 'lucide-react';
import { PHRASE_LIBRARY } from '../services/phrase-library';
import type { Phrase } from '../services/phrase-library';
import { useSpeechOutput } from '../hooks/useSpeech';
import type { UILanguage, CEFRLevel } from '../types';
import { t } from '../i18n';

interface PhraseLibraryPageProps {
  locale: UILanguage;
  onBack: () => void;
  onAddWord?: (word: string, translation: string, example: string, level: CEFRLevel) => void;
}

const LEVELS: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2'];
const CATEGORIES: Array<Phrase['category'] | 'all'> = ['all', 'everyday', 'travel', 'work', 'social', 'emergency'];

const CATEGORY_LABELS: Record<UILanguage, Record<string, string>> = {
  de: {
    all: 'Alle Kategorien',
    everyday: 'Alltag',
    travel: 'Reisen',
    work: 'Arbeit & Business',
    social: 'Sozial & Kultur',
    emergency: 'Notfall & Hilfe',
  },
  es: {
    all: 'Todas las categorías',
    everyday: 'Cotidianas',
    travel: 'Viajes',
    work: 'Trabajo y Negocios',
    social: 'Social y Cultural',
    emergency: 'Emergencia y Ayuda',
  },
};

export function PhraseLibraryPage({ locale, onBack }: PhraseLibraryPageProps) {
  const [selectedLevel, setSelectedLevel] = useState<CEFRLevel | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<Phrase['category'] | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const { speak } = useSpeechOutput();

  const filteredPhrases = PHRASE_LIBRARY.filter(phrase => {
    const matchesLevel = selectedLevel === 'all' || phrase.level === selectedLevel;
    const matchesCategory = selectedCategory === 'all' || phrase.category === selectedCategory;
    const matchesSearch =
      phrase.spanish.toLowerCase().includes(searchQuery.toLowerCase()) ||
      phrase.translation.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (phrase.grammarNote && phrase.grammarNote.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesLevel && matchesCategory && matchesSearch;
  });

  const handleSaveToVocab = async (phrase: Phrase) => {
    try {
      const { addVocabulary } = await import('../store/db');
      await addVocabulary({
        id: crypto.randomUUID(),
        word: phrase.spanish,
        translation: phrase.translation,
        example: phrase.example || '',
        level: phrase.level,
        timestamp: Date.now(),
        status: 'new',
        reviewCount: 0,
        lastReviewed: null,
        nextReview: Date.now(),
        interval: 0,
        repetition: 0,
        easeFactor: 2.5,
      });
      setAddedIds(prev => new Set(prev).add(phrase.id));
    } catch (error) {
      console.error('Failed to save phrase to vocabulary:', error);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg flex items-center gap-2"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>{t(locale, 'common.back') || 'Zurück'}</span>
        </button>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-primary-600" />
          {locale === 'de' ? 'Phrasen-Bibliothek' : 'Biblioteca de Frases'}
        </h2>
      </div>

      {/* Search & Filters */}
      <div className="space-y-4 mb-6">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder={locale === 'de' ? 'Phrasen oder Übersetzungen suchen...' : 'Buscar frases o traducciones...'}
            className="w-full px-4 py-3 pl-10 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <Filter className="w-5 h-5 text-gray-400 absolute left-3 top-3.5" />
        </div>

        {/* Level Filter Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedLevel('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              selectedLevel === 'all'
                ? 'bg-primary-600 text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
          >
            {locale === 'de' ? 'Alle Level' : 'Todos los niveles'}
          </button>
          {LEVELS.map(level => (
            <button
              key={level}
              onClick={() => setSelectedLevel(level)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                selectedLevel === level
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              Level {level}
            </button>
          ))}
        </div>

        {/* Category Filter Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-secondary-600 text-white dark:bg-secondary-700'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              {CATEGORY_LABELS[locale][cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Phrase List */}
      <div className="space-y-4">
        {filteredPhrases.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl">
            <p className="text-gray-500 dark:text-gray-400">
              {locale === 'de' ? 'Keine Phrasen gefunden.' : 'No se encontraron frases.'}
            </p>
          </div>
        ) : (
          filteredPhrases.map(phrase => {
            const isAdded = addedIds.has(phrase.id);
            return (
              <div
                key={phrase.id}
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-5 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 text-xs font-semibold bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded-full">
                      {phrase.level}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                      {CATEGORY_LABELS[locale][phrase.category]}
                    </span>
                  </div>
                  <button
                    onClick={() => speak(phrase.spanish, { messageId: phrase.id })}
                    className="p-2 text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/30 rounded-full transition-colors"
                    aria-label="Pronounce"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
                    {phrase.spanish}
                  </h3>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                    {phrase.translation}
                  </p>
                </div>

                {phrase.grammarNote && (
                  <p className="text-xs text-secondary-600 dark:text-secondary-400 bg-secondary-50 dark:bg-secondary-900/20 p-2.5 rounded-xl">
                    💡 {phrase.grammarNote}
                  </p>
                )}

                {phrase.example && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                    "{phrase.example}"
                  </p>
                )}

                <div className="pt-2 border-t border-gray-100 dark:border-gray-700/50 flex justify-end">
                  <button
                    onClick={() => handleSaveToVocab(phrase)}
                    disabled={isAdded}
                    className={`px-4 py-2 text-xs font-medium rounded-xl flex items-center gap-1.5 transition-colors ${
                      isAdded
                        ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 cursor-default'
                        : 'bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 hover:bg-primary-100 dark:hover:bg-primary-900/50'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    {isAdded
                      ? locale === 'de' ? 'Zu Vokabeln hinzugefügt' : 'Añadido a vocabulario'
                      : locale === 'de' ? 'Zu Vokabeln hinzufügen' : 'Añadir a vocabulario'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
