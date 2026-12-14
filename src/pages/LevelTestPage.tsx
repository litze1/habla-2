// Level Test Page Component
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Target, CheckCircle, Loader2, AlertCircle,
  MessageSquare, Brain, ArrowRight, RotateCcw, Flag, Mic, MicOff
} from 'lucide-react';
import { t, type Locale } from '../i18n';
import type { ChatMessage, CEFRLevel } from '../types';
import { useTutor } from '../hooks/useTutor';
import { useSpeechOutput, useSpeechInput } from '../hooks/useSpeech';
import { useSettings } from '../hooks/useSettings';
import { useStore } from '../hooks/useStore';
import { db } from '../store/db';

interface LevelTestPageProps {
  locale: Locale;
  onComplete: (level: CEFRLevel) => void;
  onBack: () => void;
}

const MAX_TURNS = 12;

export function LevelTestPage({ locale, onComplete, onBack }: LevelTestPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [currentTurn, setCurrentTurn] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [testComplete, setTestComplete] = useState(false);
  const [finalLevel, setFinalLevel] = useState<CEFRLevel | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { tutor, sendMessage } = useTutor();
  const { speak } = useSpeechOutput();
  const { updateProfile, createSession } = useStore();
  const { settings } = useSettings();
  const speech = useSpeechInput(settings.spanishVariant, { debug: settings.speechDebugLog });
  const { supported: sttSupported, listening: isRecording, fullTranscript, error: speechError, permissionState, debugLogs } = speech;
  const messagesRef = useRef<ChatMessage[]>([]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Feed recognised speech into the input box
  useEffect(() => {
    if (fullTranscript) {
      setInputText(fullTranscript);
    }
  }, [fullTranscript]);

  // Initialize test with first tutor message
  useEffect(() => {
    if (messages.length === 0 && !testComplete) {
      startLevelTest();
    }
  }, []);

  const startLevelTest = async () => {
    setIsProcessing(true);
    setError(null);
    try {
      const response = await tutor.startLevelTest();

      const tutorMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: response.reply,
        timestamp: Date.now(),
        corrections: response.corrections,
        newWords: response.newWords,
        levelSignal: response.levelSignal,
        modelUsed: response.modelUsed,
      };

      setMessages([tutorMessage]);
      setCurrentTurn(1);

      // Speak the first message
      speak(response.reply);
    } catch (err) {
      console.error('Level test start error:', err);
      setError(t(locale, 'levelTest.errors.failed') + (err instanceof Error ? ` ${err.message}` : ''));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSendMessage = useCallback(async () => {
    if (!inputText.trim() || isProcessing || testComplete) return;

    const text = inputText.trim();
    setInputText('');
    speech.clearTranscript();
    setIsProcessing(true);
    setError(null);

    // Add user message
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };
    setMessages(prev => [...prev, userMessage]);

    try {
      const response = await sendMessage(text);

      const tutorMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: response.reply,
        timestamp: Date.now(),
        corrections: response.corrections,
        newWords: response.newWords,
        levelSignal: response.levelSignal,
        modelUsed: response.modelUsed,
      };

      setMessages(prev => [...prev, tutorMessage]);
      setCurrentTurn(prev => prev + 1);

      // Speak response
      speak(response.reply);

      // Check if test should end (based on turn count)
      if (currentTurn >= MAX_TURNS - 1) {
        // Test complete - estimate level
        await completeLevelTest(response.levelSignal);
      }
    } catch (err) {
      console.error('Level test message error:', err);
      setError(t(locale, 'levelTest.errors.failed') + (err instanceof Error ? ` ${err.message}` : ''));
    } finally {
      setIsProcessing(false);
    }
  }, [inputText, isProcessing, testComplete, currentTurn, sendMessage, speak, locale, speech]);

  const completeLevelTest = async (lastSignal: { estimatedLevel: CEFRLevel; confidence: number; reasoning: string }) => {
    setIsProcessing(true);
    try {
      // Get level estimation from tutor (use ref to avoid stale closure)
      const currentMessages = messagesRef.current;
      const conversationHistory = currentMessages
        .filter(m => m.role === 'user')
        .map(m => m.content)
        .join('\n');

      const response = await tutor.estimateLevel(conversationHistory, currentTurn);

      setFinalLevel(response.estimatedLevel);
      setTestComplete(true);
      setShowResult(true);

      // Save to profile
      await updateProfile({
        estimatedLevel: response.estimatedLevel,
        lastSessionDate: Date.now(),
      });

      // Create a session record for the level test
      const session = await createSession('everyday', 'A1');
      session.messages = currentMessages;
      session.endedAt = Date.now();
      session.currentLevel = response.estimatedLevel;
      session.levelAtEnd = response.estimatedLevel;
      session.status = 'level_test';
      await db.sessions.put(session);

    } catch (err) {
      console.error('Level estimation error:', err);
      // Fallback: estimate based on turns and last signal
      const fallbackLevel = estimateFallbackLevel(currentTurn, lastSignal.estimatedLevel);
      setFinalLevel(fallbackLevel);
      setTestComplete(true);
      setShowResult(true);

      await updateProfile({
        estimatedLevel: fallbackLevel,
        lastSessionDate: Date.now(),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const estimateFallbackLevel = (turns: number, _signalLevel: CEFRLevel): CEFRLevel => {
    // Simple heuristic based on turn count
    if (turns <= 8) return 'A1';
    if (turns <= 10) return 'A2';
    return 'B1';
  };

  const handleRetry = () => {
    setMessages([]);
    setCurrentTurn(0);
    setTestComplete(false);
    setFinalLevel(null);
    setShowResult(false);
    setError(null);
    startLevelTest();
  };

  const handleConfirm = () => {
    if (finalLevel) {
      onComplete(finalLevel);
    }
  };

  const formatMessageContent = (message: ChatMessage) => {
    if (message.role === 'user') {
      return <p className="text-gray-900 dark:text-white">{message.content}</p>;
    }

    let content = message.content;
    message.newWords?.forEach(word => {
      const regex = new RegExp(`\\*\\*(${word.word})\\*\\*`, 'g');
      content = content.replace(regex, `<strong class="text-primary-600 dark:text-primary-400">$1</strong>`);
    });

    return (
      <div className="space-y-2">
        <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: content }} />
        {message.modelUsed && (
          <p className="text-xs text-gray-400 dark:text-gray-500">{t(locale, 'chat.modelUsed')}: {message.modelUsed}</p>
        )}
      </div>
    );
  };

  const getProgressPercent = () => {
    if (testComplete) return 100;
    return Math.min((currentTurn / MAX_TURNS) * 100, 90);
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
          <div className="flex-1 text-center">
            <h1 className="font-semibold text-gray-900 dark:text-white flex items-center justify-center gap-2">
              <Target className="w-5 h-5 text-primary-500" />
              {t(locale, 'levelTest.title')}
            </h1>
            {!testComplete && (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t(locale, 'levelTest.turn')} {currentTurn} / {MAX_TURNS}
              </p>
            )}
          </div>
          <div className="w-10" />
        </div>

        {/* Progress Bar */}
        <div className="mt-2 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-primary-500 transition-all duration-300"
            style={{ width: `${getProgressPercent()}%` }}
          />
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <p className="text-red-700 dark:text-red-300">{error}</p>
            <button onClick={startLevelTest} className="ml-auto px-3 py-1 text-sm bg-red-500 text-white rounded hover:bg-red-600">
              {t(locale, 'levelTest.retry')}
            </button>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                message.role === 'user'
                  ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
              }`}
            >
              {message.role === 'user' ? (
                <MessageSquare className="w-4 h-4" />
              ) : (
                <Brain className="w-4 h-4" />
              )}
            </div>
            <div
              className={`max-w-[75%] ${message.role === 'user' ? 'text-right' : ''}`}
            >
              <div
                className={`inline-block px-4 py-2 rounded-2xl ${
                  message.role === 'user'
                    ? 'bg-primary-500 text-white rounded-tr-none'
                    : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-tl-none shadow-sm'
                }`}
              >
                {formatMessageContent(message)}
              </div>
              {message.corrections && message.corrections.length > 0 && (
                <div className="mt-2 ml-2 mr-2 space-y-1">
                  {message.corrections.map((c, i) => (
                    <div key={i} className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-2 text-xs">
                      <div className="flex items-center gap-1 text-amber-800 dark:text-amber-200 mb-1">
                        <span className="font-medium">{t(locale, 'chat.correction.label')}</span>
                        <span className="px-1.5 py-0.5 bg-amber-100 dark:bg-amber-800 rounded text-[10px]">{c.category}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="line-through text-red-600 dark:text-red-400">{c.original}</span>
                        <span className="text-primary-600 dark:text-primary-400">→</span>
                        <span className="font-medium text-green-700 dark:text-green-300">{c.corrected}</span>
                      </div>
                      <p className="text-amber-700 dark:text-amber-300 mt-0.5">{c.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {isProcessing && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center flex-shrink-0">
              <Brain className="w-4 h-4 text-gray-600 dark:text-gray-400" />
            </div>
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl rounded-tl-none px-4 py-2 shadow-sm">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}

        {testComplete && !showResult && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center flex-shrink-0">
              <Brain className="w-4 h-4 text-gray-600 dark:text-gray-400" />
            </div>
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl rounded-tl-none px-4 py-2 shadow-sm">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 text-primary-500 animate-spin" />
                <span className="text-gray-700 dark:text-gray-300">{t(locale, 'levelTest.evaluating')}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Result Modal */}
      {showResult && finalLevel && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => {}}>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 max-w-md w-full relative">
            <div className="text-center mb-6">
              <div className={`w-24 h-24 mx-auto mb-4 rounded-full flex items-center justify-center text-3xl font-bold text-white ${{
                A1: 'bg-green-500',
                A2: 'bg-lime-500',
                B1: 'bg-orange-500',
                B2: 'bg-red-500',
              }[finalLevel]}`}>
                {finalLevel}
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                {t(locale, 'levelTest.resultTitle')}
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                {t(locale, 'levelTest.resultDesc', { level: finalLevel })}
              </p>
            </div>

            <div className="bg-gray-50 dark:bg-gray-700 rounded-xl p-4 mb-6">
              <h3 className="font-medium text-gray-900 dark:text-white mb-3">{t(locale, 'levelTest.whatThisMeans')}</h3>
              <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                {({
                  A1: [
                    'levelTest.levelDesc.A1.1',
                    'levelTest.levelDesc.A1.2',
                    'levelTest.levelDesc.A1.3',
                  ],
                  A2: [
                    'levelTest.levelDesc.A2.1',
                    'levelTest.levelDesc.A2.2',
                    'levelTest.levelDesc.A2.3',
                  ],
                  B1: [
                    'levelTest.levelDesc.B1.1',
                    'levelTest.levelDesc.B1.2',
                    'levelTest.levelDesc.B1.3',
                  ],
                  B2: [
                    'levelTest.levelDesc.B2.1',
                    'levelTest.levelDesc.B2.2',
                    'levelTest.levelDesc.B2.3',
                  ],
                }[finalLevel] || []).map((key, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                    <span>{t(locale, key)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleRetry}
                className="flex-1 py-3 border border-gray-300 dark:border-gray-600 rounded-lg font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600"
              >
                <RotateCcw className="w-4 h-4 inline mr-1" />
                {t(locale, 'levelTest.retest')}
              </button>
              <button
                onClick={handleConfirm}
                className="flex-1 py-3 bg-primary-500 text-white rounded-lg font-medium hover:bg-primary-600"
              >
                <Flag className="w-4 h-4 inline mr-1" />
                {t(locale, 'levelTest.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Speech diagnostics */}
      {speechError && (
        <div className="px-4 py-2 bg-red-50 dark:bg-red-900/20 border-t border-red-200 dark:border-red-800">
          <p className="text-sm text-red-700 dark:text-red-300">
            {t(locale, 'chat.errors.sttError')}{speechError.message}
            {speechError.code === 'not-allowed' && ` — ${t(locale, 'chat.errors.micPermissionHint')}`}
          </p>
          {speechError.hint && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">{speechError.hint}</p>
          )}
          {permissionState === 'denied' && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">{t(locale, 'chat.errors.micDenied')} {t(locale, 'chat.errors.micPermissionHint')}</p>
          )}
        </div>
      )}

      {settings.speechDebugLog && debugLogs.length > 0 && (
        <div className="px-4 py-2 bg-gray-900 text-gray-200 border-t border-gray-700 max-h-40 overflow-y-auto">
          <p className="text-[11px] font-semibold text-gray-400 mb-1">STT Debug</p>
          <ul className="space-y-0.5 font-mono text-[11px]">
            {debugLogs.slice(-20).map((evt, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-gray-500 shrink-0">{new Date(evt.timestamp).toLocaleTimeString(locale, { hour12: false })}</span>
                <span className="text-primary-300 shrink-0">{evt.event}</span>
                <span className="truncate text-gray-300">
                  {evt.data ? (typeof evt.data === 'string' ? evt.data : JSON.stringify(evt.data)) : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Input Area */}
      {!testComplete && !showResult && (
        <div className="px-4 py-3 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
          {isRecording && (
            <p className="text-sm text-primary-700 dark:text-primary-300 flex items-center gap-2 mb-2 animate-pulse">
              <Mic className="w-4 h-4 shrink-0" />
              <span className="truncate">{fullTranscript || t(locale, 'chat.listening')}</span>
            </p>
          )}
          <div className="flex items-end gap-2">
            <button
              onClick={() => (isRecording ? speech.stop() : speech.start())}
              disabled={!sttSupported || isProcessing}
              className={`p-3 rounded-xl flex-shrink-0 transition-all ${
                isRecording
                  ? 'bg-red-500 text-white animate-pulse'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'
              } disabled:opacity-50`}
              aria-label={isRecording ? t(locale, 'chat.tapToStop') : t(locale, 'chat.tapToSpeak')}
            >
              {isRecording ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder={isRecording ? t(locale, 'chat.speaking') : t(locale, 'levelTest.placeholder')}
              className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none min-h-[48px] max-h-32"
              rows={1}
              disabled={isProcessing}
              autoFocus
            />
            <button
              onClick={handleSendMessage}
              disabled={!inputText.trim() || isProcessing}
              className="p-3 bg-primary-500 text-white rounded-xl hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0 transition-colors"
              aria-label={t(locale, 'chat.send')}
            >
              <ArrowRight className="w-6 h-6" />
            </button>
          </div>
          {!sttSupported ? (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
              {t(locale, 'chat.sttUnsupported')}
            </p>
          ) : (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
              {t(locale, 'levelTest.hint')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}