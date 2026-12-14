// Speech interfaces and browser implementations

export interface SpeechInput {
  start(): Promise<void>;
  stop(): Promise<void>;
  onResult(callback: (transcript: string, isFinal: boolean, confidence: number) => void): void;
  onError(callback: (error: SpeechError) => void): void;
  onEnd(callback: () => void): void;
  onDebug(callback: (event: SpeechDebugEvent) => void): void;
  isListening(): boolean;
  getSupportedLanguages(): string[];
  setLanguage(lang: string): void;
}

export interface SpeechOutput {
  speak(text: string, options?: SpeechOptions): Promise<void>;
  stop(): void;
  pause(): void;
  resume(): void;
  getVoices(): VoiceOption[];
  getAvailableSpanishVoices(): VoiceOption[];
  isSpeaking(): boolean;
  isPaused(): boolean;
}

export interface SpeechOptions {
  voice?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  lang?: string;
}

export interface SpeechError {
  code: string;
  message: string;
  hint?: string;
}

export interface SpeechDebugEvent {
  event: string;
  timestamp: number;
  data?: any;
}

export interface VoiceOption {
  name: string;
  lang: string;
  localService: boolean;
  default: boolean;
  voiceURI?: string;
}

// Browser Speech Recognition Implementation
export class BrowserSpeechInput implements SpeechInput {
  private recognition: any = null;
  private resultCallback: ((transcript: string, isFinal: boolean, confidence: number) => void) | null = null;
  private errorCallback: ((error: SpeechError) => void) | null = null;
  private endCallback: (() => void) | null = null;
  private debugCallback: ((event: SpeechDebugEvent) => void) | null = null;
  private listening = false;
  private wantListening = false;
  private restartAttempts = 0;
  private maxRestartAttempts = 5;
  private lang = 'es-MX';

  constructor(lang?: string) {
    if (lang) this.lang = lang;
    this.initRecognition();
  }

  private emitDebug(event: string, data?: any): void {
    if (this.debugCallback) {
      this.debugCallback({
        event,
        timestamp: Date.now(),
        data,
      });
    }
  }

