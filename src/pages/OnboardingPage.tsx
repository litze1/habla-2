// Onboarding Page Component
import { useState, useEffect, useCallback } from 'react';
import {
  ArrowRight, CheckCircle, AlertCircle, Loader2, Mic, MicOff,
  Shield, Key, Sparkles, Globe, Smartphone, Volume2
} from 'lucide-react';
import { t, type Locale } from '../i18n';
import { useSettings } from '../hooks/useSettings';
import { useSpeechInput } from '../hooks/useSpeech';
import { useSpeechOutput } from '../hooks/useSpeech';
import { SettingsHelpIcon } from '../components/HelpPopover';
import { getOpenRouterErrorExplanation } from '../services/openrouter';

interface OnboardingPageProps {
  locale: Locale;
  onComplete: () => void;
}

const steps = [
  { id: 'welcome', title: 'onboarding.steps.welcome.title', icon: Sparkles },
  { id: 'api', title: 'onboarding.steps.api.title', icon: Key },
  { id: 'speech', title: 'onboarding.steps.speech.title', icon: Mic },
  { id: 'tts', title: 'onboarding.steps.tts.title', icon: Volume2 },
  { id: 'permissions', title: 'onboarding.steps.permissions.title', icon: Shield },
  { id: 'ready', title: 'onboarding.steps.ready.title', icon: CheckCircle },
];

