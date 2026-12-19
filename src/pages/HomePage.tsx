// Home Page Component
import { useState } from 'react';
import { RotateCcw, MessageSquare, Sparkles, Target, Clock, CheckCircle, TrendingUp } from 'lucide-react';
import { t, type Locale } from '../i18n';
import type { Session, CEFRLevel } from '../types';

interface HomePageProps {
  locale: Locale;
  profile: { estimatedLevel: CEFRLevel; totalSessions: number; totalMinutes: number; streak: number } | null;
  activeSession: Session | null;
  onStartSession: (topic: Session['topic']) => void;
  onStartLevelTest: () => void;
  onContinueSession: (session: Session) => void;
  onNavigateToPhrases?: () => void;
}

const topics: { id: Session['topic']; label: string; icon: React.ReactNode; description: string }[] = [
  {
    id: 'everyday',
    label: 'Alltag',
    icon: <MessageSquare className="w-6 h-6" />,
    description: 'Einkaufen, Smalltalk, Freunde treffen',
  },
  {
    id: 'travel',
    label: 'Reisen',
    icon: <Target className="w-6 h-6" />,
    description: 'Hotel, Restaurant, Weg fragen, Transport',
  },
  {
    id: 'work',
    label: 'Beruf',
    icon: <Sparkles className="w-6 h-6" />,
    description: 'Meetings, E-Mails, Kollegen, Präsentationen',
  },
  {
    id: 'surprise',
    label: 'Überrasch mich',
    icon: <RotateCcw className="w-6 h-6" />,
    description: 'Zufälliges Thema für Abwechslung',
  },
];