  private initRecognition(): void {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn('SpeechRecognition not available');
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.lang = this.lang;
    this.recognition.continuous = false; // continuous=false per requirements for reliable Mobile Chrome events
    this.recognition.interimResults = true;
    this.recognition.maxAlternatives = 1;

    // Register all standard SpeechRecognition events for diagnostics
    this.recognition.onstart = () => {
      this.listening = true;
      this.emitDebug('start', { lang: this.lang });
    };

    this.recognition.onaudiostart = () => {
      this.emitDebug('audiostart');
    };

    this.recognition.onsoundstart = () => {
      this.emitDebug('soundstart');
    };

    this.recognition.onspeechstart = () => {
      this.emitDebug('speechstart');
    };

    this.recognition.onresult = (event: any) => {
      this.restartAttempts = 0; // Reset restart counter on successful audio result
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0].transcript;
        const confidence = result[0].confidence || 0;
        const isFinal = result.isFinal;

        this.emitDebug('result', {
          resultIndex: i,
          transcript,
          isFinal,
          confidence,
        });

        if (this.resultCallback) {
          this.resultCallback(transcript, isFinal, confidence);
        }
      }
    };

    this.recognition.onnomatch = () => {
      this.emitDebug('nomatch');
    };

    this.recognition.onerror = (event: any) => {
      const errCode = event.error || 'unknown';
      const errMsg = this.getErrorMessage(errCode);
      const errHint = this.getErrorHint(errCode);

      this.emitDebug('error', {
        code: errCode,
        message: event.message || errMsg,
      });

      // Stop auto-restart on fatal errors
      if (['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'].includes(errCode)) {
        this.wantListening = false;
      }

      if (this.errorCallback) {
        this.errorCallback({
          code: errCode,
          message: errMsg,
          hint: errHint,
        });
      }
    };

    this.recognition.onspeechend = () => {
      this.emitDebug('speechend');
    };

    this.recognition.onsoundend = () => {
      this.emitDebug('soundend');
    };

    this.recognition.onaudioend = () => {
      this.emitDebug('audioend');
    };

    this.recognition.onend = () => {
      this.listening = false;
      this.emitDebug('end', { wantListening: this.wantListening, restartAttempts: this.restartAttempts });

      // Clean auto-restart on Android Chrome if recognition ended but user didn't press stop
      if (this.wantListening && this.restartAttempts < this.maxRestartAttempts) {
        this.restartAttempts++;
        setTimeout(() => {
          if (this.wantListening && !this.listening) {
            this.emitDebug('restarting', { attempt: this.restartAttempts });
            try {
              this.recognition.start();
            } catch (e) {
              this.emitDebug('restart_error', { error: (e as Error).message });
              this.listening = false;
              this.wantListening = false;
              if (this.endCallback) this.endCallback();
            }
          }
        }, 150);
        return;
      }

      this.wantListening = false;
      if (this.endCallback) {
        this.endCallback();
      }
    };
  }

  private getErrorMessage(error: string): string {
    const messages: Record<string, string> = {
      'no-speech': 'Keine Sprache erkannt',
      'aborted': 'Erkennung abgebrochen',
      'audio-capture': 'Kein Mikrofon gefunden',
      'network': 'Netzwerkfehler bei Spracherkennung',
      'not-allowed': 'Mikrofon-Zugriff verweigert',
      'service-not-allowed': 'Sprachdienst im Browser nicht erlaubt',
      'bad-grammar': 'Grammatikfehler im Format',
      'language-not-supported': 'Sprache nicht unterstützt',
    };
    return messages[error] || `Spracherkennungsfehler: ${error}`;
  }

  private getErrorHint(error: string): string {
    const hints: Record<string, string> = {
      'not-allowed': 'Bitte erlaube die Mikrofon-Berechtigung in den Browser-Einstellungen (Schloss-Symbol neben der URL) und lade die Seite neu.',
      'service-not-allowed': 'Chrome benötigt eine aktive Internetverbindung für die Spracherkennung.',
      'no-speech': 'Sprich etwas lauter oder deutlicher ins Mikrofon.',
      'audio-capture': 'Stelle sicher, dass ein funktionsfähiges Mikrofon angeschlossen und freigegeben ist.',
      'network': 'Prüfe deine Internetverbindung. Chrome-Spracherkennung sendet Audio an Google-Server.',
      'language-not-supported': 'Wähle in den Einstellungen eine andere Spanisch-Variante.',
    };
    return hints[error] || 'Versuche es erneut oder nutze die Texteingabe.';
  }

  async start(): Promise<void> {
    if (!this.recognition) {
      throw new Error('SpeechRecognition nicht verfügbar in diesem Browser');
    }

    this.wantListening = true;
    this.restartAttempts = 0;

    try {
      this.recognition.start();
    } catch (e) {
      if ((e as Error).message.includes('already started')) {
        return;
      }
      this.wantListening = false;
      throw e;
    }
  }

  async stop(): Promise<void> {
    this.wantListening = false;
    if (this.recognition && this.listening) {
      this.recognition.stop();
    }
  }

  onResult(callback: (transcript: string, isFinal: boolean, confidence: number) => void): void {
    this.resultCallback = callback;
  }

  onError(callback: (error: SpeechError) => void): void {
    this.errorCallback = callback;
  }

  onEnd(callback: () => void): void {
    this.endCallback = callback;
  }

  onDebug(callback: (event: SpeechDebugEvent) => void): void {
    this.debugCallback = callback;
  }

  isListening(): boolean {
    return this.listening;
  }

  getSupportedLanguages(): string[] {
    return [
      'es-MX', 'es-ES', 'es-US', 'es-AR', 'es-CO',
      'en-US', 'en-GB', 'de-DE', 'fr-FR', 'it-IT', 'pt-BR'
    ];
  }

  setLanguage(lang: string): void {
    this.lang = lang;
    if (this.recognition) {
      this.recognition.lang = lang;
    }
  }
}

