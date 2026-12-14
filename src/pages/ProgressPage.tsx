// Progress Page Component
import React, { useState, useMemo, useEffect } from 'react';
import {
  BarChart2, BookOpen, TrendingUp, Award, Target,
  ChevronDown, ChevronUp, Download, Upload, Trash2,
  Calendar, Clock, Zap, MessageSquare
} from 'lucide-react';
import { t, type Locale } from '../i18n';
import type { CEFRLevel, Correction, LevelHistoryEntry, Session, NewWord, LearnerProfile, Message } from '../types';
import { useStore } from '../hooks/useStore';
import { useSettings } from '../hooks/useSettings';

interface ProgressPageProps {
  locale: Locale;
  onBack: () => void;
}

const levelOrder: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2'];
const levelColors: Record<CEFRLevel, string> = {
  A1: '#22c55e',
  A2: '#84cc16',
  B1: '#f97316',
  B2: '#ef4444',
};

export function ProgressPage({ locale, onBack }: ProgressPageProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'vocabulary' | 'corrections' | 'levels' | 'sessions' | 'stats'>('overview');
  const [vocabFilter, setVocabFilter] = useState<'all' | 'known' | 'learning' | 'new'>('all');
  const [correctionFilter, setCorrectionFilter] = useState<string>('all');
  const [showExport, setShowExport] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importOverwrite, setImportOverwrite] = useState(false);

  const {
    getVocabulary,
    getCorrections,
    getLevelHistory,
    getSessions,
    getProfile,
    exportAllData,
    importAllData,
    deleteAllData,
    updateVocabularyItem,
  } = useStore();

  const { } = useSettings();

  const [vocabulary, setVocabulary] = useState<NewWord[]>([]);
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [levelHistory, setLevelHistory] = useState<LevelHistoryEntry[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [_loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [vocab, corr, lh, sess, prof] = await Promise.all([
          getVocabulary(),
          getCorrections(),
          getLevelHistory(),
          getSessions(),
          getProfile(),
        ]);
        setVocabulary(vocab);
        setCorrections(corr);
        setLevelHistory(lh);
        setSessions(sess);
        setProfile(prof);
      } catch (error) {
        console.error('Failed to load progress data:', error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [getVocabulary, getCorrections, getLevelHistory, getSessions, getProfile]);

  // Computed stats
  const stats = useMemo(() => {
    const totalSessions = sessions.length;
    const totalMinutes = sessions.reduce((sum, s) => {
      const duration = s.endedAt ? Math.round((s.endedAt - s.startedAt) / 60000) : 0;
      return sum + duration;
    }, 0);
    const totalUserMessages = sessions.reduce((sum, s) => sum + s.messages.filter(m => m.role === 'user').length, 0);
    const learnedWords = vocabulary.filter(v => v.status === 'known').length;
    const pendingWords = vocabulary.filter(v => v.status === 'learning').length;
    const totalCorrections = corrections.length;
    const currentLevel = profile?.estimatedLevel || 'A1';
    const levelIndex = levelOrder.indexOf(currentLevel);
    const streak = calculateStreak(sessions);

    return {
      totalSessions,
      totalMinutes,
      totalUserMessages,
      learnedWords,
      pendingWords,
      totalCorrections,
      currentLevel,
      levelIndex,
      streak,
      avgSessionLength: totalSessions > 0 ? Math.round(totalMinutes / totalSessions) : 0,
    };
  }, [sessions, vocabulary, corrections, profile]);

  // Vocabulary grouped by status
  const vocabByStatus = useMemo(() => {
    const groups = { known: [], learning: [], new: [] } as Record<string, typeof vocabulary>;
    vocabulary.forEach(v => {
      if (groups[v.status]) {
        groups[v.status].push(v);
      }
    });
    return groups;
  }, [vocabulary]);

  // Corrections grouped by category
  const correctionsByCategory = useMemo(() => {
    const groups: Record<string, typeof corrections> = {};
    corrections.forEach(c => {
      if (!groups[c.category]) groups[c.category] = [];
      groups[c.category].push(c);
    });
    return groups;
  }, [corrections]);

  // Correction categories for filter
  const correctionCategories = useMemo(() =>
    ['all', ...new Set(corrections.map(c => c.category))],
    [corrections]
  );

  // Recent sessions (last 10)
  const recentSessions = useMemo(() =>
    [...sessions].sort((a, b) => b.startedAt - a.startedAt).slice(0, 10),
    [sessions]
  );

  const handleVocabStatusChange = (id: string, status: NewWord['status']) => {
    updateVocabularyItem(id, { status, lastReviewed: Date.now() });
  };

  const handleExport = async () => {
    const data = await exportAllData();
    const json = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `habla-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExport(false);
  };

  const handleImport = async () => {
    if (!importFile) return;
    const text = await importFile.text();
    await importAllData(text);
    setShowImport(false);
    setImportFile(null);
    setImportOverwrite(false);
  };

  const handleDeleteAll = async () => {
    if (confirm(t(locale, 'progress.deleteConfirm'))) {
      await deleteAllData();
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <button onClick={onBack} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
            <svg className="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h1 className="font-semibold text-gray-900 dark:text-white">{t(locale, 'nav.progress')}</h1>
          <div className="flex items-center gap-2 w-10" />
        </div>
      </header>

      {/* Tab Navigation */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4">
        <div className="flex overflow-x-auto pb-2 -mx-4 px-4 space-x-1" role="tablist">
          {[
            { id: 'overview', icon: BarChart2, label: t(locale, 'progress.tabs.overview') },
            { id: 'vocabulary', icon: BookOpen, label: t(locale, 'progress.tabs.vocabulary') },
            { id: 'corrections', icon: Target, label: t(locale, 'progress.tabs.corrections') },
            { id: 'levels', icon: TrendingUp, label: t(locale, 'progress.tabs.levels') },
            { id: 'sessions', icon: Calendar, label: t(locale, 'progress.tabs.sessions') },
            { id: 'stats', icon: Award, label: t(locale, 'progress.tabs.stats') },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === 'overview' && (
          <OverviewTab locale={locale} stats={stats} recentSessions={recentSessions} />
        )}
        {activeTab === 'vocabulary' && (
          <VocabularyTab
            locale={locale}
            vocabulary={vocabulary}
            vocabByStatus={vocabByStatus}
            filter={vocabFilter}
            setFilter={setVocabFilter}
            onStatusChange={handleVocabStatusChange}
          />
        )}
        {activeTab === 'corrections' && (
          <CorrectionsTab
            locale={locale}
            corrections={corrections}
            correctionsByCategory={correctionsByCategory}
            categories={correctionCategories}
            filter={correctionFilter}
            setFilter={setCorrectionFilter}
          />
        )}
        {activeTab === 'levels' && (
          <LevelsTab locale={locale} levelHistory={levelHistory} />
        )}
        {activeTab === 'sessions' && (
          <SessionsTab locale={locale} sessions={sessions} />
        )}
        {activeTab === 'stats' && (
          <StatsTab locale={locale} stats={stats} corrections={corrections} sessions={sessions} />
        )}
      </div>

      {/* Data Management Footer */}
      <div className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowExport(true)}
            className="flex-1 min-w-[120px] py-2 px-3 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <Download className="w-4 h-4 inline mr-1" /> {t(locale, 'progress.export')}
          </button>
          <button
            onClick={() => setShowImport(true)}
            className="flex-1 min-w-[120px] py-2 px-3 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <Upload className="w-4 h-4 inline mr-1" /> {t(locale, 'progress.import')}
          </button>
          <button
            onClick={handleDeleteAll}
            className="flex-1 min-w-[120px] py-2 px-3 border border-red-300 dark:border-red-700 rounded-lg text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
          >
            <Trash2 className="w-4 h-4 inline mr-1" /> {t(locale, 'progress.deleteAll')}
          </button>
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
          {t(locale, 'progress.dataNote')}
        </p>
      </div>

      {/* Export Modal */}
      {showExport && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setShowExport(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 max-w-md w-full" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold mb-4">{t(locale, 'progress.export')}</h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">{t(locale, 'progress.exportDesc')}</p>
            <div className="flex gap-3">
              <button onClick={handleExport} className="flex-1 py-2 bg-primary-500 text-white rounded-lg font-medium hover:bg-primary-600">
                {t(locale, 'progress.exportConfirm')}
              </button>
              <button onClick={() => setShowExport(false)} className="flex-1 py-2 border border-gray-300 dark:border-gray-600 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700">
                {t(locale, 'common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {showImport && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setShowImport(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 max-w-md w-full" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold mb-4">{t(locale, 'progress.import')}</h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">{t(locale, 'progress.importDesc')}</p>
            <input
              type="file"
              accept=".json"
              onChange={(e) => setImportFile(e.target.files?.[0] || null)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white mb-4"
            />
            <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 mb-4">
              <input
                type="checkbox"
                checked={importOverwrite}
                onChange={(e) => setImportOverwrite(e.target.checked)}
                className="rounded border-gray-300 text-primary-500 focus:ring-primary-500"
              />
              {t(locale, 'progress.importOverwrite')}
            </label>
            <div className="flex gap-3">
              <button
                onClick={handleImport}
                disabled={!importFile}
                className="flex-1 py-2 bg-primary-500 text-white rounded-lg font-medium hover:bg-primary-600 disabled:opacity-50"
              >
                {t(locale, 'progress.importConfirm')}
              </button>
              <button onClick={() => setShowImport(false)} className="flex-1 py-2 border border-gray-300 dark:border-gray-600 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700">
                {t(locale, 'common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface OverviewTabProps {
  locale: Locale;
  stats: ReturnType<typeof calculateStreak> extends never ? never : {
    totalSessions: number;
    totalMinutes: number;
    totalUserMessages: number;
    learnedWords: number;
    pendingWords: number;
    totalCorrections: number;
    currentLevel: CEFRLevel;
    levelIndex: number;
    streak: number;
    avgSessionLength: number;
  };
  recentSessions: Session[];
}

function OverviewTab({ locale, stats, recentSessions }: OverviewTabProps) {
  return (
    <div className="space-y-4">
      {/* Level Card */}
      <div className="bg-gradient-to-r from-primary-500 to-primary-600 text-white rounded-xl p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-primary-100 text-sm mb-1">{t(locale, 'progress.currentLevel')}</p>
            <p className="text-4xl font-bold">{stats.currentLevel}</p>
            <p className="text-primary-100 text-sm mt-1">
              {levelOrder[stats.levelIndex + 1]
                ? `${t(locale, 'progress.nextLevel')} ${levelOrder[stats.levelIndex + 1]}`
                : t(locale, 'progress.maxLevel')}
            </p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold">{stats.streak}</p>
            <p className="text-primary-100 text-sm">{t(locale, 'progress.streak')}</p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard icon={<Clock className="w-5 h-5" />} value={stats.totalMinutes} label={t(locale, 'progress.stats.minutes')} color="blue" />
        <StatCard icon={<MessageSquare className="w-5 h-5" />} value={stats.totalUserMessages} label={t(locale, 'progress.stats.messages')} color="green" />
        <StatCard icon={<Calendar className="w-5 h-5" />} value={stats.totalSessions} label={t(locale, 'progress.stats.sessions')} color="purple" />
        <StatCard icon={<Zap className="w-5 h-5" />} value={stats.avgSessionLength} label={t(locale, 'progress.stats.avgSession')} color="orange" />
        <StatCard icon={<BookOpen className="w-5 h-5" />} value={stats.learnedWords} label={t(locale, 'progress.stats.learnedWords')} color="indigo" />
        <StatCard icon={<Target className="w-5 h-5" />} value={stats.totalCorrections} label={t(locale, 'progress.stats.corrections')} color="red" />
      </div>

      {/* Level Progress */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
        <h3 className="font-semibold text-gray-900 dark:text-white mb-3">{t(locale, 'progress.levelProgress')}</h3>
        <div className="space-y-2">
          {levelOrder.map((level, i) => (
            <div key={level} className="flex items-center gap-3">
              <div className={`w-12 text-right text-sm font-medium ${i <= stats.levelIndex ? 'text-primary-600 dark:text-primary-400' : 'text-gray-400'}`}>
                {level}
              </div>
              <div className="flex-1 h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${i < stats.levelIndex ? 100 : i === stats.levelIndex ? 50 : 0}%`,
                    backgroundColor: levelColors[level as CEFRLevel]
                  }}
                />
              </div>
              <div className="w-10 text-sm text-right text-gray-500 dark:text-gray-400">
                {i < stats.levelIndex ? '✓' : i === stats.levelIndex ? '🔄' : '○'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Sessions */}
      {recentSessions.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-3">{t(locale, 'progress.recentSessions')}</h3>
          <div className="space-y-2">
            {recentSessions.slice(0, 5).map((session: Session) => {
              const duration = session.endedAt ? Math.round((session.endedAt - session.startedAt) / 60000) : 0;
              return (
              <div key={session.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900/30 rounded-lg flex items-center justify-center">
                    <MessageSquare className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white capitalize">{session.topic}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {new Date(session.startedAt).toLocaleDateString(locale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
                <div className="text-right text-sm text-gray-500 dark:text-gray-400">
                  <p>{session.messages.filter((m: Message) => m.role === 'user').length} {t(locale, 'progress.turns')}</p>
                  <p>{duration} {t(locale, 'progress.min')}</p>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface VocabularyTabProps {
  locale: Locale;
  vocabulary: NewWord[];
  vocabByStatus: Record<string, NewWord[]>;
  filter: 'all' | 'known' | 'learning' | 'new';
  setFilter: React.Dispatch<React.SetStateAction<'all' | 'known' | 'learning' | 'new'>>;
  onStatusChange: (id: string, status: NewWord['status']) => void;
}

function VocabularyTab({ locale, vocabulary, vocabByStatus, filter, setFilter, onStatusChange }: VocabularyTabProps) {
  return (
    <div className="space-y-4">
      {/* Filter Tabs */}
      <div className="flex gap-2" role="tablist">
        {(['all', 'known', 'learning', 'new'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            role="tab"
            aria-selected={filter === f}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              filter === f
                ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
            }`}
          >
            {t(locale, `progress.vocab.filter.${f}`)} ({vocabByStatus[f]?.length || 0})
          </button>
        ))}
      </div>

      {/* Vocabulary List */}
      <div className="space-y-2">
        {(filter === 'all' ? vocabulary : vocabByStatus[filter] || [])
          .sort((a: NewWord, b: NewWord) => b.timestamp - a.timestamp)
          .map((item: NewWord) => (
            <VocabCard
              key={item.id}
              item={item}
              locale={locale}
              onStatusChange={onStatusChange}
            />
          ))
        }
        {((filter === 'all' ? vocabulary : vocabByStatus[filter] || []).length === 0) && (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            {t(locale, 'progress.vocab.empty')}
          </div>
        )}
      </div>
    </div>
  );
}

interface VocabCardProps {
  item: NewWord;
  locale: Locale;
  onStatusChange: (id: string, status: NewWord['status']) => void;
}

function VocabCard({ item, locale, onStatusChange }: VocabCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xl font-bold text-gray-900 dark:text-white">{item.word}</span>
            <span className={`px-2 py-0.5 rounded text-xs font-medium ${
              item.status === 'known' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' :
              item.status === 'learning' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300' :
              'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
            }`}>
              {t(locale, `progress.vocab.status.${item.status}`)}
            </span>
            <span className="px-2 py-0.5 rounded text-xs bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400">
              {item.level}
            </span>
          </div>
          <p className="text-gray-600 dark:text-gray-400 mb-2">{item.translation}</p>
          {expanded && (
            <div className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700 space-y-1 text-sm">
              <p className="text-gray-500 dark:text-gray-400 italic">"{item.example}"</p>
              <p className="text-xs text-gray-400 dark:text-gray-500">
                {t(locale, 'progress.vocab.reviews')}: {item.reviewCount} • {t(locale, 'progress.vocab.lastReview')}: {item.lastReviewed ? new Date(item.lastReviewed).toLocaleDateString(locale) : t(locale, 'progress.vocab.never')}
              </p>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 ml-4">
          <button
            onClick={() => setExpanded(!expanded)}
            className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            {expanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </button>
          <select
            value={item.status}
            onChange={(e) => onStatusChange(item.id, e.target.value as NewWord['status'])}
            className="px-2 py-1 text-xs border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
          >
            <option value="new">{t(locale, 'progress.vocab.status.new')}</option>
            <option value="learning">{t(locale, 'progress.vocab.status.learning')}</option>
            <option value="known">{t(locale, 'progress.vocab.status.known')}</option>
          </select>
        </div>
      </div>
    </div>
  );
}

interface CorrectionsTabProps {
  locale: Locale;
  corrections: Correction[];
  correctionsByCategory: Record<string, Correction[]>;
  categories: string[];
  filter: string;
  setFilter: React.Dispatch<React.SetStateAction<string>>;
}

function CorrectionsTab({ locale, corrections, correctionsByCategory, categories, filter, setFilter }: CorrectionsTabProps) {
  return (
    <div className="space-y-4">
      {/* Filter */}
      <select
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="w-full max-w-xs px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
      >
        <option value="all">{t(locale, 'progress.corrections.filter.all')}</option>
        {categories.filter((c: string) => c !== 'all').map((cat: string) => (
          <option key={cat} value={cat}>{t(locale, `progress.corrections.category.${cat}`)} ({correctionsByCategory[cat]?.length || 0})</option>
        ))}
      </select>

      {/* Corrections List */}
      <div className="space-y-2">
        {(filter === 'all' ? corrections : correctionsByCategory[filter] || [])
          .sort((a: Correction, b: Correction) => b.timestamp - a.timestamp)
          .map((correction: Correction) => (
            <div key={correction.id} className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300">
                  {t(locale, `progress.corrections.category.${correction.category}`)}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {new Date(correction.timestamp).toLocaleDateString(locale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{t(locale, 'progress.corrections.original')}</p>
                  <p className="line-through text-red-600 dark:text-red-400">{correction.original}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{t(locale, 'progress.corrections.corrected')}</p>
                  <p className="font-medium text-green-700 dark:text-green-300">{correction.corrected}</p>
                </div>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">{correction.reason}</p>
            </div>
          ))
        }
        {((filter === 'all' ? corrections : correctionsByCategory[filter] || []).length === 0) && (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            {t(locale, 'progress.corrections.empty')}
          </div>
        )}
      </div>
    </div>
  );
}

interface LevelsTabProps {
  locale: Locale;
  levelHistory: LevelHistoryEntry[];
}

function LevelsTab({ locale, levelHistory }: LevelsTabProps) {
  return (
    <div className="space-y-4">
      {/* Level History Chart Area */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
        <h3 className="font-semibold text-gray-900 dark:text-white mb-4">{t(locale, 'progress.levels.history')}</h3>
        <LevelChart locale={locale} data={levelHistory} />
      </div>

      {/* Level History List */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
        <h3 className="font-semibold text-gray-900 dark:text-white mb-3">{t(locale, 'progress.levels.entries')}</h3>
        {levelHistory.length > 0 ? (
          <div className="space-y-2">
            {levelHistory.slice().reverse().map((entry: LevelHistoryEntry) => (
              <div key={entry.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold" style={{ backgroundColor: levelColors[entry.level as CEFRLevel] }}>
                    {entry.level}
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {entry.source === 'test' ? t(locale, 'progress.levels.test') : t(locale, 'progress.levels.estimated')}
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {new Date(entry.date).toLocaleDateString(locale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
                {entry.hasOwnProperty('confidence') && (
                  <span className="text-xs text-gray-500 dark:text-gray-400 px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded">
                    {Math.round((entry as any).confidence * 100)}%
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center py-8 text-gray-500 dark:text-gray-400">
            {t(locale, 'progress.levels.empty')}
          </p>
        )}
      </div>
    </div>
  );
}

interface LevelChartProps {
  locale: Locale;
  data: LevelHistoryEntry[];
}

function LevelChart({ locale, data }: LevelChartProps) {
  if (data.length === 0) {
    return <p className="text-center py-8 text-gray-500 dark:text-gray-400">{t(locale, 'progress.levels.empty')}</p>;
  }

  const width = 320;
  const height = 160;
  const padding = 40;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  const levels: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2'];
  const yScale = (level: CEFRLevel) => padding + chartHeight - (levels.indexOf(level) / 3) * chartHeight;
  const xScale = (i: number, total: number) => padding + (i / Math.max(total - 1, 1)) * chartWidth;

  const points = data.map((d: LevelHistoryEntry, i: number) => `${xScale(i, data.length)},${yScale(d.level)}`).join(' ');

  return (
    <div className="flex justify-center">
      <svg width={width} height={height} className="w-full max-w-xs">
        {/* Grid lines */}
        {levels.map((level) => (
          <line
            key={level}
            x1={padding}
            x2={width - padding}
            y1={yScale(level)}
            y2={yScale(level)}
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeWidth="1"
          />
        ))}
        {/* Axis labels */}
        {levels.map((level) => (
          <text
            key={level}
            x={padding - 8}
            y={yScale(level) + 4}
            textAnchor="end"
            fontSize="10"
            fill="currentColor"
            className="text-gray-500 dark:text-gray-400"
          >
            {level}
          </text>
        ))}
        {/* Line */}
        <polyline
          fill="none"
          stroke="url(#gradient)"
          strokeWidth="2"
          points={points}
        />
        {/* Points */}
        {data.map((d: LevelHistoryEntry, i: number) => (
          <circle
            key={d.id}
            cx={xScale(i, data.length)}
            cy={yScale(d.level)}
            r={4}
            fill={levelColors[d.level as CEFRLevel]}
            stroke="white"
            strokeWidth="2"
          />
        ))}
        <defs>
          <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={levelColors.A1} />
            <stop offset="33%" stopColor={levelColors.A2} />
            <stop offset="66%" stopColor={levelColors.B1} />
            <stop offset="100%" stopColor={levelColors.B2} />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

interface SessionsTabProps {
  locale: Locale;
  sessions: Session[];
}

function SessionsTab({ locale, sessions }: SessionsTabProps) {
  const sortedSessions = [...sessions].sort((a: Session, b: Session) => b.startedAt - a.startedAt);

  return (
    <div className="space-y-2">
      {sortedSessions.length > 0 ? (
        sortedSessions.map((session: Session) => (
          <SessionCard key={session.id} session={session} locale={locale} />
        ))
      ) : (
        <div className="text-center py-8 text-gray-500 dark:text-gray-400">
          {t(locale, 'progress.sessions.empty')}
        </div>
      )}
    </div>
  );
}

interface SessionCardProps {
  session: Session;
  locale: Locale;
}

function SessionCard({ session, locale }: SessionCardProps) {
  const userMessages = session.messages.filter((m: Message) => m.role === 'user').length;
  const tutorMessages = session.messages.filter((m: Message) => m.role === 'assistant').length;
  const corrections = session.messages.flatMap((m: Message) => m.corrections || []).length;
  const newWords = session.messages.flatMap((m: Message) => m.newWords || []).length;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900/30 rounded-xl flex items-center justify-center">
            <MessageSquare className="w-6 h-6 text-primary-600 dark:text-primary-400" />
          </div>
          <div>
            <p className="font-semibold text-gray-900 dark:text-white capitalize">{session.topic}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {new Date(session.startedAt).toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
        </div>
        <span className={`px-2 py-1 rounded text-xs font-medium ${
          session.currentLevel === 'A1' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300' :
          session.currentLevel === 'A2' ? 'bg-lime-100 dark:bg-lime-900/30 text-lime-700 dark:text-lime-300' :
          session.currentLevel === 'B1' ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300' :
          'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
        }`}>
          {session.currentLevel}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-4 text-center">
        <div className="p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{userMessages}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t(locale, 'progress.stats.yourTurns')}</p>
        </div>
        <div className="p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{tutorMessages}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t(locale, 'progress.stats.tutorTurns')}</p>
        </div>
        <div className="p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{corrections}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t(locale, 'progress.stats.corrections')}</p>
        </div>
        <div className="p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{newWords}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t(locale, 'progress.stats.newWords')}</p>
        </div>
      </div>
    </div>
  );
}

interface StatsTabProps {
  locale: Locale;
  stats: ReturnType<typeof calculateStreak> extends never ? never : {
    totalSessions: number;
    totalMinutes: number;
    totalUserMessages: number;
    learnedWords: number;
    pendingWords: number;
    totalCorrections: number;
    currentLevel: CEFRLevel;
    levelIndex: number;
    streak: number;
    avgSessionLength: number;
  };
  corrections: Correction[];
  sessions: Session[];
}

function StatsTab({ locale, stats, corrections, sessions }: StatsTabProps) {
  const categoryStats = corrections.reduce((acc: Record<string, number>, c: Correction) => {
    acc[c.category] = (acc[c.category] || 0) + 1;
    return acc;
  }, {});

  const topicStats = sessions.reduce((acc: Record<string, number>, s: Session) => {
    acc[s.topic] = (acc[s.topic] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-4">
      {/* Overall Stats */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
        <h3 className="font-semibold text-gray-900 dark:text-white mb-4">{t(locale, 'progress.stats.overview')}</h3>
        <div className="grid grid-cols-2 gap-4">
          <StatDetail label={t(locale, 'progress.stats.totalSessions')} value={stats.totalSessions} />
          <StatDetail label={t(locale, 'progress.stats.totalMinutes')} value={stats.totalMinutes} />
          <StatDetail label={t(locale, 'progress.stats.totalMessages')} value={stats.totalUserMessages} />
          <StatDetail label={t(locale, 'progress.stats.avgSession')} value={`${stats.avgSessionLength} min`} />
          <StatDetail label={t(locale, 'progress.stats.learnedWords')} value={stats.learnedWords} />
          <StatDetail label={t(locale, 'progress.stats.pendingWords')} value={stats.pendingWords} />
          <StatDetail label={t(locale, 'progress.stats.totalCorrections')} value={stats.totalCorrections} />
          <StatDetail label={t(locale, 'progress.stats.currentStreak')} value={stats.streak} />
        </div>
      </div>

      {/* Correction Categories */}
      {Object.keys(categoryStats).length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4">{t(locale, 'progress.stats.correctionsByCategory')}</h3>
          <div className="space-y-2">
            {Object.entries(categoryStats).sort(([,a], [,b]) => (b as number) - (a as number)).map(([cat, count]) => (
              <div key={cat} className="flex items-center justify-between">
                <span className="text-gray-700 dark:text-gray-300 capitalize">{t(locale, `progress.corrections.category.${cat}`)}</span>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden max-w-xs">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: `${((count as number) / stats.totalCorrections) * 100}%` }} />
                  </div>
                  <span className="font-medium text-gray-900 dark:text-white w-10 text-right">{count as React.ReactNode}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Topic Distribution */}
      {Object.keys(topicStats).length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-4">{t(locale, 'progress.stats.sessionsByTopic')}</h3>
          <div className="space-y-2">
            {Object.entries(topicStats).sort(([,a], [,b]) => (b as number) - (a as number)).map(([topic, count]) => (
              <div key={topic} className="flex items-center justify-between">
                <span className="text-gray-700 dark:text-gray-300 capitalize">{t(locale, `session.topics.${topic}`)}</span>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden max-w-xs">
                    <div className="h-full bg-primary-500 rounded-full" style={{ width: `${((count as number) / stats.totalSessions) * 100}%` }} />
                  </div>
                  <span className="font-medium text-gray-900 dark:text-white w-10 text-right">{count as React.ReactNode}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, value, label, color }: any) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300',
    green: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300',
    purple: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300',
    orange: 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300',
    indigo: 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300',
    red: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300',
  };

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700`}>
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-2 ${colors[color] || colors.blue}`}>
        {icon}
      </div>
      <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
    </div>
  );
}

function StatDetail({ label, value }: any) {
  return (
    <div className="text-center p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
      <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
    </div>
  );
}

function calculateStreak(sessions: any[]): number {
  if (sessions.length === 0) return 0;
  const sorted = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  let streak = 0;
  let currentDate = new Date();
  currentDate.setHours(0, 0, 0, 0);

  for (const session of sorted) {
    const sessionDate = new Date(session.startedAt);
    sessionDate.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((currentDate.getTime() - sessionDate.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === streak) {
      streak++;
      currentDate = sessionDate;
    } else if (diffDays > streak) {
      break;
    }
  }
  return streak;
}