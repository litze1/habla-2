// Speech hooks
import { useState, useCallback, useRef, useEffect } from 'react';
import {
  createSpeechInput,
  createSpeechOutput,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  type SpeechInput,
  type SpeechOutput,
  type SpeechOptions,
  type VoiceOption,
  type SpeechError,
  type SpeechDebugEvent,
} from '../services/speech';
import { useSettings } from './useSettings';

export interface UseSpeechInputOptions {
  /** Enable diagnostics: debug events are recorded (last 50) regardless,
   *  but callers should only render them when this is true. */
  debug?: boolean;
}

export function useSpeechInput(lang: string = 'es-MX', options?: UseSpeechInputOptions) {
  const debugEnabled = options?.debug ?? false;
  // Ref so the instance's onDebug callback (wired once) always reads the
  // current toggle value instead of the value from first render.
  const debugEnabledRef = useRef(debugEnabled);
  debugEnabledRef.current = debugEnabled;
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<SpeechError | null>(null);
  const [supported, setSupported] = useState(true);
  const [permissionState, setPermissionState] = useState<PermissionState | 'unknown'>('unknown');
  const [debugLogs, setDebugLogs] = useState<SpeechDebugEvent[]>([]);

  const inputRef = useRef<SpeechInput | null>(null);

  // Check microphone permission status
  const checkPermission = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
      try {
        const result = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        setPermissionState(result.state);
        result.onchange = () => {
          setPermissionState(result.state);
        };
      } catch {
        setPermissionState('unknown');
      }
    }
  }, []);

  useEffect(() => {
    checkPermission();
  }, [checkPermission]);

  // Create input instance lazily once and don't recreate/stop on re-renders
  useEffect(() => {
    const isSupported = isSpeechRecognitionSupported();
    setSupported(isSupported);

    if (isSupported && !inputRef.current) {
      const instance = createSpeechInput(lang);
      inputRef.current = instance;

      instance.onResult((t, isFinal, _confidence) => {
        if (isFinal) {
          setTranscript(prev => (prev ? prev + ' ' + t : t));
          setInterimTranscript('');
        } else {
          setInterimTranscript(t);
        }
      });

      instance.onError((err) => {
        setError(err);
        setListening(false);
        checkPermission();
      });

      instance.onEnd(() => {
        setListening(false);
      });

      instance.onDebug((evt) => {
        if (debugEnabledRef.current) {
          setDebugLogs(prev => [...prev.slice(-49), evt]); // Keep last 50 events
        }
      });
    }

    if (inputRef.current) {
      inputRef.current.setLanguage(lang);
    }

    return () => {
      // Don't stop on re-renders; unmount only when component unmounts
    };
  }, [lang, checkPermission]);

  const start = useCallback(async () => {
    if (!inputRef.current || !supported) return;

    setError(null);
    setTranscript('');
    setInterimTranscript('');
    await checkPermission();

    try {
      await inputRef.current.start();
      setListening(true);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Fehler beim Starten der Spracherkennung';
      setError({
        code: 'start-failed',
        message: errMsg,
        hint: 'Bitte überprüfe die Mikrofon-Berechtigung in deinem Browser.',
      });
      setListening(false);
    }
  }, [supported, checkPermission]);

  const stop = useCallback(async () => {
    if (!inputRef.current) return;

    try {
      await inputRef.current.stop();
      setListening(false);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Fehler beim Stoppen';
      setError({ code: 'stop-failed', message: errMsg });
    }
  }, []);

  const toggle = useCallback(async () => {
    if (listening) {
      await stop();
    } else {
      await start();
    }
  }, [listening, start, stop]);

  const clearTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
  }, []);

  const clearDebugLogs = useCallback(() => {
    setDebugLogs([]);
  }, []);

  const setTranscriptManually = useCallback((text: string) => {
    setTranscript(text);
    setInterimTranscript('');
  }, []);

  return {
    listening,
    transcript,
    interimTranscript,
    fullTranscript: (transcript ? transcript + (interimTranscript ? ' ' + interimTranscript : '') : interimTranscript).trim(),
    error,
    supported,
    permissionState,
    debugLogs: debugEnabled ? debugLogs : [],
    debugEnabled,
    lang,
    start,
    stop,
    toggle,
    clearTranscript,
    clearDebugLogs,
    setTranscriptManually,
  };
}

export function useSpeechOutput() {
  const { settings } = useSettings();
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [supported, setSupported] = useState(true);
  const outputRef = useRef<SpeechOutput | null>(null);

  useEffect(() => {
    const supported = isSpeechSynthesisSupported();
    setSupported(supported);

    if (supported) {
      outputRef.current = createSpeechOutput();

      // Voices load async, wait a bit then update
      const loadVoices = () => {
        if (outputRef.current) {
          setVoices(outputRef.current.getVoices());
        }
      };

      loadVoices();
      // Some browsers need a delay
      setTimeout(loadVoices, 100);

      // Also listen for voiceschanged event
      if ('speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = loadVoices;
      }
    }

    return () => {
      if (outputRef.current) {
        outputRef.current.stop();
      }
    };
  }, []);

  const speak = useCallback(async (text: string, options?: SpeechOptions) => {
    if (!outputRef.current || !supported) return;

    const mergedOptions: SpeechOptions = {
      lang: settings.spanishVariant,
      rate: settings.ttsSpeed,
      voice: settings.ttsVoice || undefined,
      ...options,
    };

    setSpeaking(true);
    setPaused(false);

    try {
      await outputRef.current.speak(text, mergedOptions);
    } catch (err) {
      console.error('TTS error:', err);
    } finally {
      setSpeaking(false);
      setPaused(false);
    }
  }, [settings.spanishVariant, settings.ttsSpeed, settings.ttsVoice, supported]);

  const stop = useCallback(() => {
    if (outputRef.current) {
      outputRef.current.stop();
      setSpeaking(false);
      setPaused(false);
    }
  }, []);

  const pause = useCallback(() => {
    if (outputRef.current) {
      outputRef.current.pause();
      setPaused(true);
    }
  }, []);

  const resume = useCallback(() => {
    if (outputRef.current) {
      outputRef.current.resume();
      setPaused(false);
    }
  }, []);

  const getSpanishVoices = useCallback((): VoiceOption[] => {
    if (!outputRef.current) return [];
    return outputRef.current.getAvailableSpanishVoices();
  }, []);

  return {
    speaking,
    paused,
    voices,
    supported,
    speak,
    stop,
    pause,
    resume,
    getSpanishVoices,
  };
}