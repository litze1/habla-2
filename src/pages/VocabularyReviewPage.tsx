import { useState, useEffect, useCallback } from 'react';
import { Volume2, ArrowLeft, Award } from 'lucide-react';
import { getVocabulary, updateVocabularyItem, getDueForReview } from '../store/db';
import { calculateSM2 } from '../services/srs';
import { useSpeechOutput } from '../hooks/useSpeech';
import type { NewWord, UILanguage } from '../types';
import { t } from '../i18n';

interface VocabularyReviewPageProps {
  locale: UILanguage;
  onBack: () => void;
  setCurrentPage: (page: string) => void;
}

export function VocabularyReviewPage({ locale, onBack, setCurrentPage }: VocabularyReviewPageProps) {
  const [vocabulary, setVocabulary] = useState<NewWord[]>([]);
  const [dueWords, setDueWords] = useState<NewWord[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [mode, setMode] = useState<'due' | 'all'>('due');
  const [loading, setLoading] = useState(true);
  const { speak } = useSpeechOutput();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const all = await getVocabulary();
      const due = await getDueForReview();
      setVocabulary(all);
      setDueWords(due.length > 0 ? due : all); // Fallback to all if none strictly due
    } catch (error) {
      console.error('Failed to load vocabulary:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentList = mode === 'due' ? dueWords : vocabulary;
  const currentWord = currentList[currentIndex];

  const handleRating = async (quality: number) => {
    if (!currentWord) return;

    const repetition = currentWord.repetition || 0;
    const interval = currentWord.interval || 0;
    const easeFactor = currentWord.easeFactor || 2.5;

    const srsResult = calculateSM2(quality, repetition, interval, easeFactor);
    const newStatus = srsResult.repetition >= 3 ? 'known' : 'learning';

    await updateVocabularyItem(currentWord.id, {
      reviewCount: currentWord.reviewCount + 1,
      lastReviewed: Date.now(),
      nextReview: srsResult.nextReview,
      interval: srsResult.interval,
      repetition: srsResult.repetition,
      easeFactor: srsResult.easeFactor,
      status: newStatus,
    });

    setShowAnswer(false);
    if (currentIndex < currentList.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      // Finished session
      setCurrentIndex(0);
      loadData();
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-primary-500 border-t-transparent" />
      </div>
    );
  }

  if (currentList.length === 0) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 text-center">
        <div className="w-16 h-16 bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-full flex items-center justify-center mx-auto mb-4">
          <Award className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
          {locale === 'de' ? 'Keine Vokabeln fällig!' : '¡No hay vocabulario pendiente!'}
        </h2>
        <p className="text-gray-600 dark:text-gray-400 mb-6">
          {locale === 'de'
            ? 'Du hast alle Vokabeln erfolgreich gelernt. Starte eine Chat-Session, um neue Wörter zu sammeln.'
            : 'Has repasado todo tu vocabulario. Inicia una sesión de chat para aprender nuevas palabras.'}
        </p>
        <div className="flex flex-col gap-3">
          <button
            onClick={onBack}
            className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-xl transition-colors"
          >
            {t(locale, 'home.title')}
          </button>
          <button
            onClick={() => setCurrentPage('vocabularyImport')}
            className="px-6 py-2.5 border-2 border-primary-600 text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20 font-medium rounded-xl transition-colors"
          >
            {locale === 'de' ? 'Vokabeln importieren' : 'Importar vocabulario'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg flex items-center gap-2"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>{t(locale, 'common.back') || 'Zurück'}</span>
        </button>
        <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl">
          <button
            onClick={() => { setMode('due'); setCurrentIndex(0); setShowAnswer(false); }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              mode === 'due' ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-primary-400 shadow-sm' : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            {locale === 'de' ? 'Fällig' : 'Pendientes'} ({dueWords.length})
          </button>
          <button
            onClick={() => { setMode('all'); setCurrentIndex(0); setShowAnswer(false); }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              mode === 'all' ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-primary-400 shadow-sm' : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            {locale === 'de' ? 'Alle' : 'Todas'} ({vocabulary.length})
          </button>
        </div>
      </div>

      {/* Progress */}
      <div className="mb-6">
        <div className="flex justify-between text-xs text-gray-500 mb-1.5">
          <span>{locale === 'de' ? 'Karte' : 'Tarjeta'} {currentIndex + 1} / {currentList.length}</span>
          <span>{Math.round(((currentIndex + 1) / currentList.length) * 100)}%</span>
        </div>
        <div className="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
          <div
            className="bg-primary-600 h-full transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / currentList.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Flashcard */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-8 shadow-sm text-center mb-6 min-h-[280px] flex flex-col justify-between">
        <div>
          <span className="inline-block px-2.5 py-1 text-xs font-semibold bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded-full mb-4">
            {currentWord.level} · {currentWord.status}
          </span>
          <h3 className="text-3xl font-bold text-gray-900 dark:text-white mb-3 flex items-center justify-center gap-3">
            {currentWord.word}
            <button
              onClick={() => speak(currentWord.word, { messageId: currentWord.id })}
              className="p-2 text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/30 rounded-full transition-colors"
              aria-label="Pronounce"
            >
              <Volume2 className="w-6 h-6" />
            </button>
          </h3>
        </div>

        {showAnswer ? (
          <div className="space-y-4 animate-fadeIn">
            <div className="p-4 bg-gray-50 dark:bg-gray-900/50 rounded-xl">
              <p className="text-xl font-medium text-gray-800 dark:text-gray-200 mb-1">
                {currentWord.translation}
              </p>
              {currentWord.example && (
                <p className="text-sm text-gray-600 dark:text-gray-400 italic">
                  "{currentWord.example}"
                </p>
              )}
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowAnswer(true)}
            className="py-3 px-6 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 font-medium rounded-xl transition-colors"
          >
            {locale === 'de' ? 'Antwort anzeigen' : 'Mostrar respuesta'}
          </button>
        )}
      </div>

      {/* Rating Buttons (SM-2) */}
      {showAnswer && (
        <div className="grid grid-cols-4 gap-3 animate-fadeIn">
          <button
            onClick={() => handleRating(1)}
            className="py-3 px-2 bg-red-100 hover:bg-red-200 dark:bg-red-900/30 dark:hover:bg-red-900/50 text-red-700 dark:text-red-300 font-medium rounded-xl text-xs sm:text-sm transition-colors flex flex-col items-center gap-1"
          >
            <span>❌ {locale === 'de' ? 'Nochmal' : 'Repetir'}</span>
            <span className="text-[10px] opacity-75">1 Tag</span>
          </button>
          <button
            onClick={() => handleRating(3)}
            className="py-3 px-2 bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/30 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-300 font-medium rounded-xl text-xs sm:text-sm transition-colors flex flex-col items-center gap-1"
          >
            <span>⚠️ {locale === 'de' ? 'Schwer' : 'Difícil'}</span>
            <span className="text-[10px] opacity-75">3 Tage</span>
          </button>
          <button
            onClick={() => handleRating(4)}
            className="py-3 px-2 bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-medium rounded-xl text-xs sm:text-sm transition-colors flex flex-col items-center gap-1"
          >
            <span>👍 {locale === 'de' ? 'Gut' : 'Bien'}</span>
            <span className="text-[10px] opacity-75">6 Tage</span>
          </button>
          <button
            onClick={() => handleRating(5)}
            className="py-3 px-2 bg-green-100 hover:bg-green-200 dark:bg-green-900/30 dark:hover:bg-green-900/50 text-green-700 dark:text-green-300 font-medium rounded-xl text-xs sm:text-sm transition-colors flex flex-col items-center gap-1"
          >
            <span>⭐ {locale === 'de' ? 'Einfach' : 'Fácil'}</span>
            <span className="text-[10px] opacity-75">10+ Tage</span>
          </button>
        </div>
      )}
    </div>
  );
}