export function HomePage({ locale, profile, activeSession, onStartSession, onStartLevelTest, onContinueSession, onNavigateToPhrases }: HomePageProps) {
  const [selectedTopic, setSelectedTopic] = useState<Session['topic']>('everyday');

  const getLevelColor = (level: CEFRLevel) => {
    switch (level) {
      case 'A1': return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300';
      case 'A2': return 'bg-lime-100 dark:bg-lime-900/30 text-lime-700 dark:text-lime-300';
      case 'B1': return 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300';
      case 'B2': return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300';
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 pb-28 space-y-6">
      {/* Welcome Section */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          {profile ? t(locale, 'home.continueSession') : t(locale, 'home.startSession')}
        </h2>
        <p className="text-gray-600 dark:text-gray-400">
          {profile
            ? `${t(locale, 'home.subtitle')} — ${t(locale, 'home.levelBadge')} ${profile.estimatedLevel}`
            : t(locale, 'home.subtitle')}
        </p>
      </div>

      {/* Streak & Stats */}
      {profile && profile.totalSessions > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-center gap-1 text-primary-600 dark:text-primary-400 mb-1">
              <TrendingUp className="w-5 h-5" />
              <span className="font-semibold">{profile.streak}</span>
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">{t(locale, 'home.stats.sessions')}</div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-center gap-1 text-primary-600 dark:text-primary-400 mb-1">
              <Clock className="w-5 h-5" />
              <span className="font-semibold">{profile.totalMinutes}</span>
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">{t(locale, 'home.stats.minutes')}</div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-center gap-1 text-primary-600 dark:text-primary-400 mb-1">
              <CheckCircle className="w-5 h-5" />
              <span className="font-semibold">{profile.totalSessions}</span>
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">{t(locale, 'home.stats.words')}</div>
          </div>
        </div>
      )}

      {/* Active Session Card */}
      {activeSession && (
        <div className="bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900/30 rounded-xl flex items-center justify-center">
                <MessageSquare className="w-6 h-6 text-primary-600 dark:text-primary-400" />
              </div>
              <div>
                <p className="font-medium text-gray-900 dark:text-white">
                  {t(locale, 'home.continueSession')}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {topics.find(t => t.id === activeSession.topic)?.label || activeSession.topic}
                </p>
              </div>
            </div>
            <button
              onClick={() => onContinueSession(activeSession)}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors"
            >
              {t(locale, 'home.continueSession')}
            </button>
          </div>
        </div>
      )}

      {/* Level Test Button */}
      {!profile || profile.totalSessions === 0 ? (
        <button
          onClick={onStartLevelTest}
          className="w-full py-4 bg-gradient-to-r from-primary-500 to-primary-600 text-white rounded-xl font-semibold text-lg hover:from-primary-600 hover:to-primary-700 transition-all shadow-lg shadow-primary-500/25 flex items-center justify-center gap-2"
        >
          <Target className="w-5 h-5" />
          {t(locale, 'home.levelTest')}
        </button>
      ) : (
        <button
          onClick={onStartLevelTest}
          className="w-full py-3 border-2 border-primary-500 text-primary-600 dark:text-primary-400 rounded-xl font-medium hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-colors flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-5 h-5" />
          {t(locale, 'home.levelTest')} ({t(locale, 'settings.levelOverride.retestBtn')})
        </button>
      )}

      {/* Phrase Library Quick Access */}
      {onNavigateToPhrases && (
        <button
          onClick={onNavigateToPhrases}
          className="w-full py-3 px-4 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-primary-500 dark:hover:border-primary-500 rounded-xl font-medium text-gray-800 dark:text-gray-200 transition-colors flex items-center justify-between shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold text-sm">
              📖
            </div>
            <div className="text-left">
              <div className="text-sm font-semibold">{locale === 'de' ? 'Phrasen-Bibliothek' : 'Biblioteca de Frases'}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">{locale === 'de' ? 'Alltägliche Redewendungen A1-B2' : 'Frases cotidianas A1-B2'}</div>
            </div>
          </div>
          <span className="text-xs font-semibold text-primary-600 dark:text-primary-400">
            {locale === 'de' ? 'Entdecken →' : 'Explorar →'}
          </span>
        </button>
      )}

      {/* Topic Selection */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary-500" />
          {t(locale, 'home.topicPicker.label')}
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {topics.map(topic => (
            <button
              key={topic.id}
              onClick={() => {
                setSelectedTopic(topic.id);
                onStartSession(topic.id);
              }}
              className={`relative p-4 rounded-xl border-2 transition-all text-left ${
                selectedTopic === topic.id
                  ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 bg-white dark:bg-gray-800'
              }`}
            >
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                  selectedTopic === topic.id
                    ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                }`}>
                  {topic.icon}
                </div>
                <span className="font-medium text-gray-900 dark:text-white">{topic.label}</span>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{topic.description}</p>
              {selectedTopic === topic.id && (
                <div className="absolute top-2 right-2 w-5 h-5 bg-primary-500 text-white rounded-full flex items-center justify-center">
                  <CheckCircle className="w-4 h-4" />
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Level Indicator */}
      {profile && (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
          <h3 className="font-medium text-gray-900 dark:text-white mb-3">{t(locale, 'home.levelBadge')} {profile.estimatedLevel}</h3>
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {(['A1', 'A2', 'B1', 'B2'] as CEFRLevel[]).map(level => (
              <div key={level} className={`flex-1 min-w-[60px] py-2 px-3 rounded-lg text-center text-sm font-medium transition-colors ${level === profile.estimatedLevel ? getLevelColor(level) : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400'}`}>
                {level}
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
            CEFR-Niveau: A1=Anfänger, A2=Elementar, B1=Mittelstufe, B2=Oberstufe
          </p>
        </div>
      )}

      {/* Quick Tips */}
      <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
        <h3 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
          <span className="text-lg">💡</span>
          Tipps
        </h3>
        <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
          <li className="flex items-start gap-2">
            <span className="text-primary-500 mt-0.5">•</span>
            Sprich natürlich – der Tutor passt sich deinem Niveau an
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary-500 mt-0.5">•</span>
            Korrekturen sind sanft und nur bei wichtigen Fehlern
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary-500 mt-0.5">•</span>
            Neue Wörter sind **fett** markiert – tippe sie an für Bedeutung
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary-500 mt-0.5">•</span>
            Jede Tutor-Nachricht endet mit einer Frage – antworte darauf!
          </li>
        </ul>
      </div>
    </div>
  );
}