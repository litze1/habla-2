// Level Test Page Component - Enhanced with Grammar & Listening
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Target, CheckCircle, Loader2, AlertCircle,
  MessageSquare, Brain, ArrowRight, RotateCcw, Flag, Mic, MicOff,
  Volume2, BookOpen, X, HelpCircle, Zap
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

type TestPhase = 'conversation' | 'grammar' | 'listening' | 'evaluating' | 'complete';

interface GrammarQuestion {
  id: string;
  sentence: string;
  blankIndex: number;
  options: string[];
  correctIndex: number;
  explanation: string;
  focus: string; // e.g., 'ser_estar', 'subjunctive', 'past_tenses', 'por_para'
  level: CEFRLevel;
}

interface ListeningQuestion {
  id: string;
  audioText: string; // Text that would be spoken (for TTS simulation)
  question: string;
  expectedAnswer: string;
  acceptedAnswers: string[];
  explanation: string;
  level: CEFRLevel;
}

const CONVERSATION_TURNS = 6;
const GRAMMAR_QUESTIONS = 4;
const LISTENING_QUESTIONS = 3;

export function LevelTestPage({ locale, onComplete, onBack }: LevelTestPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [currentTurn, setCurrentTurn] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [testComplete, setTestComplete] = useState(false);
  const [finalLevel, setFinalLevel] = useState<CEFRLevel | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Enhanced test state
  const [currentPhase, setCurrentPhase] = useState<TestPhase>('conversation');
  const [grammarQuestions, setGrammarQuestions] = useState<GrammarQuestion[]>([]);
  const [currentGrammarIndex, setCurrentGrammarIndex] = useState(0);
  const [grammarAnswers, setGrammarAnswers] = useState<(number | null)[]>([]);
  const [grammarScore, setGrammarScore] = useState(0);
  const [listeningQuestions, setListeningQuestions] = useState<ListeningQuestion[]>([]);
  const [currentListeningIndex, setCurrentListeningIndex] = useState(0);
  const [listeningAnswers, setListeningAnswers] = useState<string[]>([]);
  const [listeningScore, setListeningScore] = useState(0);
  const [showGrammarExplanation, setShowGrammarExplanation] = useState(false);
  const [showListeningTranscript, setShowListeningTranscript] = useState(false);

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
    if (messages.length === 0 && !testComplete && currentPhase === 'conversation') {
      startLevelTest();
    }
  }, []);

  // Generate grammar questions based on estimated level
  const generateGrammarQuestions = useCallback((level: CEFRLevel): GrammarQuestion[] => {
    const questions: GrammarQuestion[] = [
      // A1 - Ser/Estar
      {
        id: 'g1',
        sentence: 'Yo ___ estudiante de español.',
        blankIndex: 1,
        options: ['soy', 'estoy', 'es', 'está'],
        correctIndex: 0,
        explanation: 'Ser se usa para identidad, profesión, origen. "Soy estudiante" = identidad/profesión.',
        focus: 'ser_estar',
        level: 'A1',
      },
      // A1 - Present tense
      {
        id: 'g2',
        sentence: 'Mis amigos ___ (comer) pizza los viernes.',
        blankIndex: 2,
        options: ['comen', 'comemos', 'como', 'coméis'],
        correctIndex: 0,
        explanation: 'Presente de indicativo, 3ª persona plural: "comen". Mis amigos = ellos.',
        focus: 'present_tense',
        level: 'A1',
      },
      // A2 - Preterite vs Imperfect
      {
        id: 'g3',
        sentence: 'Cuando yo ___ niño, ___ (jugar) en el parque todos los días.',
        blankIndex: 3,
        options: ['era / jugaba', 'fui / jugué', 'estuve / jugué', 'era / juego'],
        correctIndex: 0,
        explanation: 'Imperfecto para descripciones en el pasado ("era niño") y acciones habituales ("jugaba").',
        focus: 'past_tenses',
        level: 'A2',
      },
      // A2 - Por/Para
      {
        id: 'g4',
        sentence: 'Este regalo es ___ ti.',
        blankIndex: 3,
        options: ['por', 'para', 'porque', 'para que'],
        correctIndex: 1,
        explanation: 'Para = destinatario. "Este regalo es para ti" (destination/recipient).',
        focus: 'por_para',
        level: 'A2',
      },
      // B1 - Subjunctive
      {
        id: 'g5',
        sentence: 'Espero que tú ___ (venir) a la fiesta mañana.',
        blankIndex: 3,
        options: ['vienes', 'vengas', 'viniste', 'vendrás'],
        correctIndex: 1,
        explanation: 'Subjuntivo tras "esperar que" + cambio de sujeto. Presente de subjuntivo: "vengas".',
        focus: 'subjunctive',
        level: 'B1',
      },
      // B1 - Conditional
      {
        id: 'g6',
        sentence: 'Si yo ___ (tener) dinero, ___ (viajar) por el mundo.',
        blankIndex: 2,
        options: ['tendría / viajaría', 'tuve / viajé', 'tengo / viajo', 'tendré / viajaré'],
        correctIndex: 0,
        explanation: 'Segunda condicional: si + imperfecto subjuntivo, condicional simple. "Si tuviera, viajaría".',
        focus: 'conditionals',
        level: 'B1',
      },
      // B2 - Advanced subjunctive
      {
        id: 'g7',
        sentence: 'No creo que él ___ (saber) la verdad.',
        blankIndex: 3,
        options: ['sabe', 'sepa', 'supo', 'sabrá'],
        correctIndex: 1,
        explanation: 'Subjuntivo tras "no creer que" (duda/negación). Presente subjuntivo: "sepa".',
        focus: 'subjunctive_advanced',
        level: 'B2',
      },
      // B2 - Pluscuamperfecto subjuntivo
      {
        id: 'g8',
        sentence: 'Si yo ___ (saber) que venías, ___ (preparar) la cena.',
        blankIndex: 1,
        options: ['hubiera sabido / habría preparado', 'supe / preparé', 'sabía / preparaba', 'sabré / prepararé'],
        correctIndex: 0,
        explanation: 'Tercera condicional: si + pluscuamperfecto subjuntivo, condicional compuesto. "Si hubiera sabido, habría preparado".',
        focus: 'conditionals_advanced',
        level: 'B2',
      },
    ];

    // Filter questions appropriate for the level and slightly above
    const levelOrder: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2'];
    const maxLevelIdx = levelOrder.indexOf(level);
    const filtered = questions.filter(q => levelOrder.indexOf(q.level) <= maxLevelIdx + 1);

    // Shuffle and pick required number
    const shuffled = [...filtered].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, GRAMMAR_QUESTIONS);
  }, []);

  // Generate listening questions based on estimated level
  const generateListeningQuestions = useCallback((level: CEFRLevel): ListeningQuestion[] => {
    const questions: ListeningQuestion[] = [
      // A1 - Simple personal info
      {
        id: 'l1',
        audioText: 'Hola, me llamo María. Tengo veinticinco años y soy de México. Vivo en Madrid ahora.',
        question: '¿De dónde es María?',
        expectedAnswer: 'México',
        acceptedAnswers: ['méxico', 'mexico', 'de méxico', 'es de méxico'],
        explanation: 'María dice: "soy de México".',
        level: 'A1',
      },
      // A1 - Daily routine
      {
        id: 'l2',
        audioText: 'Cada mañana me levanto a las siete. Desayuno café con leche y tostadas. Luego voy al trabajo en autobús.',
        question: '¿A qué hora se levanta?',
        expectedAnswer: 'A las siete',
        acceptedAnswers: ['siete', 'las siete', 'a las siete', '7'],
        explanation: 'El audio dice: "me levanto a las siete".',
        level: 'A1',
      },
      // A2 - Past events
      {
        id: 'l3',
        audioText: 'El verano pasado fui a Barcelona con mi familia. Estuvimos allí una semana. Visitamos la Sagrada Familia y comimos paella.',
        question: '¿Cuánto tiempo estuvieron en Barcelona?',
        expectedAnswer: 'Una semana',
        acceptedAnswers: ['una semana', '1 semana', 'siete días', '7 días'],
        explanation: 'El audio dice: "Estuvimos allí una semana".',
        level: 'A2',
      },
      // A2 - Future plans
      {
        id: 'l4',
        audioText: 'Mañana voy a comprar un libro nuevo. Luego voy a encontrarme con mi amiga Ana en el café de la esquina.',
        question: '¿Con quién va a encontrarse mañana?',
        expectedAnswer: 'Ana',
        acceptedAnswers: ['ana', 'su amiga ana', 'con ana'],
        explanation: 'El audio dice: "voy a encontrarme con mi amiga Ana".',
        level: 'A2',
      },
      // B1 - Opinions and hypothetical
      {
        id: 'l5',
        audioText: 'Creo que aprender idiomas es muy importante. Si tuviera más tiempo, estudiaría chino o japonés. Me gustan las culturas asiáticas.',
        question: '¿Qué estudiaría si tuviera más tiempo?',
        expectedAnswer: 'Chino o japonés',
        acceptedAnswers: ['chino', 'japonés', 'chino o japonés', 'idiomas asiáticos'],
        explanation: 'El audio dice: "estudiaría chino o japonés" (condicional).',
        level: 'B1',
      },
      // B1 - Abstract topic
      {
        id: 'l6',
        audioText: 'El cambio climático es un problema grave. Los gobiernos deberían invertir más en energías renovables. Cada persona también puede ayudar reciclando y usando transporte público.',
        question: '¿Qué sugiere el hablante que hagan los gobiernos?',
        expectedAnswer: 'Invertir en energías renovables',
        acceptedAnswers: ['energías renovables', 'invertir más', 'renovables', 'energía renovable'],
        explanation: 'El audio dice: "Los gobiernos deberían invertir más en energías renovables".',
        level: 'B1',
      },
      // B2 - Complex argument
      {
        id: 'l7',
        audioText: 'Aunque la tecnología nos conecta, paradójicamente nos aísla. Pasamos horas en redes sociales pero perdemos la capacidad de conversar cara a cara. Necesitamos encontrar un equilibrio.',
        question: '¿Cuál es la paradoja que menciona el hablante?',
        expectedAnswer: 'La tecnología nos conecta pero nos aísla',
        acceptedAnswers: ['conecta pero aísla', 'paradójicamente nos aísla', 'tecnología nos aísla', 'conecta y aísla'],
        explanation: 'El audio dice: "Aunque la tecnología nos conecta, paradójicamente nos aísla".',
        level: 'B2',
      },
      // B2 - Nuanced opinion
      {
        id: 'l8',
        audioText: 'No es que no me guste mi trabajo, sino que echo de menos la creatividad. Antes pintaba todos los días. Ahora solo tengo tiempo los fines de semana, y a veces ni eso.',
        question: '¿Qué echa de menos el hablante?',
        expectedAnswer: 'La creatividad / pintar',
        acceptedAnswers: ['creatividad', 'pintar', 'pintar todos los días', 'la creatividad de pintar'],
        explanation: 'El audio dice: "echo de menos la creatividad. Antes pintaba todos los días".',
        level: 'B2',
      },
    ];

    const levelOrder: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2'];
    const maxLevelIdx = levelOrder.indexOf(level);
    const filtered = questions.filter(q => levelOrder.indexOf(q.level) <= maxLevelIdx + 1);

    const shuffled = [...filtered].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, LISTENING_QUESTIONS);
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
      speak(response.reply, { messageId: tutorMessage.id });
    } catch (err) {
      console.error('Level test start error:', err);
      setError(t(locale, 'levelTest.errors.failed') + (err instanceof Error ? ` ${err.message}` : ''));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConversationMessage = useCallback(async () => {
    if (!inputText.trim() || isProcessing || testComplete || currentPhase !== 'conversation') return;

    const text = inputText.trim();
    setInputText('');
    speech.clearTranscript();
    setIsProcessing(true);
    setError(null);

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
      speak(response.reply, { messageId: tutorMessage.id });

      if (currentTurn >= CONVERSATION_TURNS - 1) {
        // Move to grammar phase
        setCurrentPhase('grammar');
        const estimatedLevel = response.levelSignal?.estimatedLevel || 'A1';
        setGrammarQuestions(generateGrammarQuestions(estimatedLevel));
        setGrammarAnswers(new Array(GRAMMAR_QUESTIONS).fill(null));
        setCurrentGrammarIndex(0);
      }
    } catch (err) {
      console.error('Level test message error:', err);
      setError(t(locale, 'levelTest.errors.failed') + (err instanceof Error ? ` ${err.message}` : ''));
    } finally {
      setIsProcessing(false);
    }
  }, [inputText, isProcessing, testComplete, currentPhase, currentTurn, sendMessage, speak, locale, speech, generateGrammarQuestions]);

  const handleGrammarAnswer = useCallback((selectedIndex: number) => {
    if (showGrammarExplanation) return;

    const newAnswers = [...grammarAnswers];
    newAnswers[currentGrammarIndex] = selectedIndex;
    setGrammarAnswers(newAnswers);
    setShowGrammarExplanation(true);

    const question = grammarQuestions[currentGrammarIndex];
    if (selectedIndex === question.correctIndex) {
      setGrammarScore(prev => prev + 1);
    }
  }, [grammarAnswers, currentGrammarIndex, grammarQuestions, showGrammarExplanation]);

  const handleGrammarNext = useCallback(() => {
    if (currentGrammarIndex < grammarQuestions.length - 1) {
      setCurrentGrammarIndex(prev => prev + 1);
      setShowGrammarExplanation(false);
    } else {
      // Move to listening phase
      setCurrentPhase('listening');
      const estimatedLevel = messagesRef.current.find(m => m.role === 'assistant' && m.levelSignal)?.levelSignal?.estimatedLevel || 'A1';
      setListeningQuestions(generateListeningQuestions(estimatedLevel));
      setListeningAnswers(new Array(LISTENING_QUESTIONS).fill(''));
      setCurrentListeningIndex(0);
    }
  }, [currentGrammarIndex, grammarQuestions.length, generateListeningQuestions]);

  const handleListeningSubmit = useCallback(() => {
    if (!listeningAnswers[currentListeningIndex].trim()) return;

    setShowListeningTranscript(true);
    const question = listeningQuestions[currentListeningIndex];
    const userAnswer = listeningAnswers[currentListeningIndex].toLowerCase().trim();
    const isCorrect = question.acceptedAnswers.some(a => userAnswer.includes(a.toLowerCase()));

    if (isCorrect) {
      setListeningScore(prev => prev + 1);
    }
  }, [listeningAnswers, currentListeningIndex, listeningQuestions]);

  const handleListeningNext = useCallback(() => {
    if (currentListeningIndex < listeningQuestions.length - 1) {
      setCurrentListeningIndex(prev => prev + 1);
      setShowListeningTranscript(false);
    } else {
      // Move to evaluation
      setCurrentPhase('evaluating');
      completeLevelTest();
    }
  }, [currentListeningIndex, listeningQuestions.length]);

  const handleListeningAnswerChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newAnswers = [...listeningAnswers];
    newAnswers[currentListeningIndex] = e.target.value;
    setListeningAnswers(newAnswers);
  }, [listeningAnswers, currentListeningIndex]);

  const playListeningAudio = useCallback((text: string) => {
    speak(text, { rate: 0.8, messageId: `listening-${currentListeningIndex}` });
  }, [speak, currentListeningIndex]);

  const completeLevelTest = async () => {
    setIsProcessing(true);
    try {
      const currentMessages = messagesRef.current;
      const conversationHistory = currentMessages
        .filter(m => m.role === 'user')
        .map(m => m.content)
        .join('\n');

      const response = await tutor.estimateLevel(conversationHistory, currentTurn);

      // Combine conversation level signal with grammar/listening scores
      const grammarWeight = 0.5;
      const listeningWeight = 0.5;

      const grammarPercent = grammarQuestions.length > 0 ? grammarScore / grammarQuestions.length : 0;
      const listeningPercent = listeningQuestions.length > 0 ? listeningScore / listeningQuestions.length : 0;

      // Adjust level based on grammar/listening performance
      let adjustedLevel = response.estimatedLevel;
      const levelOrder: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2'];
      let levelIdx = levelOrder.indexOf(adjustedLevel);

      // If grammar/listening significantly different, adjust
      const combinedScore = grammarPercent * grammarWeight + listeningPercent * listeningWeight;
      if (combinedScore < 0.4 && levelIdx > 0) {
        levelIdx -= 1; // Drop a level
      } else if (combinedScore > 0.85 && levelIdx < levelOrder.length - 1) {
        levelIdx += 1; // Raise a level
      }
      adjustedLevel = levelOrder[levelIdx];

      setFinalLevel(adjustedLevel);
      setTestComplete(true);
      setShowResult(true);
      setCurrentPhase('complete');

      await updateProfile({
        estimatedLevel: adjustedLevel,
        lastSessionDate: Date.now(),
      });

      const session = await createSession('everyday', 'A1');
      session.messages = currentMessages;
      session.endedAt = Date.now();
      session.currentLevel = adjustedLevel;
      session.levelAtEnd = adjustedLevel;
      session.status = 'level_test';
      await db.sessions.put(session);

    } catch (err) {
      console.error('Level estimation error:', err);
      const fallbackLevel = estimateFallbackLevel(currentTurn, grammarScore, listeningScore);
      setFinalLevel(fallbackLevel);
      setTestComplete(true);
      setShowResult(true);
      setCurrentPhase('complete');

      await updateProfile({
        estimatedLevel: fallbackLevel,
        lastSessionDate: Date.now(),
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const estimateFallbackLevel = (turns: number, grammarScore: number, listeningScore: number): CEFRLevel => {
    const grammarPercent = grammarQuestions.length > 0 ? grammarScore / grammarQuestions.length : 0;
    const listeningPercent = listeningQuestions.length > 0 ? listeningScore / listeningQuestions.length : 0;
    const avgScore = (grammarPercent + listeningPercent) / 2;

    if (turns <= 4 || avgScore < 0.3) return 'A1';
    if (turns <= 5 || avgScore < 0.5) return 'A2';
    if (turns <= 6 || avgScore < 0.7) return 'B1';
    return 'B2';
  };

  const handleRetry = () => {
    setMessages([]);
    setCurrentTurn(0);
    setTestComplete(false);
    setFinalLevel(null);
    setShowResult(false);
    setError(null);
    setCurrentPhase('conversation');
    setGrammarQuestions([]);
    setCurrentGrammarIndex(0);
    setGrammarAnswers([]);
    setGrammarScore(0);
    setListeningQuestions([]);
    setCurrentListeningIndex(0);
    setListeningAnswers([]);
    setListeningScore(0);
    setShowGrammarExplanation(false);
    setShowListeningTranscript(false);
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

  const getProgressPercent = useMemo(() => {
    if (testComplete) return 100;
    switch (currentPhase) {
      case 'conversation':
        return (currentTurn / CONVERSATION_TURNS) * 33;
      case 'grammar':
        return 33 + ((currentGrammarIndex + 1) / grammarQuestions.length) * 33;
      case 'listening':
        return 66 + ((currentListeningIndex + 1) / listeningQuestions.length) * 33;
      case 'evaluating':
        return 95;
      default:
        return 0;
    }
  }, [currentPhase, currentTurn, currentGrammarIndex, grammarQuestions.length, currentListeningIndex, listeningQuestions.length, testComplete]);

  const currentGrammarQuestion = grammarQuestions[currentGrammarIndex];
  const currentListeningQuestion = listeningQuestions[currentListeningIndex];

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
                {t(locale, `levelTest.phaseIndicator.${currentPhase}`) || ''}
              </p>
            )}
          </div>
          <div className="w-10" />
        </div>

        {/* Progress Bar */}
        <div className="mt-2 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-primary-500 transition-all duration-500"
            style={{ width: `${getProgressPercent}%` }}
          />
        </div>
      </header>

      {/* Messages / Exercises */}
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

        {/* Conversation Phase */}
        {currentPhase === 'conversation' && (
          <>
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
          </>
        )}

        {/* Grammar Phase */}
        {currentPhase === 'grammar' && currentGrammarQuestion && (
          <div className="max-w-2xl mx-auto">
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <BookOpen className="w-5 h-5 text-primary-500" />
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {t(locale, 'levelTest.grammar.prompt')}
                </h3>
              </div>

              <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-xl">
                <p className="text-lg text-gray-900 dark:text-white font-medium">
                  {currentGrammarQuestion.sentence.split('___').map((part, i) => (
                    <span key={i} className={i === currentGrammarQuestion.blankIndex ? 'text-primary-600 dark:text-primary-400 underline' : ''}>
                      {part}{i === currentGrammarQuestion.blankIndex ? ' _____ ' : ''}
                    </span>
                  ))}
                </p>
              </div>

              <div className="space-y-2 mb-4">
                {currentGrammarQuestion.options.map((option, i) => (
                  <button
                    key={i}
                    onClick={() => handleGrammarAnswer(i)}
                    disabled={showGrammarExplanation}
                    className={`w-full px-4 py-3 rounded-xl text-left transition-all ${
                      showGrammarExplanation
                        ? i === currentGrammarQuestion.correctIndex
                          ? 'bg-green-50 dark:bg-green-900/30 border-2 border-green-500'
                          : grammarAnswers[currentGrammarIndex] === i
                          ? 'bg-red-50 dark:bg-red-900/30 border-2 border-red-500'
                          : 'bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 opacity-50'
                        : 'bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 hover:border-primary-300 dark:hover:border-primary-700 hover:bg-primary-50 dark:hover:bg-primary-900/20'
                    }`}
                  >
                    <span className="font-medium text-gray-900 dark:text-white">{option}</span>
                    {showGrammarExplanation && i === currentGrammarQuestion.correctIndex && (
                      <CheckCircle className="w-5 h-5 text-green-500 ml-2 inline" />
                    )}
                    {showGrammarExplanation && grammarAnswers[currentGrammarIndex] === i && i !== currentGrammarQuestion.correctIndex && (
                      <X className="w-5 h-5 text-red-500 ml-2 inline" />
                    )}
                  </button>
                ))}
              </div>

              {showGrammarExplanation && (
                <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl animate-slide-down">
                  <div className="flex items-center gap-2 text-blue-800 dark:text-blue-200 mb-2">
                    <HelpCircle className="w-5 h-5" />
                    <span className="font-medium">{t(locale, 'levelTest.grammar.explanation')}</span>
                  </div>
                  <p className="text-blue-700 dark:text-blue-300">{currentGrammarQuestion.explanation}</p>
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                    {t(locale, 'levelTest.grammarFocus')}: {currentGrammarQuestion.focus.replace('_', ' ')}
                  </p>
                </div>
              )}

              <div className="flex justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {currentGrammarIndex + 1} / {grammarQuestions.length}
                </span>
                <button
                  onClick={handleGrammarNext}
                  disabled={!showGrammarExplanation}
                  className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                    showGrammarExplanation
                      ? 'bg-primary-500 text-white hover:bg-primary-600'
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                  }`}
                >
                  {currentGrammarIndex === grammarQuestions.length - 1
                    ? t(locale, 'levelTest.grammar.next').replace('Nächste', 'Weiter zum').replace('Siguiente', 'Continuar a')
                    : t(locale, 'levelTest.grammar.next')}
                  <ArrowRight className="w-4 h-4 inline ml-1" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Listening Phase */}
        {currentPhase === 'listening' && currentListeningQuestion && (
          <div className="max-w-2xl mx-auto">
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <Volume2 className="w-5 h-5 text-primary-500" />
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {t(locale, 'levelTest.listening.prompt')}
                </h3>
              </div>

              <div className="mb-6 space-y-4">
                <button
                  onClick={() => playListeningAudio(currentListeningQuestion.audioText)}
                  className="w-full px-6 py-4 bg-primary-500 text-white rounded-xl font-medium hover:bg-primary-600 transition-colors flex items-center justify-center gap-2"
                >
                  {showListeningTranscript ? <RotateCcw className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  <span>{showListeningTranscript ? t(locale, 'levelTest.listening.replayAudio') : t(locale, 'levelTest.listening.playAudio')}</span>
                </button>

                <p className="text-gray-700 dark:text-gray-300 text-center">{currentListeningQuestion.question}</p>

                <textarea
                  value={listeningAnswers[currentListeningIndex]}
                  onChange={handleListeningAnswerChange}
                  placeholder={t(locale, 'levelTest.listening.yourAnswer')}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none min-h-[100px]"
                  rows={3}
                  disabled={showListeningTranscript}
                />

                <button
                  onClick={showListeningTranscript ? handleListeningNext : handleListeningSubmit}
                  disabled={!listeningAnswers[currentListeningIndex].trim() && !showListeningTranscript}
                  className={`w-full px-6 py-3 rounded-xl font-medium transition-colors ${
                    showListeningTranscript
                      ? 'bg-primary-500 text-white hover:bg-primary-600'
                      : 'bg-green-500 text-white hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed'
                  }`}
                >
                  {showListeningTranscript
                    ? currentListeningIndex === listeningQuestions.length - 1
                      ? t(locale, 'levelTest.grammar.next').replace('Nächste', 'Auswerten').replace('Siguiente', 'Evaluar')
                      : t(locale, 'levelTest.grammar.next')
                    : t(locale, 'levelTest.listening.submit')}
                  <ArrowRight className="w-4 h-4 inline ml-1" />
                </button>
              </div>

              {showListeningTranscript && (
                <div className={`p-4 rounded-xl animate-slide-down ${
                  listeningAnswers[currentListeningIndex].toLowerCase().trim().split(' ').some(w =>
                    currentListeningQuestion.acceptedAnswers.some(a => a.toLowerCase().includes(w))
                  ) ? 'bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800' : 'bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800'
                }`}>
                  <div className="flex items-center gap-2 mb-2">
                    {listeningAnswers[currentListeningIndex].toLowerCase().trim().split(' ').some(w =>
                      currentListeningQuestion.acceptedAnswers.some(a => a.toLowerCase().includes(w))
                    ) ? (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    ) : (
                      <X className="w-5 h-5 text-red-500" />
                    )}
                    <span className="font-medium text-gray-900 dark:text-white">
                      {listeningAnswers[currentListeningIndex].toLowerCase().trim().split(' ').some(w =>
                        currentListeningQuestion.acceptedAnswers.some(a => a.toLowerCase().includes(w))
                      ) ? t(locale, 'levelTest.listening.correct') : t(locale, 'levelTest.listening.incorrect')}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">
                    <span className="font-medium">{t(locale, 'levelTest.listening.transcript')}</span> {currentListeningQuestion.audioText}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    <span className="font-medium">{t(locale, 'levelTest.grammar.explanation')}</span> {currentListeningQuestion.explanation}
                  </p>
                </div>
              )}

              <div className="flex justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {currentListeningIndex + 1} / {listeningQuestions.length}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Evaluating Phase */}
        {currentPhase === 'evaluating' && (
          <div className="flex justify-center items-center h-64">
            <div className="text-center">
              <Loader2 className="w-12 h-12 text-primary-500 animate-spin mx-auto mb-4" />
              <p className="text-gray-700 dark:text-gray-300 text-lg">{t(locale, 'levelTest.evaluating')}</p>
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

            <div className="bg-gray-50 dark:bg-gray-700 rounded-xl p-4 mb-6">
              <h3 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                <Zap className="w-4 h-4 text-primary-500" />
                {t(locale, 'levelTest.exerciseTypes.conversation')}: {currentTurn} {t(locale, 'chat.turns')}
              </h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="text-center p-2 bg-white dark:bg-gray-800 rounded">
                  <p className="font-bold text-primary-600 dark:text-primary-400">{grammarScore}/{grammarQuestions.length}</p>
                  <p className="text-gray-500 dark:text-gray-400">{t(locale, 'levelTest.exerciseTypes.grammar')}</p>
                </div>
                <div className="text-center p-2 bg-white dark:bg-gray-800 rounded">
                  <p className="font-bold text-primary-600 dark:text-primary-400">{listeningScore}/{listeningQuestions.length}</p>
                  <p className="text-gray-500 dark:text-gray-400">{t(locale, 'levelTest.exerciseTypes.listening')}</p>
                </div>
              </div>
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

      {/* Input Area - only for conversation phase */}
      {(currentPhase === 'conversation' && !testComplete && !showResult) && (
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
                  handleConversationMessage();
                }
              }}
              placeholder={isRecording ? t(locale, 'chat.speaking') : t(locale, 'levelTest.placeholder')}
              className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none min-h-[48px] max-h-32"
              rows={1}
              disabled={isProcessing}
              autoFocus
            />
            <button
              onClick={handleConversationMessage}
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