export function OnboardingPage({ locale, onComplete }: OnboardingPageProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [apiKey, setApiKey] = useState('');
  const [apiKeyValid, setApiKeyValid] = useState<true | false | 'testing' | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [micPermission, setMicPermission] = useState<'prompt' | 'granted' | 'denied'>('prompt');
  const [ttsTestPlaying, setTtsTestPlaying] = useState(false);
  const [sttSupported, setSttSupported] = useState(true);
  const [voicesLoaded, setVoicesLoaded] = useState(false);

  const { settings, updateSetting, testConnection } = useSettings();
  const { start, stop: stopSTT, supported: sttIsSupported, listening: isRecording, error: sttError } = useSpeechInput();
  const { speak, stop: stopTTS, speaking: isSpeaking, voices } = useSpeechOutput();

  // Check STT support on mount
  useEffect(() => {
    setSttSupported(sttIsSupported);
    // Load voices
    const loadVoices = () => {
      setVoicesLoaded(true);
    };
    if (speechSynthesis.onvoiceschanged !== undefined) {
      speechSynthesis.onvoiceschanged = loadVoices;
    }
    loadVoices();
  }, [sttIsSupported]);

  // Update settings when apiKey changes
  const handleApiKeyChange = useCallback((value: string) => {
    setApiKey(value);
    setApiKeyValid(null);
    setApiError(null);
    updateSetting('apiKey', value);
  }, [updateSetting]);

  const handleTestConnection = useCallback(async () => {
    if (!apiKey.trim()) return;
    setApiKeyValid('testing');
    setApiError(null);

    try {
      const result = await testConnection(apiKey);
      setApiKeyValid(result.success);
      if (!result.success && result.error) {
        setApiError(getOpenRouterErrorExplanation(result.error));
      } else if (!result.success) {
        setApiError(t(locale, 'onboarding.api.testFailed'));
      }
    } catch (err) {
      setApiKeyValid(false);
      setApiError(t(locale, 'onboarding.api.testError'));
    }
  }, [apiKey, testConnection, locale]);

  const handleMicPermission = async () => {
    try {
      await start();
      setTimeout(() => stopSTT(), 100);
      setMicPermission('granted');
    } catch (err) {
      setMicPermission('denied');
    }
  };

  const handleTtsTest = () => {
    if (ttsTestPlaying || isSpeaking) {
      stopTTS();
      setTtsTestPlaying(false);
    } else {
      setTtsTestPlaying(true);
      speak(t(locale, 'onboarding.tts.testText'), { rate: settings.ttsSpeed, messageId: 'onboarding-tts-test' });
      // Stop after a moment
      setTimeout(() => {
        stopTTS();
        setTtsTestPlaying(false);
      }, 3000);
    }
  };

  const canProceed = () => {
    switch (steps[currentStep].id) {
      case 'welcome':
        return true;
      case 'api':
        return apiKeyValid === true;
      case 'speech':
        return micPermission === 'granted' || !sttSupported;
      case 'tts':
        return true; // Optional
      case 'permissions':
        return true;
      case 'ready':
        return true;
      default:
        return false;
    }
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      if (canProceed()) {
        setCurrentStep(prev => prev + 1);
      }
    } else {
      // Complete onboarding
      updateSetting('onboardingComplete', true);
      onComplete();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const currentStepData = steps[currentStep];

  return (
    <div className="flex flex-col h-screen bg-gradient-to-b from-primary-50 to-white dark:from-gray-900 dark:to-gray-950">
      {/* Progress Indicator */}
      <div className="px-4 py-4">
        <div className="flex items-center justify-between">
          {steps.map((step, index) => (
            <div key={step.id} className="flex items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                index < currentStep
                  ? 'bg-primary-500 text-white'
                  : index === currentStep
                  ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 ring-2 ring-primary-500'
                  : 'bg-gray-200 dark:bg-gray-700 text-gray-400'
              }`}>
                {index < currentStep ? <CheckCircle className="w-5 h-5" /> : <span>{index + 1}</span>}
              </div>
              {index < steps.length - 1 && (
                <div className={`w-16 h-0.5 mx-2 ${index < currentStep ? 'bg-primary-500' : 'bg-gray-200 dark:bg-gray-700'}`} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-2 space-y-6">
        {/* Welcome Step */}
        {currentStepData.id === 'welcome' && (
          <div className="max-w-xl mx-auto text-center space-y-6">
            <div className="w-20 h-20 mx-auto bg-primary-100 dark:bg-primary-900/30 rounded-2xl flex items-center justify-center">
              <Sparkles className="w-10 h-10 text-primary-600 dark:text-primary-400" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
              {t(locale, 'onboarding.steps.welcome.title')}
            </h1>
            <p className="text-lg text-gray-600 dark:text-gray-400 leading-relaxed">
              {t(locale, 'onboarding.steps.welcome.description')}
            </p>
            <div className="space-y-3 text-left pt-4">
              {[
                'onboarding.steps.welcome.feature1',
                'onboarding.steps.welcome.feature2',
                'onboarding.steps.welcome.feature3',
                'onboarding.steps.welcome.feature4',
                'onboarding.steps.welcome.feature5',
              ].map((key, i) => (
                <div key={i} className="flex items-start gap-3 p-3 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
                  <CheckCircle className="w-5 h-5 text-primary-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-700 dark:text-gray-300">{t(locale, key)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* API Key Step */}
        {currentStepData.id === 'api' && (
          <div className="max-w-xl mx-auto space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t(locale, 'onboarding.steps.api.title')}</h2>
              <p className="text-gray-600 dark:text-gray-400 mt-2">{t(locale, 'onboarding.steps.api.description')}</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                  {t(locale, 'settings.apiKey.label')}
                  <SettingsHelpIcon helpKey="apiKey" locale={locale} />
                </label>
                <div className="relative">
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => handleApiKeyChange(e.target.value)}
                    placeholder={t(locale, 'settings.apiKeyPlaceholder')}
                    className={`w-full px-4 py-3 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent ${
                      apiKeyValid === false ? 'border-red-500' : apiKeyValid === true ? 'border-green-500' : 'border-gray-300 dark:border-gray-600'
                    }`}
                  />
                  {apiKeyValid === 'testing' && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <Loader2 className="w-5 h-5 text-primary-500 animate-spin" />
                    </div>
                  )}
                  {apiKeyValid === true && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    </div>
                  )}
                  {apiKeyValid === false && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <AlertCircle className="w-5 h-5 text-red-500" />
                    </div>
                  )}
                </div>
                {apiError && (
                  <p className="text-sm text-red-500 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {apiError}
                  </p>
                )}
              </div>

              <button
                onClick={handleTestConnection}
                disabled={!apiKey.trim() || apiKeyValid === 'testing'}
                className="w-full py-3 bg-primary-500 text-white rounded-lg font-medium hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {apiKeyValid === 'testing' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t(locale, 'onboarding.api.testing')}
                  </>
                ) : (
                  <>
                    <Key className="w-4 h-4" />
                    {t(locale, 'onboarding.api.testBtn')}
                  </>
                )}
              </button>

              {apiKeyValid === true && (
                <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                  <p className="text-green-700 dark:text-green-300 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    {t(locale, 'onboarding.api.success')}
                  </p>
                  <p className="text-xs text-green-600 dark:text-green-400 mt-2">{t(locale, 'onboarding.api.successNote')}</p>
                </div>
              )}

              <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                  {t(locale, 'onboarding.api.getKey')}
                </p>
                <div className="flex justify-center gap-3 mt-2">
                  <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" className="text-sm text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1">
                    <Globe className="w-4 h-4" />
                    OpenRouter
                  </a>
                  <a href="https://openrouter.ai/models" target="_blank" rel="noopener noreferrer" className="text-sm text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1">
                    <Sparkles className="w-4 h-4" />
                    {t(locale, 'onboarding.api.models')}
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Speech Recognition Step */}
        {currentStepData.id === 'speech' && (
          <div className="max-w-xl mx-auto space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t(locale, 'onboarding.steps.speech.title')}</h2>
              <p className="text-gray-600 dark:text-gray-400 mt-2">{t(locale, 'onboarding.steps.speech.description')}</p>
            </div>

            {!sttSupported && (
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-6 text-center">
                <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-amber-800 dark:text-amber-200 mb-2">
                  {t(locale, 'onboarding.steps.speech.unsupported')}
                </h3>
                <p className="text-amber-700 dark:text-amber-300">
                  {t(locale, 'onboarding.steps.speech.unsupportedDesc')}
                </p>
                <p className="text-sm text-amber-600 dark:text-amber-400 mt-2">
                  {t(locale, 'onboarding.steps.speech.unsupportedNote')}
                </p>
              </div>
            )}

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 space-y-6">
              <div className="text-center">
                <div className={`w-24 h-24 mx-auto mb-4 rounded-full flex items-center justify-center ${micPermission === 'granted' ? 'bg-green-100 dark:bg-green-900/30' : 'bg-primary-100 dark:bg-primary-900/30'}`}>
                  {micPermission === 'granted' ? (
                    <CheckCircle className="w-12 h-12 text-green-500" />
                  ) : (
                    <Mic className="w-12 h-12 text-primary-500" />
                  )}
                </div>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                  {micPermission === 'granted'
                    ? t(locale, 'onboarding.steps.speech.granted')
                    : t(locale, 'onboarding.steps.speech.notGranted')}
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  {micPermission === 'granted'
                    ? t(locale, 'onboarding.steps.speech.grantedDesc')
                    : t(locale, 'onboarding.steps.speech.notGrantedDesc')}
                </p>
              </div>

              {micPermission !== 'granted' && sttSupported && (
                <button
                  onClick={handleMicPermission}
                  disabled={isRecording}
                  className="w-full py-4 bg-primary-500 text-white rounded-xl font-semibold text-lg hover:bg-primary-600 disabled:opacity-50 flex items-center justify-center gap-3"
                >
                  {isRecording ? (
                    <>
                      <MicOff className="w-6 h-6" />
                      <span>{t(locale, 'onboarding.steps.speech.listening')}</span>
                      <Loader2 className="w-6 h-6 animate-spin" />
                    </>
                  ) : (
                    <>
                      <Mic className="w-6 h-6" />
                      <span>{t(locale, 'onboarding.steps.speech.tryIt')}</span>
                    </>
                  )}
                </button>
              )}

              {sttError && micPermission !== 'granted' && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                  <p className="text-red-700 dark:text-red-300 text-sm flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    {sttError.message}
                  </p>
                  {sttError.hint && (
                    <p className="text-xs text-red-600 dark:text-red-400 mt-1">{sttError.hint}</p>
                  )}
                  <p className="text-xs text-red-600 dark:text-red-400 mt-2">
                    {t(locale, 'onboarding.steps.speech.errorHelp')}
                  </p>
                </div>
              )}

              {micPermission === 'granted' && (
                <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4 text-center">
                  <p className="text-green-700 dark:text-green-300 font-medium">{t(locale, 'onboarding.steps.speech.ready')}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TTS Step */}
        {currentStepData.id === 'tts' && (
          <div className="max-w-xl mx-auto space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t(locale, 'onboarding.steps.tts.title')}</h2>
              <p className="text-gray-600 dark:text-gray-400 mt-2">{t(locale, 'onboarding.steps.tts.description')}</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                  {t(locale, 'settings.tts.voiceLabel')}
                  <SettingsHelpIcon helpKey="tts" locale={locale} />
                </label>
                <select
                  value={settings.ttsVoice}
                  onChange={(e) => updateSetting('ttsVoice', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  disabled={!voicesLoaded || voices.length === 0}
                >
                  {voices.length === 0 ? (
                    <option value="">{t(locale, 'onboarding.steps.tts.loadingVoices')}</option>
                  ) : (
                    <>
                      <option value="">{t(locale, 'onboarding.steps.tts.defaultVoice')}</option>
                      {voices
                        .filter(v => v.lang.startsWith('es'))
                        .map(v => (
                          <option key={v.name} value={v.name}>
                            {v.name} ({v.lang}){v.default ? ' • ' + t(locale, 'common.default') : ''}
                          </option>
                        ))}
                      {voices
                        .filter(v => !v.lang.startsWith('es'))
                        .map(v => (
                          <option key={v.name} value={v.name}>
                            {v.name} ({v.lang})
                          </option>
                        ))}
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                  {t(locale, 'settings.tts.speedLabel')} ({settings.ttsSpeed.toFixed(1)}x)
                  <SettingsHelpIcon helpKey="tts" locale={locale} />
                </label>
                <input
                  type="range"
                  min="0.5"
                  max="1.5"
                  step="0.1"
                  value={settings.ttsSpeed}
                  onChange={(e) => updateSetting('ttsSpeed', parseFloat(e.target.value))}
                  className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-primary-500"
                />
              </div>

              <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <button
                  onClick={handleTtsTest}
                  disabled={!voicesLoaded || voices.length === 0}
                  className={`w-full py-4 rounded-xl font-semibold text-lg flex items-center justify-center gap-3 ${
                    ttsTestPlaying || isSpeaking
                      ? 'bg-red-500 text-white hover:bg-red-600'
                      : 'bg-primary-500 text-white hover:bg-primary-600'
                  } disabled:opacity-50`}
                >
                  {ttsTestPlaying || isSpeaking ? (
                    <>
                      <Volume2 className="w-6 h-6" />
                      <span>{t(locale, 'onboarding.steps.tts.playing')}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-6 h-6" />
                      <span>{t(locale, 'onboarding.steps.tts.testBtn')}</span>
                    </>
                  )}
                </button>
                <p className="text-xs text-gray-500 dark:text-gray-400 text-center mt-2">
                  {t(locale, 'onboarding.steps.tts.testNote')}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Permissions Step */}
        {currentStepData.id === 'permissions' && (
          <div className="max-w-xl mx-auto space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t(locale, 'onboarding.steps.permissions.title')}</h2>
              <p className="text-gray-600 dark:text-gray-400 mt-2">{t(locale, 'onboarding.steps.permissions.description')}</p>
            </div>

            <div className="space-y-3">
              {[
                { icon: Mic, title: 'onboarding.steps.permissions.mic', desc: 'onboarding.steps.permissions.micDesc', status: micPermission === 'granted' || !sttSupported },
                { icon: Volume2, title: 'onboarding.steps.permissions.tts', desc: 'onboarding.steps.permissions.ttsDesc', status: true },
                { icon: Shield, title: 'onboarding.steps.permissions.privacy', desc: 'onboarding.steps.permissions.privacyDesc', status: true },
                { icon: Smartphone, title: 'onboarding.steps.permissions.pwa', desc: 'onboarding.steps.permissions.pwaDesc', status: true },
              ].map((item, i) => (
                <div key={i} className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 flex items-start gap-4">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${item.status ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400' : 'bg-gray-100 dark:bg-gray-700 text-gray-400'}`}>
                    <item.icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium text-gray-900 dark:text-white">{t(locale, item.title)}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{t(locale, item.desc)}</p>
                  </div>
                  <div className={item.status ? 'text-green-500' : 'text-gray-400'}>
                    {item.status ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-xl p-4">
              <p className="text-primary-700 dark:text-primary-300 text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                {t(locale, 'onboarding.steps.permissions.pwaTip')}
              </p>
            </div>
          </div>
        )}

        {/* Ready Step */}
        {currentStepData.id === 'ready' && (
          <div className="max-w-xl mx-auto text-center space-y-6">
            <div className="w-24 h-24 mx-auto bg-green-100 dark:bg-green-900/30 rounded-2xl flex items-center justify-center">
              <CheckCircle className="w-12 h-12 text-green-500" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
              {t(locale, 'onboarding.steps.ready.title')}
            </h1>
            <p className="text-lg text-gray-600 dark:text-gray-400 leading-relaxed">
              {t(locale, 'onboarding.steps.ready.description')}
            </p>
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 text-left space-y-4">
              <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-primary-500" />
                {t(locale, 'onboarding.steps.ready.nextSteps')}
              </h3>
              <ul className="space-y-3">
                {[
                  'onboarding.steps.ready.step1',
                  'onboarding.steps.ready.step2',
                  'onboarding.steps.ready.step3',
                  'onboarding.steps.ready.step4',
                ].map((key, i) => (
                  <li key={i} className="flex items-start gap-3 text-gray-700 dark:text-gray-300">
                    <span className="w-6 h-6 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{t(locale, key)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="px-4 py-4 bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm border-t border-gray-200 dark:border-gray-700">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <button
            onClick={handleBack}
            disabled={currentStep === 0}
            className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {currentStep === 0 ? t(locale, 'common.cancel') : t(locale, 'common.back')}
          </button>
          <button
            onClick={handleNext}
            disabled={!canProceed()}
            className="px-6 py-2 bg-primary-500 text-white rounded-lg font-medium hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {currentStep === steps.length - 1
              ? t(locale, 'onboarding.startLearning')
              : t(locale, 'common.next')}
            <ArrowRight className="w-4 h-4 ml-1" />
          </button>
        </div>
      </div>
    </div>
  );
}