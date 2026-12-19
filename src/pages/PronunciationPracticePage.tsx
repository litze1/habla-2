import { useState, useEffect } from 'react';
import { Volume2, Mic, ArrowLeft } from 'lucide-react';
import { useSpeechInput, useSpeechOutput } from '../hooks/useSpeech';
import { useSettings } from '../hooks/useSettings';
import { t } from '../i18n';
import type { UILanguage } from '../types';

interface PronunciationPracticePageProps {
  locale: UILanguage;
  onBack: () => void;
}

const PRACTICE_PHRASES = [
  { id: 'pp1', spanish: 'Hola, ¿cómo estás hoy?', german: 'Hallo, wie geht es dir heute?' },
  { id: 'pp2', spanish: 'Me gustaría pedir un café con leche, por favor.', german: 'Ich hätte gerne einen Milchkaffee, bitte.' },
  { id: 'pp3', spanish: '¿Dónde está la estación de tren más cercana?', german: 'Wo ist der nächste Bahnhof?' },
  { id: 'pp4', spanish: 'Estoy aprendiendo español para viajar a España.', german: 'Ich lerne Spanisch, um nach Spanien zu reisen.' },
  { id: 'pp5', spanish: 'Muchas gracias por tu ayuda y paciencia.', german: 'Vielen Dank für deine Hilfe und Geduld.' },
];

export function PronunciationPracticePage({ locale, onBack }: PronunciationPracticePageProps) {
  const { settings } = useSettings();
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [recordedAttempts, setRecordedAttempts] = useState<Array<{ transcript: string; score: number }>>([]);

  const currentPhrase = PRACTICE_PHRASES[phraseIndex];
  const speechInput = useSpeechInput(settings.spanishVariant, { debug: true });
  const speechOutput = useSpeechOutput();

  // Evaluate similarity between target and transcript
  const evaluatePronunciation = (target: string, spoken: string) => {
    const cleanTarget = target.toLowerCase().replace(/[¿¡?!.,]/g, '').trim();
    const cleanSpoken = spoken.toLowerCase().replace(/[¿¡?!.,]/g, '').trim();

    if (!cleanSpoken) return 0;

    const targetWords = cleanTarget.split(/\s+/);
    const spokenWords = cleanSpoken.split(/\s+/);

    let matches = 0;
    for (const w of spokenWords) {
      if (targetWords.includes(w)) matches++;
    }

    const score = Math.min(100, Math.round((matches / targetWords.length) * 100));
    return score;
  };

  useEffect(() => {
    if (!speechInput.listening && speechInput.fullTranscript) {
      const score = evaluatePronunciation(currentPhrase.spanish, speechInput.fullTranscript);
      setRecordedAttempts(prev => [...prev, { transcript: speechInput.fullTranscript, score }]);
    }
  }, [speechInput.listening, speechInput.fullTranscript, currentPhrase.spanish]);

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
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">
          {locale === 'de' ? 'Aussprache-Training' : 'Práctica de Pronunciación'}
        </h2>
      </div>

      {/* Phrase Card */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-6 shadow-sm mb-6">
        <div className="flex justify-between items-start mb-4">
          <span className="text-xs font-semibold px-2.5 py-1 bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded-full">
            {locale === 'de' ? `Satz ${phraseIndex + 1} von ${PRACTICE_PHRASES.length}` : `Frase ${phraseIndex + 1} de ${PRACTICE_PHRASES.length}`}
          </span>
          <button
            onClick={() => speechOutput.speak(currentPhrase.spanish, { messageId: currentPhrase.id })}
            className="p-2.5 bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 rounded-full hover:bg-primary-100 dark:hover:bg-primary-900/50 transition-colors"
            title="Anhören"
          >
            <Volume2 className="w-5 h-5" />
          </button>
        </div>

        <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
          {currentPhrase.spanish}
        </h3>
        <p className="text-gray-600 dark:text-gray-400 text-sm mb-6">
          {currentPhrase.german}
        </p>

        {/* Record Button */}
        <div className="flex flex-col items-center justify-center py-6">
          <button
            onClick={() => {
              if (speechInput.listening) {
                speechInput.stop();
              } else {
                speechInput.start();
              }
            }}
            className={`w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-lg ${
              speechInput.listening
                ? 'bg-red-500 text-white animate-pulse scale-105'
                : 'bg-primary-600 hover:bg-primary-700 text-white'
            }`}
          >
            <Mic className="w-8 h-8" />
          </button>
          <span className="text-xs text-gray-500 dark:text-gray-400 mt-3 font-medium">
            {speechInput.listening
              ? (locale === 'de' ? 'Höre zu... Sprich jetzt!' : 'Escuchando... ¡Habla ahora!')
              : (locale === 'de' ? 'Tippen zum Sprechen' : 'Toca para hablar')}
          </span>
        </div>

        {/* Live transcript feedback */}
        {speechInput.fullTranscript && (
          <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-900/50 rounded-xl">
            <p className="text-xs font-semibold text-gray-500 mb-1">
              {locale === 'de' ? 'Deine Aufnahme:' : 'Tu grabación:'}
            </p>
            <p className="text-lg font-medium text-gray-800 dark:text-gray-200">
              "{speechInput.fullTranscript}"
            </p>
            {recordedAttempts.length > 0 && (
              <div className="mt-3 flex items-center justify-between border-t border-gray-200 dark:border-gray-700 pt-3">
                <span className="text-sm font-medium text-gray-600 dark:text-gray-450">
                  {locale === 'de' ? 'Übereinstimmung:' : 'Precisión:'}
                </span>
                <span className={`text-sm font-bold px-2.5 py-0.5 rounded-full ${
                  recordedAttempts[recordedAttempts.length - 1].score >= 70
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                }`}>
                  {recordedAttempts[recordedAttempts.length - 1].score}%
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex justify-between">
        <button
          onClick={() => {
            setPhraseIndex(prev => (prev > 0 ? prev - 1 : PRACTICE_PHRASES.length - 1));
            speechInput.clearTranscript();
            setRecordedAttempts([]);
          }}
          className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
        >
          {locale === 'de' ? 'Vorherige Phrase' : 'Frase anterior'}
        </button>
        <button
          onClick={() => {
            setPhraseIndex(prev => (prev < PRACTICE_PHRASES.length - 1 ? prev + 1 : 0));
            speechInput.clearTranscript();
            setRecordedAttempts([]);
          }}
          className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-sm font-medium transition-colors"
        >
          {locale === 'de' ? 'Nächste Phrase' : 'Siguente frase'}
        </button>
      </div>
    </div>
  );
}
