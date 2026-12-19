// Chat Page Component
import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Send, Mic, MicOff, Volume2, Copy, MessageSquare, X, Cpu, Lightbulb, Target, TrendingUp, AlertTriangle } from 'lucide-react';
import { t, type Locale } from '../i18n';
import type { Message as ChatMessage, Correction, NewWord, Session, CEFRLevel } from '../types';
import { useSpeechInput } from '../hooks/useSpeech';
import { useSpeechOutput } from '../hooks/useSpeech';
import { useTutor } from '../hooks/useTutor';
import { useSettings } from '../hooks/useSettings';
import { useStore } from '../hooks/useStore';

interface ChatPageProps {
  locale: Locale;
  session: Session | null;
  onEndSession: () => void;
  onBack: () => void;
}

export function ChatPage({ locale, session, onEndSession, onBack }: ChatPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showTranscriptEditor, setShowTranscriptEditor] = useState(false);
  const [editedTranscript, setEditedTranscript] = useState('');
  const [selectedWord, setSelectedWord] = useState<NewWord | null>(null);
  const [showWordDetail, setShowWordDetail] = useState(false);
  const [autoPlayEnabled] = useState(true);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [sttErrorCount, setSttErrorCount] = useState(0);
  const [showHint, setShowHint] = useState<string | null>(null);
  const [levelChangeNotification, setLevelChangeNotification] = useState<{ level: CEFRLevel; direction: 'up' | 'down' } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { settings } = useSettings();
  const { tutor } = useTutor();
  const { speaking, speak, ttsError } = useSpeechOutput();
  const speech = useSpeechInput(settings.spanishVariant, { debug: settings.speechDebugLog });
  const { supported: sttSupported, listening: isRecording, interimTranscript, fullTranscript, error: speechError, permissionState, debugLogs } = speech;
  const { updateSession } = useStore();

  // Extract conversation topics from messages (for topic tracking display)
  const conversationTopics = useMemo(() => {
    const topics = new Set<string>();
    messages.forEach(m => {
      if (m.role === 'assistant' && m.newWords) {
        m.newWords.forEach(w => {
          // Extract rough topic from word context
          if (w.example.includes('viajar') || w.example.includes('viaje') || w.example.includes('vacaciones') || w.example.includes('hotel') || w.example.includes('avión')) {
            topics.add(t(locale, 'home.topicPicker.travel'));
          } else if (w.example.includes('trabajo') || w.example.includes('oficina') || w.example.includes('reunión') || w.example.includes('jefe') || w.example.includes('proyecto')) {
            topics.add(t(locale, 'home.topicPicker.work'));
          } else if (w.example.includes('comer') || w.example.includes('comida') || w.example.includes('cena') || w.example.includes('desayuno') || w.example.includes('restaurante')) {
            topics.add(locale === 'de' ? 'Essen & Trinken' : 'Comida y bebida');
          } else if (w.example.includes('familia') || w.example.includes('amigo') || w.example.includes('novio') || w.example.includes('novia') || w.example.includes('hijo') || w.example.includes('madre') || w.example.includes('padre')) {
            topics.add(locale === 'de' ? 'Familie & Freunde' : 'Familia y amigos');
          } else if (w.example.includes('estudiar') || w.example.includes('clase') || w.example.includes('universidad') || w.example.includes('escuela') || w.example.includes('examen')) {
            topics.add(locale === 'de' ? 'Studium' : 'Estudios');
          } else if (w.example.includes('casa') || w.example.includes('limpiar') || w.example.includes('comprar') || w.example.includes('supermercado') || w.example.includes('tienda')) {
            topics.add(locale === 'de' ? 'Haushalt & Einkaufen' : 'Casa y compras');
          } else {
            topics.add(t(locale, 'home.topicPicker.everyday'));
          }
        });
      }
    });
    return Array.from(topics).slice(0, 5);
  }, [messages, locale]);

  // Check for level changes
  useEffect(() => {
    if (messages.length >= 2) {
      const latestTutorMsg = [...messages].reverse().find(m => m.role === 'assistant');
      const previousTutorMsg = [...messages].reverse().find((m, i, arr) => m.role === 'assistant' && i > 0 && arr[i-1].role === 'assistant');

      if (latestTutorMsg?.levelSignal && previousTutorMsg?.levelSignal) {
        const levelOrder: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2'];
        const currentIdx = levelOrder.indexOf(latestTutorMsg.levelSignal.estimatedLevel);
        const previousIdx = levelOrder.indexOf(previousTutorMsg.levelSignal.estimatedLevel);

        if (currentIdx > previousIdx && latestTutorMsg.levelSignal.confidence > 0.7) {
          setLevelChangeNotification({ level: latestTutorMsg.levelSignal.estimatedLevel, direction: 'up' });
          setTimeout(() => setLevelChangeNotification(null), 5000);
        } else if (currentIdx < previousIdx && latestTutorMsg.levelSignal.confidence > 0.7) {
          setLevelChangeNotification({ level: latestTutorMsg.levelSignal.estimatedLevel, direction: 'down' });
          setTimeout(() => setLevelChangeNotification(null), 5000);
        }
      }
    }
  }, [messages]);

  // Speech recognition is the source of truth for recording / transcript.
  // When a final transcript arrives, feed it into the editor input.
  useEffect(() => {
    if (fullTranscript) {
      setInputText(fullTranscript);
    }
  }, [fullTranscript]);

  // Count repeated STT failures so we can suggest the text fallback.
  useEffect(() => {
    if (speechError) {
      setSttErrorCount(prev => prev + 1);
    }
  }, [speechError]);

  // Auto-play TTS for tutor messages
  useEffect(() => {
    const lastTutorMessage = [...messages].reverse().find(m => m.role === 'assistant');
    if (lastTutorMessage && autoPlayEnabled && !speaking && lastTutorMessage.content) {
      speak(lastTutorMessage.content, { rate: settings.ttsSpeed, messageId: lastTutorMessage.id });
    }
  }, [messages, autoPlayEnabled, speaking, speak, settings.ttsSpeed]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load session messages
  useEffect(() => {
    if (session) {
      setMessages(session.messages);
      // Auto-play first tutor message if exists
      const firstTutorMsg = session.messages.find(m => m.role === 'assistant');
      if (firstTutorMsg && autoPlayEnabled) {
        setTimeout(() => speak(firstTutorMsg.content, { rate: settings.ttsSpeed, messageId: firstTutorMsg.id }), 500);
      }
    }
  }, [session, autoPlayEnabled, speak, settings.ttsSpeed]);

  // Persist messages to session
  useEffect(() => {
    if (session && messages.length > 0) {
      updateSession({ ...session, messages });
    }
  }, [messages, session, updateSession]);

  const handleSendMessage = useCallback(async () => {
    const text = (editedTranscript || inputText).trim();
    if (!text || isProcessing) return;

    setIsProcessing(true);
    setShowTranscriptEditor(false);
    setEditedTranscript('');
    setInputText('');
    speech.clearTranscript();

    // Add user message
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };
    setMessages(prev => [...prev, userMessage]);

    try {
      const response = await tutor.sendMessage(text, session?.id);

      // Add tutor message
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

      // Speak the response
      if (autoPlayEnabled) {
        speak(response.reply, { rate: settings.ttsSpeed, messageId: tutorMessage.id });
      }
    } catch (error) {
      console.error('Tutor error:', error);
      const errorMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: t(locale, 'chat.errors.modelError') + (error instanceof Error ? error.message : ''),
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsProcessing(false);
    }
  }, [editedTranscript, inputText, isProcessing, tutor, session?.id, autoPlayEnabled, speak, settings.ttsSpeed, locale, speech]);

  const handleRecordingStart = useCallback(async () => {
    if (!sttSupported) return;
    setSttErrorCount(0);
    await speech.start();
  }, [sttSupported, speech]);

  const handleRecordingStop = useCallback(async () => {
    await speech.stop();
  }, [speech]);

  const handleTranscriptSubmit = useCallback(() => {
    if (editedTranscript.trim()) {
      handleSendMessage();
    }
    setShowTranscriptEditor(false);
  }, [editedTranscript, handleSendMessage]);

  const handleWordClick = useCallback((word: NewWord) => {
    setSelectedWord(word);
    setShowWordDetail(true);
  }, []);

  const handleReplayLast = useCallback(() => {
    const lastTutorMessage = [...messages].reverse().find(m => m.role === 'assistant');
    if (lastTutorMessage) {
      speak(lastTutorMessage.content, { rate: settings.ttsSpeed });
    }
  }, [messages, speak, settings.ttsSpeed]);

  const handleCopyLast = useCallback(() => {
    const lastTutorMessage = [...messages].reverse().find(m => m.role === 'assistant');
    if (lastTutorMessage) {
      navigator.clipboard.writeText(lastTutorMessage.content);
    }
  }, [messages]);

  const formatCorrections = (corrections: Correction[]) => {
    if (!corrections || corrections.length === 0) return null;
    return corrections.map(c => (
      <div key={c.original} className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3 mb-2">
        <div className="flex items-center gap-2 text-sm mb-1">
          <span className="font-medium text-amber-800 dark:text-amber-200">{t(locale, 'chat.correction.label')}</span>
          <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-800 rounded text-xs text-amber-800 dark:text-amber-200 capitalize">{c.category.replace('_', ' ')}</span>
        </div>
        <div className="flex items-center gap-2 text-sm mb-1 flex-wrap">
          <span className="line-through text-red-600 dark:text-red-400">{c.original}</span>
          <span className="text-primary-600 dark:text-primary-400">→</span>
          <span className="font-medium text-green-700 dark:text-green-300">{c.corrected}</span>
        </div>
        <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
          <span className="font-medium">{t(locale, 'chat.correctionExplanation')}</span> {c.reason}
        </p>
        {/* Category-specific help */}
        {c.category === 'ser_estar' && (
          <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
            💡 {locale === 'de' ? 'Ser = identidad/origen (soy alto, soy de México). Estar = estado/ubicación (estoy cansado, estoy en casa).' : 'Ser = identidad/origen (soy alto, soy de México). Estar = estado/ubicación (estoy cansado, estoy en casa).'}
          </p>
        )}
        {c.category === 'verb_tense' && (
          <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
            💡 {locale === 'de' ? 'Prüfe die Zeitform: Vergangenheit (pretérito), Gegenwart (presente), Zukunft (futuro), Konditional.' : 'Verifica el tiempo verbal: pasado (pretérito), presente, futuro, condicional.'}
          </p>
        )}
        {c.category === 'preposition' && (
          <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
            💡 {locale === 'de' ? 'Häufige Verben mit Präpositionen: soñar con, pensar en, ir a, venir de, acordarse de.' : 'Verbos comunes con preposiciones: soñar con, pensar en, ir a, venir de, acordarse de.'}
          </p>
        )}
        {c.category === 'gender' && (
          <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
            💡 {locale === 'de' ? 'Maskulin: -o, -or, -ma, -ta (el problema, el doctor). Feminin: -a, -ción, -sión, -dad (la casa, la canción).' : 'Masculino: -o, -or, -ma, -ta (el problema, el doctor). Femenino: -a, -ción, -sión, -dad (la casa, la canción).'}
          </p>
        )}
        {c.category === 'vocabulary' && (
          <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
            💡 {locale === 'de' ? 'Falsche Wortwahl. Achte auf: ser/estar, por/para, muy/mucho, bien/bueno, mal/malo.' : 'Elección de palabra incorrecta. Ojo con: ser/estar, por/para, muy/mucho, bien/bueno, mal/malo.'}
          </p>
        )}
      </div>
    ));
  };

  const formatNewWords = (words: NewWord[], content: string) => {
    if (!words || words.length === 0) return content;

    let result = content;
    words.forEach(word => {
      const regex = new RegExp(`\\*\\*(${word.word})\\*\\$`, 'g');
      result = result.replace(regex, `<span class="new-word" data-word="${word.word}"><strong>$1</strong></span>`);
    });
    return result;
  };

  const renderMessageContent = (message: ChatMessage) => {
    if (message.role === 'user') {
      return <p className="text-gray-900 dark:text-white">{message.content}</p>;
    }

    const formattedContent = formatNewWords(message.newWords || [], message.content);

    return (
      <div className="space-y-3">
        <div
          className="prose prose-sm dark:prose-invert max-w-none"
          dangerouslySetInnerHTML={{ __html: formattedContent }}
        />
        {formatCorrections(message.corrections || [])}

        {/* Tutor hint / scaffolding suggestion */}
        {message.nextHint && (
          <div className="flex items-start gap-2 text-xs p-2 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <Lightbulb className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-blue-800 dark:text-blue-200 mb-1">{t(locale, 'chat.hintLabel')}</p>
              <p className="text-blue-700 dark:text-blue-300">{message.nextHint}</p>
            </div>
          </div>
        )}

        {/* Level signal indicator */}
        {message.levelSignal && message.levelSignal.confidence > 0.5 && (
          <div className="flex items-center gap-2 text-xs p-2 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg">
            <Target className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
            <div>
              <p className="font-medium text-purple-800 dark:text-purple-200">
                {t(locale, 'chat.level')} {message.levelSignal.estimatedLevel}
                <span className="ml-2 text-purple-600 dark:text-purple-400">({Math.round(message.levelSignal.confidence * 100)}%)</span>
              </p>
              <p className="text-purple-700 dark:text-purple-300">{message.levelSignal.reasoning}</p>
            </div>
          </div>
        )}

        {message.modelUsed && (
          <div className="flex items-center justify-between text-xs text-gray-400 dark:text-gray-500 mt-2 pt-2 border-t border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-1">
              <Cpu className="w-3 h-3" />
              <span>{t(locale, 'chat.modelUsed')}: {message.modelUsed}</span>
            </div>
            <button
              onClick={() => speak(message.content, { rate: settings.ttsSpeed, messageId: message.id })}
              className="flex items-center gap-1 text-xs text-primary-600 dark:text-primary-400 hover:underline"
            >
              <Volume2 className="w-3 h-3" />
              <span>{locale === 'de' ? 'Wiederholen' : 'Repetir'}</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  // Handle click on new words
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const wordEl = target.closest('.new-word');
      if (wordEl) {
        const word = wordEl.getAttribute('data-word');
        const lastTutorMessage = [...messages].reverse().find(m => m.role === 'assistant');
        if (word && lastTutorMessage?.newWords) {
          const wordData = lastTutorMessage.newWords.find(w => w.word === word);
          if (wordData) handleWordClick(wordData);
        }
      }
    };

    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [messages, handleWordClick]);

  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <button onClick={onBack} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
            <X className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>
          <div className="flex-1 text-center">
            <h1 className="font-semibold text-gray-900 dark:text-white truncate">
              {session?.topic ? t(locale, `session.topics.${session.topic}`) : t(locale, 'chat.title')}
            </h1>
            {session && (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t(locale, 'chat.level')} {session.currentLevel} • {messages.filter(m => m.role === 'user').length} {t(locale, 'chat.turns')}
              </p>
            )}
            {conversationTopics.length > 0 && (
              <div className="mt-1 flex flex-wrap justify-center gap-1">
                {conversationTopics.map((topic, i) => (
                  <span key={i} className="px-2 py-0.5 text-xs bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded-full border border-primary-100 dark:border-primary-800">
                    {topic}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={handleReplayLast}
              disabled={speaking || messages.filter(m => m.role === 'assistant').length === 0}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50"
              title={t(locale, 'chat.replay')}
            >
              <Volume2 className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
            <button
              onClick={handleCopyLast}
              disabled={messages.filter(m => m.role === 'assistant').length === 0}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50"
              title={t(locale, 'chat.copy')}
            >
              <Copy className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
            <button
              onClick={() => setShowEndConfirm(true)}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-red-500"
              title={t(locale, 'chat.endSession')}
            >
              <MessageSquare className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4" role="log" aria-live="polite">
        {/* Level change notification */}
        {levelChangeNotification && (
          <div className="flex justify-center animate-slide-down">
            <div className={`px-4 py-2 rounded-full text-sm font-medium shadow-lg ${
              levelChangeNotification.direction === 'up'
                ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200'
                : 'bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200'
            }`} role="alert">
              {levelChangeNotification.direction === 'up' ? (
                <>
                  <TrendingUp className="w-4 h-4 inline-block mr-1" />
                  {t(locale, 'chat.levelUp')} {levelChangeNotification.level}
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 inline-block mr-1" />
                  {t(locale, 'chat.levelDown')} {levelChangeNotification.level}
                </>
              )}
            </div>
          </div>
        )}

        {/* Active hint display */}
        {showHint && (
          <div className="flex justify-center animate-slide-down">
            <div className="px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg text-sm shadow-lg max-w-[80%]">
              <div className="flex items-center gap-2 text-blue-800 dark:text-blue-200">
                <Lightbulb className="w-4 h-4" />
                <span className="font-medium">{t(locale, 'chat.hintLabel')}</span>
              </div>
              <p className="text-blue-700 dark:text-blue-300 mt-1">{showHint}</p>
              <button
                onClick={() => setShowHint(null)}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline mt-1"
              >
                {t(locale, 'common.close')}
              </button>
            </div>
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
                <span className="text-xs font-bold">AI</span>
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
                {renderMessageContent(message)}
              </div>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 px-1">
                {new Date(message.timestamp).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        ))}
        {isProcessing && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold">AI</span>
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
        <div ref={messagesEndRef} />
      </div>

      {/* Interim Transcript + speech diagnostics */}
      {isRecording && (
        <div className="px-4 py-2 bg-primary-50 dark:bg-primary-900/20 border-t border-primary-200 dark:border-primary-800 animate-pulse">
          <p className="text-sm text-primary-700 dark:text-primary-300 flex items-center gap-2">
            <Mic className="w-4 h-4 shrink-0" />
            <span className="truncate">{fullTranscript || interimTranscript || t(locale, 'chat.listening')}</span>
          </p>
        </div>
      )}

      {speechError && (
        <div className="px-4 py-2 bg-red-50 dark:bg-red-900/20 border-t border-red-200 dark:border-red-800">
          <p className="text-sm text-red-700 dark:text-red-300">
            {t(locale, 'chat.errors.sttError')}{speechError.message}
            {speechError.code === 'not-allowed' && ` — ${t(locale, 'chat.errors.micPermissionHint')}`}
          </p>
          {speechError.hint && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">{speechError.hint}</p>
          )}
          {sttErrorCount >= 3 && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">{t(locale, 'chat.errors.sttFallbackNotice')}</p>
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

      {/* TTS Error Banner */}
      {ttsError && (
        <div className="px-4 py-3 bg-amber-50 dark:bg-amber-900/30 border-t border-amber-200 dark:border-amber-800" role="alert">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                {t(locale, 'chat.ttsError.title')}
              </p>
              <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">{ttsError.message}</p>
              {ttsError.hint && (
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">{ttsError.hint}</p>
              )}
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">
                {t(locale, 'chat.ttsError.quotaHint')}
              </p>
              <button
                onClick={() => {
                  const lastTutorMessage = [...messages].reverse().find(m => m.role === 'assistant');
                  if (lastTutorMessage) {
                    speak(lastTutorMessage.content, { rate: settings.ttsSpeed, messageId: lastTutorMessage.id });
                  }
                }}
                className="mt-2 text-xs text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1"
              >
                <Volume2 className="w-3 h-3" />
                <span>{t(locale, 'chat.ttsError.retry')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transcript Editor */}
      {showTranscriptEditor && (
        <div className="px-4 py-3 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-200">
          <div className="flex items-start gap-2">
            <textarea
              ref={inputRef}
              value={editedTranscript}
              onChange={(e) => setEditedTranscript(e.target.value)}
              placeholder={t(locale, 'chat.editTranscript')}
              className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none min-h-[60px]"
              rows={3}
            />
            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={handleTranscriptSubmit}
                disabled={!editedTranscript.trim() || isProcessing}
                className="px-4 py-2 bg-primary-500 text-white rounded-lg font-medium hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t(locale, 'chat.send')}
              </button>
              <button
                onClick={() => setShowTranscriptEditor(false)}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                {t(locale, 'chat.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Input Area */}
      <div className="px-4 py-3 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
        <div className="flex items-end gap-2">
          <button
            onClick={isRecording ? handleRecordingStop : handleRecordingStart}
            disabled={!sttSupported || isProcessing}
            className={`p-3 rounded-xl flex-shrink-0 transition-all ${
              isRecording
                ? 'bg-red-500 text-white animate-pulse'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'
            } disabled:opacity-50`}
            aria-label={isRecording ? t(locale, 'chat.stopRecording') : t(locale, 'chat.startRecording')}
          >
            {isRecording ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
          </button>
          <textarea
            ref={inputRef}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder={t(locale, 'chat.placeholder')}
            className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none min-h-[48px] max-h-32"
            rows={1}
            disabled={isProcessing}
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputText.trim() && !editedTranscript || isProcessing}
            className="p-3 bg-primary-500 text-white rounded-xl hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0 transition-colors"
            aria-label={t(locale, 'chat.send')}
          >
            <Send className="w-6 h-6" />
          </button>
        </div>
        {!sttSupported && (
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
            {t(locale, 'chat.sttUnsupported')}
          </p>
        )}
      </div>

      {/* Word Detail Modal */}
      {showWordDetail && selectedWord && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setShowWordDetail(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 max-w-md w-full" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">{selectedWord.word}</h3>
              <button onClick={() => setShowWordDetail(false)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-gray-600 dark:text-gray-400 mb-4">{selectedWord.translation}</p>
            <p className="text-sm text-gray-500 dark:text-gray-500 mb-4 italic">"{selectedWord.example}"</p>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  // Add to vocabulary list
                  setShowWordDetail(false);
                }}
                className="flex-1 py-2 bg-primary-500 text-white rounded-lg font-medium hover:bg-primary-600"
              >
                {t(locale, 'chat.addToVocab')}
              </button>
              <button
                onClick={() => setShowWordDetail(false)}
                className="flex-1 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                {t(locale, 'chat.close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* End Session Confirmation */}
      {showEndConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setShowEndConfirm(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 max-w-md w-full" onClick={e => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{t(locale, 'chat.endConfirm.title')}</h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">{t(locale, 'chat.endConfirm.message')}</p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  onEndSession();
                  setShowEndConfirm(false);
                }}
                className="flex-1 py-2 bg-red-500 text-white rounded-lg font-medium hover:bg-red-600"
              >
                {t(locale, 'chat.endConfirm.confirm')}
              </button>
              <button
                onClick={() => setShowEndConfirm(false)}
                className="flex-1 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                {t(locale, 'chat.endConfirm.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}