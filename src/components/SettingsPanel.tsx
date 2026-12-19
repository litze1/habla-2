import { useState, useEffect, useCallback } from 'react';
import { useSettings } from '../hooks/useSettings';
import { useSpeechOutput, useSpeechInput } from '../hooks/useSpeech';
import { SettingsHelpIcon } from './HelpPopover';
import { t, type Locale } from '../i18n';
import { getModelPresets, getOpenRouterErrorExplanation, type TestConnectionResult, fetchFreeModels, type OpenRouterModel } from '../services/openrouter';
import { Download, Upload, Trash2, AlertCircle, CheckCircle, XCircle, Search, RefreshCw, Mic, MicOff } from 'lucide-react';
import type { CEFRLevel } from '../types';
import { exportAllData, importAllData, deleteAllData } from '../store/db';

interface SettingsPanelProps {
  locale: Locale;
  onClose: () => void;
  onApiKeyTest?: (apiKey: string, model: string) => Promise<TestConnectionResult>;
}

export function SettingsPanel({ locale, onClose, onApiKeyTest }: SettingsPanelProps) {
  const { settings, loading, updateSettings } = useSettings();
  const { getSpanishVoices } = useSpeechOutput();
  const micTest = useSpeechInput(settings.spanishVariant, { debug: true });

  const [voices, setVoices] = useState<Array<{name: string, lang: string}>>([]);
  const [loadingVoices, setLoadingVoices] = useState(false);
  const [testingApi, setTestingApi] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<'success' | 'error' | null>(null);
  const [apiTestError, setApiTestError] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [showCustomModel, setShowCustomModel] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [activeSection, setActiveSection] = useState<'api' | 'speech' | 'tutor' | 'app' | 'data'>('api');
  const [freeModels, setFreeModels] = useState<OpenRouterModel[]>([]);
  const [loadingFreeModels, setLoadingFreeModels] = useState(false);
  const [modelSearch, setModelSearch] = useState('');

  const loadFreeModels = useCallback(async () => {
    setLoadingFreeModels(true);
    try {
      const models = await fetchFreeModels();
      setFreeModels(models);
    } catch (error) {
      console.error('Failed to load free models:', error);
    } finally {
      setLoadingFreeModels(false);
    }
  }, []);

  // Load free models on first render
  useEffect(() => {
    loadFreeModels();
  }, [loadFreeModels]);

  // Load OpenRouter TTS voices
  const loadVoices = useCallback(async () => {
    if (!settings.openRouterApiKey) {
      setVoices([]);
      return;
    }
    setLoadingVoices(true);
    try {
      // getSpanishVoices will trigger fetch if needed
      const spanishVoices = getSpanishVoices();
      setVoices(spanishVoices.map(v => ({ name: v.name, lang: v.lang })));
    } catch (error) {
      console.error('Failed to load TTS voices:', error);
      setVoices([]);
    } finally {
      setLoadingVoices(false);
    }
  }, [getSpanishVoices, settings.openRouterApiKey]);

  useEffect(() => {
    loadVoices();
  }, [loadVoices]);

  const handleApiKeyTest = async () => {
    if (!settings.openRouterApiKey || !onApiKeyTest) return;

    setTestingApi(true);
    setApiTestResult(null);
    setApiTestError('');

    try {
      const result: TestConnectionResult = await onApiKeyTest(settings.openRouterApiKey, settings.model);
      setApiTestResult(result.success ? 'success' : 'error');
      if (!result.success && result.error) {
        setApiTestError(getOpenRouterErrorExplanation(result.error));
      } else if (!result.success) {
        setApiTestError(t(locale, 'settings.apiKey.error') + ' Connection failed');
      }
    } catch (error) {
      setApiTestResult('error');
      setApiTestError(t(locale, 'settings.apiKey.error') + (error instanceof Error ? error.message : ' Unknown error'));
    } finally {
      setTestingApi(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const json = await exportAllData();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `habla-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async () => {
    if (!importFile) return;
    setImporting(true);
    try {
      const text = await importFile.text();
      await importAllData(text);
      // Reload settings after import
      window.location.reload();
    } catch (error) {
      alert(t(locale, 'settings.data.importError') + (error instanceof Error ? ': ' + error.message : ''));
    } finally {
      setImporting(false);
      setImportFile(null);
    }
  };

  const handleDeleteAll = async () => {
    if (!deleteConfirm) {
      setDeleteConfirm(true);
      setTimeout(() => setDeleteConfirm(false), 5000);
      return;
    }
    setDeleting(true);
    try {
      await deleteAllData();
      window.location.reload();
    } catch (error) {
      alert('Failed to delete data: ' + (error instanceof Error ? error.message : ''));
    } finally {
      setDeleting(false);
      setDeleteConfirm(false);
    }
  };

  const sections = [
    { id: 'api', label: t(locale, 'settings.sections.api'), icon: '🔑' },
    { id: 'speech', label: t(locale, 'settings.sections.speech'), icon: '🎙️' },
    { id: 'tutor', label: t(locale, 'settings.sections.tutor'), icon: '👨‍🏫' },
    { id: 'app', label: t(locale, 'settings.sections.app'), icon: '⚙️' },
    { id: 'data', label: t(locale, 'settings.sections.data'), icon: '💾' },
  ];

  
  const modelPresets = getModelPresets();

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
        <div className="bg-white dark:bg-gray-900 rounded-xl p-8 flex items-center gap-4">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
          <span>{t(locale, 'app.loading')}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-gray-900">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700 sticky top-0 bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm z-10">
        <h2 className="text-xl font-semibold">{t(locale, 'settings.title')}</h2>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            disabled={exporting}
            className="p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            aria-label={t(locale, 'settings.data.exportBtn')}
          >
            <Download className="w-5 h-5" />
          </button>
          <button
            onClick={onClose}
            className="p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            aria-label={t(locale, 'app.close')}
          >
            <XCircle className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Section tabs */}
      <div className="flex overflow-x-auto p-2 gap-1 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
        {sections.map(section => (
          <button
            key={section.id}
            onClick={() => setActiveSection(section.id as typeof activeSection)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
              activeSection === section.id
                ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
          >
            <span>{section.icon}</span>
            <span>{section.label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* API Section */}
        {activeSection === 'api' && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                {t(locale, 'settings.apiKey.label')}
                <SettingsHelpIcon helpKey="apiKey" locale={locale} />
              </label>
              <div className="relative">
                <input
                  type="password"
                  value={settings.openRouterApiKey}
                  onChange={(e) => updateSettings({ openRouterApiKey: e.target.value })}
                  placeholder={t(locale, 'settings.apiKey.placeholder')}
                  className="w-full px-4 py-3 pr-12 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
                <button
                  onClick={handleApiKeyTest}
                  disabled={testingApi || !settings.openRouterApiKey}
                  className="absolute right-3 top-1/2 -translate-y-1/2 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5
                    ${testingApi
                      ? 'bg-gray-200 dark:bg-gray-700 text-gray-500'
                      : 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 hover:bg-primary-200 dark:hover:bg-primary-900/50'
                    }"
                >
                  {testingApi ? (
                    <>
                      <div className="w-3 h-3 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                      {t(locale, 'settings.apiKey.testing')}
                    </>
                  ) : apiTestResult === 'success' ? (
                    <>
                      <CheckCircle className="w-3.5 h-3.5 text-green-500" />
                      {t(locale, 'settings.apiKey.success')}
                    </>
                  ) : apiTestResult === 'error' ? (
                    <>
                      <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                      {t(locale, 'settings.apiKey.error')}
                    </>
                  ) : (
                    t(locale, 'settings.apiKey.testBtn')
                  )}
                </button>
              </div>
              {apiTestError && (
                <p className="mt-1 text-sm text-red-500">{apiTestError}</p>
              )}
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t(locale, 'settings.apiKey.help')}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                {t(locale, 'settings.model.label')}
                <SettingsHelpIcon helpKey="model" locale={locale} />
              </label>

              {/* Search input for free models */}
              {(loadingFreeModels || freeModels.length > 0) && (
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={modelSearch}
                    onChange={(e) => setModelSearch(e.target.value)}
                    placeholder={t(locale, 'settings.model.searchPlaceholder')}
                    className="w-full px-4 py-3 pl-10 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                  {loadingFreeModels && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 text-xs text-gray-500">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      {t(locale, 'settings.model.fetchFree')}
                    </div>
                  )}
                  {!loadingFreeModels && freeModels.length > 0 && (
                    <button
                      onClick={loadFreeModels}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                      title={t(locale, 'app.refresh')}
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}

              <select
                value={showCustomModel ? 'custom' : settings.model}
                onChange={(e) => {
                  if (e.target.value === 'custom') {
                    setShowCustomModel(true);
                  } else {
                    setShowCustomModel(false);
                    updateSettings({ model: e.target.value });
                  }
                }}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <optgroup label={t(locale, 'settings.model.presets')}>
                  {modelPresets.map(preset => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name} {preset.free && `(${t(locale, 'settings.model.freeTag')})`} {preset.recommended && `⭐ ${t(locale, 'settings.model.recommended')}`}
                    </option>
                  ))}
                </optgroup>
                {freeModels.length > 0 && (
                  <optgroup label={t(locale, 'settings.model.freeModelsLabel')}>
                    {freeModels
                      .filter(model =>
                        model.name.toLowerCase().includes(modelSearch.toLowerCase()) ||
                        model.id.toLowerCase().includes(modelSearch.toLowerCase())
                      )
                      .map(model => (
                        <option key={model.id} value={model.id}>
                          {model.name} ({t(locale, 'settings.model.freeTag')})
                        </option>
                      ))}
                  </optgroup>
                )}
                <option value="custom">{t(locale, 'settings.model.custom')}</option>
              </select>
              {showCustomModel && (
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={customModel}
                    onChange={(e) => setCustomModel(e.target.value)}
                    placeholder={t(locale, 'settings.model.customPlaceholder')}
                    className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                  <button
                    onClick={() => {
                      if (customModel.trim()) {
                        updateSettings({ model: customModel.trim() });
                        setShowCustomModel(false);
                        setCustomModel('');
                      }
                    }}
                    className="px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                  >
                    {t(locale, 'app.save')}
                  </button>
                </div>
              )}
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t(locale, 'settings.model.help')}</p>
              <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">{t(locale, 'settings.model.openRouterFreeHelp')}</p>
            </div>
          </div>
        )}

        {/* Speech Section */}
        {activeSection === 'speech' && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                {t(locale, 'settings.tts.label')}
                <SettingsHelpIcon helpKey="tts" locale={locale} />
              </label>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm text-gray-600 dark:text-gray-400">{t(locale, 'settings.tts.voiceLabel')}</label>
                    <button
                      onClick={loadVoices}
                      disabled={loadingVoices || !settings.openRouterApiKey}
                      className="text-xs px-2 py-1 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 disabled:opacity-50 flex items-center gap-1"
                      title={t(locale, 'app.refresh')}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingVoices ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                  <select
                    value={settings.ttsVoice}
                    onChange={(e) => updateSettings({ ttsVoice: e.target.value })}
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    disabled={!settings.openRouterApiKey}
                  >
                    <option value="">{t(locale, 'settings.tts.noVoices')}</option>
                    {voices.map((voice, i) => (
                      <option key={i} value={voice.name}>
                        {voice.name} ({voice.lang})
                      </option>
                    ))}
                    {voices.length === 0 && settings.openRouterApiKey && (
                      <option value="" disabled>{loadingVoices ? t(locale, 'app.loading') : t(locale, 'settings.tts.loadingVoices')}</option>
                    )}
                    {!settings.openRouterApiKey && (
                      <option value="" disabled>{t(locale, 'settings.tts.enterApiKeyFirst')}</option>
                    )}
                  </select>
                  {!settings.openRouterApiKey && (
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{t(locale, 'settings.tts.apiKeyRequired')}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">
                    {t(locale, 'settings.tts.speedLabel')}: {settings.ttsSpeed.toFixed(1)}x
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="1.5"
                    step="0.1"
                    value={settings.ttsSpeed}
                    onChange={(e) => updateSettings({ ttsSpeed: parseFloat(e.target.value) })}
                    className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none accent-primary-500"
                  />
                </div>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.ttsAutoPlay}
                    onChange={(e) => updateSettings({ ttsAutoPlay: e.target.checked })}
                    className="w-5 h-5 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                  />
                  <span className="text-gray-700 dark:text-gray-300">{t(locale, 'settings.tts.autoPlayLabel')}</span>
                </label>
              </div>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t(locale, 'settings.tts.help')}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                {t(locale, 'settings.stt.label')}
                <SettingsHelpIcon helpKey="stt" locale={locale} />
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.sttAutoStop}
                  onChange={(e) => updateSettings({ sttAutoStop: e.target.checked })}
                  className="w-5 h-5 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                />
                <span className="text-gray-700 dark:text-gray-300">{t(locale, 'settings.stt.autoStopLabel')}</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer mt-3">
                <input
                  type="checkbox"
                  checked={settings.speechDebugLog}
                  onChange={(e) => updateSettings({ speechDebugLog: e.target.checked })}
                  className="w-5 h-5 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                />
                <span className="text-gray-700 dark:text-gray-300">{t(locale, 'settings.stt.debugLogLabel')}</span>
              </label>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t(locale, 'settings.stt.debugLogHelp')}</p>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t(locale, 'settings.stt.help')}</p>
              {!('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) && (
                <div className="mt-3 p-3 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 rounded-lg">
                  <p className="text-sm text-amber-800 dark:text-amber-200">{t(locale, 'settings.stt.notSupported')}</p>
                </div>
              )}

              {/* Microphone test */}
              <div className="mt-4 p-3 border border-gray-200 dark:border-gray-700 rounded-lg space-y-2">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
                  <Mic className="w-4 h-4" />
                  {t(locale, 'settings.stt.label')}
                  <span className="text-xs text-gray-400 font-normal">
                    {micTest.permissionState === 'granted' ? '✓' : micTest.permissionState === 'denied' ? '✗' : '·'} {micTest.permissionState}
                  </span>
                </p>
                <button
                  onClick={() => (micTest.listening ? micTest.stop() : micTest.start())}
                  disabled={!micTest.supported}
                  className={`w-full px-4 py-2.5 rounded-lg font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-50 ${
                    micTest.listening
                      ? 'bg-red-500 text-white hover:bg-red-600'
                      : 'bg-primary-500 text-white hover:bg-primary-600'
                  }`}
                >
                  {micTest.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {micTest.listening ? t(locale, 'settings.stt.micTestRunning') : t(locale, 'settings.stt.micTestBtn')}
                </button>
                {(micTest.fullTranscript || micTest.interimTranscript) && (
                  <p className="text-sm text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 rounded-lg px-3 py-2">
                    {micTest.fullTranscript}
                    {micTest.interimTranscript && <span className="text-gray-400"> {micTest.interimTranscript}</span>}
                  </p>
                )}
                {micTest.error && (
                  <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2">
                    <p>{t(locale, 'chat.errors.sttError')}{micTest.error.message}</p>
                    {micTest.error.hint && <p className="text-xs mt-0.5">{micTest.error.hint}</p>}
                    {micTest.permissionState === 'denied' && (
                      <p className="text-xs mt-0.5">{t(locale, 'chat.errors.micDenied')} {t(locale, 'chat.errors.micPermissionHint')}</p>
                    )}
                  </div>
                )}
                {micTest.debugLogs.length > 0 && (
                  <div className="bg-gray-900 text-gray-200 rounded-lg px-3 py-2 max-h-36 overflow-y-auto">
                    <ul className="space-y-0.5 font-mono text-[11px]">
                      {micTest.debugLogs.slice(-20).map((evt, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-gray-500 shrink-0">{new Date(evt.timestamp).toLocaleTimeString(locale, { hour12: false })}</span>
                          <span className="text-primary-300 shrink-0">{evt.event}</span>
                          <span className="truncate">
                            {evt.data ? (typeof evt.data === 'string' ? evt.data : JSON.stringify(evt.data)) : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tutor Section */}
        {activeSection === 'tutor' && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                {t(locale, 'settings.correctionLanguage.label')}
                <SettingsHelpIcon helpKey="correctionLanguage" locale={locale} />
              </label>
              <select
                value={settings.correctionLanguage}
                onChange={(e) => updateSettings({ correctionLanguage: e.target.value as 'de' | 'es' })}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="de">{t(locale, 'settings.correctionLanguage.auto')} (A1-A2: DE, B1+: ES)</option>
                <option value="de">Deutsch</option>
                <option value="es">Español sencillo</option>
              </select>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t(locale, 'settings.correctionLanguage.help')}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                {t(locale, 'settings.spanishVariant.label')}
                <SettingsHelpIcon helpKey="spanishVariant" locale={locale} />
              </label>
              <div className="flex gap-4">
                <label className="flex-1 flex items-center gap-2 cursor-pointer p-3 border-2 rounded-lg transition-colors
                  ${settings.spanishVariant === 'es-MX'
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  }">
                  <input
                    type="radio"
                    name="spanishVariant"
                    value="es-MX"
                    checked={settings.spanishVariant === 'es-MX'}
                    onChange={(e) => updateSettings({ spanishVariant: e.target.value as 'es-MX' | 'es-ES' })}
                    className="w-4 h-4 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-gray-700 dark:text-gray-300">{t(locale, 'settings.spanishVariant.mexican')}</span>
                </label>
                <label className="flex-1 flex items-center gap-2 cursor-pointer p-3 border-2 rounded-lg transition-colors
                  ${settings.spanishVariant === 'es-ES'
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  }">
                  <input
                    type="radio"
                    name="spanishVariant"
                    value="es-ES"
                    checked={settings.spanishVariant === 'es-ES'}
                    onChange={(e) => updateSettings({ spanishVariant: e.target.value as 'es-MX' | 'es-ES' })}
                    className="w-4 h-4 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-gray-700 dark:text-gray-300">{t(locale, 'settings.spanishVariant.spain')}</span>
                </label>
              </div>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t(locale, 'settings.spanishVariant.help')}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                {t(locale, 'settings.levelOverride.label')}
                <SettingsHelpIcon helpKey="levelOverride" locale={locale} />
              </label>
              <select
                value={settings.levelOverride || ''}
                onChange={(e) => updateSettings({ levelOverride: e.target.value as CEFRLevel | null })}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="">{t(locale, 'settings.levelOverride.none')}</option>
                <option value="A1">A1 - Beginner</option>
                <option value="A2">A2 - Elementary</option>
                <option value="B1">B1 - Intermediate</option>
                <option value="B2">B2 - Upper Intermediate</option>
              </select>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t(locale, 'settings.levelOverride.help')}</p>
            </div>
          </div>
        )}

        {/* App Section */}
        {activeSection === 'app' && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                {t(locale, 'settings.uiLanguage.label')}
                <SettingsHelpIcon helpKey="uiLanguage" locale={locale} />
              </label>
              <div className="flex gap-4">
                <label className="flex-1 flex items-center gap-2 cursor-pointer p-3 border-2 rounded-lg transition-colors
                  ${settings.uiLanguage === 'de'
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  }">
                  <input
                    type="radio"
                    name="uiLanguage"
                    value="de"
                    checked={settings.uiLanguage === 'de'}
                    onChange={(e) => updateSettings({ uiLanguage: e.target.value as 'de' | 'es' })}
                    className="w-4 h-4 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-gray-700 dark:text-gray-300">Deutsch</span>
                </label>
                <label className="flex-1 flex items-center gap-2 cursor-pointer p-3 border-2 rounded-lg transition-colors
                  ${settings.uiLanguage === 'es'
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  }">
                  <input
                    type="radio"
                    name="uiLanguage"
                    value="es"
                    checked={settings.uiLanguage === 'es'}
                    onChange={(e) => updateSettings({ uiLanguage: e.target.value as 'de' | 'es' })}
                    className="w-4 h-4 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-gray-700 dark:text-gray-300">Español</span>
                </label>
              </div>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t(locale, 'settings.uiLanguage.help')}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                {t(locale, 'settings.theme.label')}
                <SettingsHelpIcon helpKey="theme" locale={locale} />
              </label>
              <div className="flex gap-2">
                {(['light', 'dark', 'system'] as const).map(theme => (
                  <button
                    key={theme}
                    onClick={() => updateSettings({ theme })}
                    className="flex-1 px-4 py-3 border-2 rounded-lg transition-colors font-medium
                      ${settings.theme === theme
                        ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300'
                        : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
                      }"
                  >
                    {t(locale, `settings.theme.${theme}`)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Data Section */}
        {activeSection === 'data' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-4">{t(locale, 'settings.data.exportBtn')}</h3>
              <button
                onClick={handleExport}
                disabled={exporting}
                className="w-full px-4 py-3 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-5 h-5" />
                <span>{exporting ? t(locale, 'app.saving') : t(locale, 'settings.data.exportBtn')}</span>
              </button>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t(locale, 'help.dataExport')}</p>
            </div>

            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-4">{t(locale, 'settings.data.importBtn')}</h3>
              <div className="space-y-3">
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                />
                <button
                  onClick={handleImport}
                  disabled={importing || !importFile}
                  className="w-full px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Upload className="w-5 h-5" />
                  <span>{importing ? t(locale, 'app.loading') : t(locale, 'settings.data.importBtn')}</span>
                </button>
              </div>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t(locale, 'help.dataImport')}</p>
            </div>

            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-4 text-red-600 dark:text-red-400">{t(locale, 'settings.data.deleteBtn')}</h3>
              <button
                onClick={handleDeleteAll}
                disabled={deleting}
                className="w-full px-4 py-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors flex items-center justify-center gap-2"
              >
                <Trash2 className="w-5 h-5" />
                <span>{deleting ? t(locale, 'app.loading') : deleteConfirm ? `⚠️ ${t(locale, 'app.yes')}, ${t(locale, 'settings.data.deleteBtn').toLowerCase()}` : t(locale, 'settings.data.deleteBtn')}</span>
              </button>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t(locale, 'help.dataDelete')}</p>
              {deleteConfirm && (
                <p className="mt-2 text-sm text-red-500">{t(locale, 'settings.data.deleteConfirm')}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}