// Browser Speech Synthesis Implementation
export class BrowserSpeechOutput implements SpeechOutput {
  private synth: SpeechSynthesis | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private speaking = false;
  private paused = false;

  constructor() {
    if ('speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      this.loadVoices();

      // Voices load asynchronously in some browsers
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => this.loadVoices();
      }
    }
  }

  private loadVoices(): void {
    if (this.synth) {
      this.voices = this.synth.getVoices();
    }
  }

  private getVoiceForLang(lang: string): SpeechSynthesisVoice | null {
    // Prefer exact match
    let voice = this.voices.find(v => v.lang === lang);

    // Fallback to language prefix match (e.g., es-MX -> es-*)
    if (!voice) {
      const prefix = lang.split('-')[0];
      voice = this.voices.find(v => v.lang.startsWith(prefix));
    }

    // Prefer local voices
    if (!voice) {
      voice = this.voices.find(v => v.lang.startsWith('es') && v.localService);
    }

    // Any Spanish voice
    if (!voice) {
      voice = this.voices.find(v => v.lang.startsWith('es'));
    }

    return voice || null;
  }

  async speak(text: string, options: SpeechOptions = {}): Promise<void> {
    if (!this.synth) {
      throw new Error('SpeechSynthesis not available in this browser');
    }

    // Stop any current speech
    this.stop();

    return new Promise((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(text);

      // Set voice
      const lang = options.lang || 'es-MX';
      const voice = options.voice
        ? this.voices.find(v => v.name === options.voice || v.voiceURI === options.voice)
        : this.getVoiceForLang(lang);

      if (voice) {
        utterance.voice = voice;
      }

      utterance.lang = lang;
      utterance.rate = options.rate ?? 1.0;
      utterance.pitch = options.pitch ?? 1.0;
      utterance.volume = options.volume ?? 1.0;

      // this.currentUtterance = utterance;
      this.speaking = true;
      this.paused = false;

      utterance.onend = () => {
        this.speaking = false;
        // this.currentUtterance = null;
        resolve();
      };

      utterance.onerror = (event) => {
        this.speaking = false;
        // this.currentUtterance = null;
        reject(new Error(`SpeechSynthesis error: ${event.error}`));
      };

      this.synth!.speak(utterance);
    });
  }

  stop(): void {
    if (this.synth) {
      this.synth.cancel();
      this.speaking = false;
      this.paused = false;
      // this.currentUtterance = null;
    }
  }

  pause(): void {
    if (this.synth && this.speaking && !this.paused) {
      this.synth.pause();
      this.paused = true;
    }
  }

  resume(): void {
    if (this.synth && this.paused) {
      this.synth.resume();
      this.paused = false;
    }
  }

  getVoices(): VoiceOption[] {
    return this.voices.map(v => ({
      name: v.name,
      lang: v.lang,
      localService: v.localService,
      default: v.default,
      voiceURI: v.voiceURI,
    }));
  }

  isSpeaking(): boolean {
    return this.speaking;
  }

  isPaused(): boolean {
    return this.paused;
  }

  getAvailableSpanishVoices(): VoiceOption[] {
    return this.getVoices().filter(v => v.lang.startsWith('es'));
  }
}

// Factory functions for dependency injection
export function createSpeechInput(lang?: string): SpeechInput {
  return new BrowserSpeechInput(lang);
}

export function createSpeechOutput(): SpeechOutput {
  return new BrowserSpeechOutput();
}

// Feature detection
export function isSpeechRecognitionSupported(): boolean {
  return 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
}

export function isSpeechSynthesisSupported(): boolean {
  return 'speechSynthesis' in window;
}