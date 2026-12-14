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
} from '../services/speech';
import { useSettings } from './useSettings';

export function useSpeechInput(lang: string = 'es-MX') {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const inputRef = useRef<SpeechInput | null>(null);

  useEffect(() => {
    const supported = isSpeechRecognitionSupported();
    setSupported(supported);

    if (supported) {
      inputRef.current = createSpeechInput(lang);

      inputRef.current.onResult((t, isFinal, _confidence) => {
        if (isFinal) {
          setTranscript(prev => prev + ' ' + t);
          setInterimTranscript('');
        } else {
          setInterimTranscript(t);
        }
      });

      inputRef.current.onError((err) => {
        setError(err.message);
        setListening(false);
      });

      inputRef.current.onEnd(() => {
        setListening(false);
      });
    }

    return () => {
      if (inputRef.current) {
        inputRef.current.stop();
      }
    };
  }, [lang]);

  const start = useCallback(async () => {
    if (!inputRef.current || !supported) return;

    setError(null);
    setTranscript('');
    setInterimTranscript('');

    try {
      await inputRef.current.start();
      setListening(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start listening');
    }
  }, [supported]);

  const stop = useCallback(async () => {
    if (!inputRef.current) return;

    try {
      await inputRef.current.stop();
      setListening(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stop listening');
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

  const setTranscriptManually = useCallback((text: string) => {
    setTranscript(text);
    setInterimTranscript('');
  }, []);

  // Callback registration functions
  const onResult = useCallback((callback: (transcript: string, isFinal: boolean, confidence: number) => void) => {
    if (inputRef.current) {
      inputRef.current.onResult(callback);
    }
  }, []);

  const onError = useCallback((callback: (err: SpeechError) => void) => {
    if (inputRef.current) {
      inputRef.current.onError(callback);
    }
  }, []);

  const onEnd = useCallback((callback: () => void) => {
    if (inputRef.current) {
      inputRef.current.onEnd(callback);
    }
  }, []);

  return {
    listening,
    transcript,
    interimTranscript,
    fullTranscript: transcript + interimTranscript,
    error,
    supported,
    start,
    stop,
    toggle,
    clearTranscript,
    setTranscriptManually,
    onResult,
    onError,
    onEnd,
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