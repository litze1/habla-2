// Main App Component
import { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { Settings, MessageSquare, BarChart2, HelpCircle, X, Brain, Mic } from 'lucide-react';
import { useSettings } from './hooks/useSettings';
import { SettingsPanel } from './components/SettingsPanel';
import { HomePage } from './pages/HomePage';
import { ChatPage } from './pages/ChatPage';

const ProgressPage = lazy(() => import('./pages/ProgressPage').then(m => ({ default: m.ProgressPage })));
const LevelTestPage = lazy(() => import('./pages/LevelTestPage').then(m => ({ default: m.LevelTestPage })));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage').then(m => ({ default: m.OnboardingPage })));
const VocabularyReviewPage = lazy(() => import('./pages/VocabularyReviewPage').then(m => ({ default: m.VocabularyReviewPage })));
const VocabularyImportPage = lazy(() => import('./pages/VocabularyImportPage').then(m => ({ default: m.VocabularyImportPage })));
const PhraseLibraryPage = lazy(() => import('./pages/PhraseLibraryPage').then(m => ({ default: m.PhraseLibraryPage })));
const PronunciationPracticePage = lazy(() => import('./pages/PronunciationPracticePage').then(m => ({ default: m.PronunciationPracticePage })));
import { t } from './i18n';
import { getProfile } from './store/db';
import { testConnection } from './services/openrouter';
import type { Session, CEFRLevel } from './types';

type Page = 'home' | 'chat' | 'progress' | 'levelTest' | 'onboarding' | 'vocabulary' | 'pronunciation' | 'vocabularyImport' | 'phrases';

function App() {
  const { settings, loading: settingsLoading } = useSettings();
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [profile, setProfile] = useState<{ estimatedLevel: CEFRLevel; totalSessions: number; totalMinutes: number; streak: number } | null>(null);
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [onboardingComplete, setOnboardingComplete] = useState(false);

  const locale = settings.uiLanguage;

  // Check onboarding status and load profile
  useEffect(() => {
    const checkOnboarding = async () => {
      const stored = localStorage.getItem('habla-onboarding-complete');
      setOnboardingComplete(!!stored);

      try {
        const p = await getProfile();
        setProfile({
          estimatedLevel: p.estimatedLevel,
          totalSessions: p.totalSessions,
          totalMinutes: p.totalMinutes,
          streak: p.streak,
        });
      } catch (error) {
        console.error('Failed to load profile:', error);
      }
    };
    checkOnboarding();
  }, []);

  // Apply theme
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark' || (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Apply locale to html lang
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const handleApiKeyTest = useCallback(async (apiKey: string, model: string) => {
    return await testConnection(apiKey, model);
  }, []);

  const handleStartSession = useCallback((topic: Session['topic']) => {
    // Create a session with the selected topic
    const newSession: Session = {
      id: crypto.randomUUID(),
      topic,
      status: 'in_progress',
      messages: [],
      startedAt: Date.now(),
      endedAt: null,
      levelAtStart: profile?.estimatedLevel || 'A1',
      levelAtEnd: null,
      currentLevel: profile?.estimatedLevel || 'A1',
      summary: '',
      correctionsCount: 0,
      newWordsCount: 0,
    };
    setActiveSession(newSession);
    setCurrentPage('chat');
  }, []);

  const handleStartLevelTest = useCallback(() => {
    setCurrentPage('levelTest');
  }, []);

  const handleContinueSession = useCallback((session: Session) => {
    setActiveSession(session);
    setCurrentPage('chat');
  }, []);

  const handleSessionEnd = useCallback(() => {
    setActiveSession(null);
    setCurrentPage('home');
    // Refresh profile
    getProfile().then(p => setProfile({
      estimatedLevel: p.estimatedLevel,
      totalSessions: p.totalSessions,
      totalMinutes: p.totalMinutes,
      streak: p.streak,
    }));
  }, []);

  const handleLevelTestComplete = useCallback(() => {
    setCurrentPage('home');
    getProfile().then(p => setProfile({
      estimatedLevel: p.estimatedLevel,
      totalSessions: p.totalSessions,
      totalMinutes: p.totalMinutes,
      streak: p.streak,
    }));
  }, []);

  const handleCompleteOnboarding = useCallback(() => {
    localStorage.setItem('habla-onboarding-complete', 'true');
    setOnboardingComplete(true);
    setCurrentPage('home');
  }, []);

  if (settingsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
      </div>
    );
  }

  if (!onboardingComplete) {
    return (
      <OnboardingPage
        locale={locale}
        onComplete={handleCompleteOnboarding}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col">
      {/* Header */}
      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-40">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCurrentPage('home')}
              className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
              aria-label={t(locale, 'home.title')}
            >
              <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c1.1 0 2-.9 2-2V7h2v2h2v2h-2v2h1c.9 0 1.64.58 1.9 1.39l1.45 1.45c.82.25 1.44.88 1.55 1.7.12.82-.33 1.57-1 1.86L19 19.54c-.55.38-1.18.59-1.86.46-.74-.14-1.29-.72-1.41-1.38l-.12-.28z"/>
              </svg>
            </button>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{t(locale, 'app.name')}</h1>
          </div>

          <div className="flex items-center gap-2">
            {/* Level badge */}
            {profile && (
              <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300">
                {t(locale, 'home.levelBadge')} {profile.estimatedLevel}
              </span>
            )}

            {/* Help button */}
            <button
              onClick={() => setShowHelp(true)}
              className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
              aria-label={t(locale, 'app.help') || 'Hilfe'}
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            {/* Settings button */}
            <button
              onClick={() => setShowSettings(true)}
              className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
              aria-label={t(locale, 'settings.title')}
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto pb-20">
        {currentPage === 'home' && (
          <HomePage
            locale={locale}
            profile={profile}
            activeSession={activeSession}
            onStartSession={handleStartSession}
            onStartLevelTest={handleStartLevelTest}
            onContinueSession={handleContinueSession}
            onNavigateToPhrases={() => setCurrentPage('phrases')}
          />
        )}

        {currentPage === 'chat' && activeSession && (
          <ChatPage
            locale={locale}
            session={activeSession}
            onEndSession={handleSessionEnd}
            onBack={() => setCurrentPage('home')}
          />
        )}

        {currentPage === 'vocabulary' && (
          <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" /></div>}>
            <VocabularyReviewPage locale={locale} onBack={() => setCurrentPage('home')} setCurrentPage={(p: string) => setCurrentPage(p as any)} />
          </Suspense>
        )}

        {currentPage === 'vocabularyImport' && (
          <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" /></div>}>
            <VocabularyImportPage locale={locale} onBack={() => setCurrentPage('vocabulary')} />
          </Suspense>
        )}

        {currentPage === 'phrases' && (
          <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" /></div>}>
            <PhraseLibraryPage locale={locale} onBack={() => setCurrentPage('home')} />
          </Suspense>
        )}

        {currentPage === 'pronunciation' && (
          <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" /></div>}>
            <PronunciationPracticePage locale={locale} onBack={() => setCurrentPage('home')} />
          </Suspense>
        )}

        {currentPage === 'progress' && (
          <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" /></div>}>
            <ProgressPage locale={locale} onBack={() => setCurrentPage('home')} />
          </Suspense>
        )}

        {currentPage === 'levelTest' && (
          <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" /></div>}>
            <LevelTestPage
              locale={locale}
              onComplete={handleLevelTestComplete}
              onBack={() => setCurrentPage('home')}
            />
          </Suspense>
        )}

        {currentPage === 'onboarding' && (
          <Suspense fallback={<div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" /></div>}>
            <OnboardingPage locale={locale} onComplete={handleCompleteOnboarding} />
          </Suspense>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 px-4 py-2 safe-area-bottom" style={{ maxWidth: '768px', margin: '0 auto' }}>
        <div className="flex justify-around">
          <button
            onClick={() => setCurrentPage('home')}
            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors min-w-[44px] ${
              currentPage === 'home'
                ? 'text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/30'
                : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
            aria-label={t(locale, 'home.title')}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span className="text-xs font-medium">{t(locale, 'home.title')}</span>
          </button>

          <button
            onClick={() => setCurrentPage('chat')}
            disabled={!activeSession}
            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors min-w-[44px] ${
              currentPage === 'chat'
                ? 'text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/30'
                : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
            } ${!activeSession ? 'opacity-50' : ''}`}
            aria-label={t(locale, 'chat.placeholder')}
          >
            <MessageSquare className="w-6 h-6" />
            <span className="text-xs font-medium">{t(locale, 'home.startSession')}</span>
          </button>

          <button
            onClick={() => setCurrentPage('progress')}
            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors min-w-[44px] ${
              currentPage === 'progress'
                ? 'text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/30'
                : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
            aria-label={t(locale, 'progress.title')}
          >
            <BarChart2 className="w-6 h-6" />
            <span className="text-xs font-medium">{t(locale, 'progress.title')}</span>
          </button>

          <button
            onClick={() => setCurrentPage('vocabulary')}
            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors min-w-[44px] ${
              currentPage === 'vocabulary'
                ? 'text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/30'
                : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
            aria-label="Vokabeln"
          >
            <Brain className="w-6 h-6" />
            <span className="text-xs font-medium">{locale === 'de' ? 'Vokabeln' : 'Vocabulario'}</span>
          </button>

          <button
            onClick={() => setCurrentPage('pronunciation')}
            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors min-w-[44px] ${
              currentPage === 'pronunciation'
                ? 'text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/30'
                : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
            }`}
            aria-label="Aussprache"
          >
            <Mic className="w-6 h-6" />
            <span className="text-xs font-medium">{locale === 'de' ? 'Aussprache' : 'Pronunciación'}</span>
          </button>
        </div>
      </nav>

      {/* Settings Panel */}
      {showSettings && (
        <SettingsPanel
          locale={locale}
          onClose={() => setShowSettings(false)}
          onApiKeyTest={handleApiKeyTest}
        />
      )}

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-md w-full max-h-[80vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between sticky top-0 bg-white dark:bg-gray-900 z-10 rounded-t-2xl">
              <h2 className="text-xl font-semibold">{t(locale, 'app.help') || 'Hilfe & Info'}</h2>
              <button
                onClick={() => setShowHelp(false)}
                className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-6 text-sm text-gray-700 dark:text-gray-300">
              <div>
                <h3 className="font-medium text-gray-900 dark:text-white mb-2">{t(locale, 'app.name')} - {t(locale, 'app.tagline')}</h3>
                <p className="mb-4">{t(locale, 'onboarding.welcome.description')}</p>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900 dark:text-white">{t(locale, 'help.stt').split('.')[0]}</h4>
                <p>{t(locale, 'help.stt')}</p>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900 dark:text-white">{t(locale, 'help.tts').split('.')[0]}</h4>
                <p>{t(locale, 'help.tts')}</p>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900 dark:text-white">{t(locale, 'help.apiKey').split('.')[0]}</h4>
                <p>{t(locale, 'help.apiKey')}</p>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900 dark:text-white">{t(locale, 'help.model').split('.')[0]}</h4>
                <p>{t(locale, 'help.model')}</p>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900 dark:text-white">{t(locale, 'help.correctionLanguage').split('.')[0]}</h4>
                <p>{t(locale, 'help.correctionLanguage')}</p>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900 dark:text-white">{t(locale, 'help.spanishVariant').split('.')[0]}</h4>
                <p>{t(locale, 'help.spanishVariant')}</p>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900 dark:text-white">{t(locale, 'help.dataExport').split('.')[0]}</h4>
                <p>{t(locale, 'help.dataExport')}</p>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900 dark:text-white">{t(locale, 'help.dataDelete').split('.')[0]}</h4>
                <p>{t(locale, 'help.dataDelete')}</p>
              </div>

              <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {t(locale, 'app.name')} v0.1.0 |
                  <a href="https://openrouter.ai" target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline">OpenRouter</a> |
                  <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline">GitHub</a>
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;