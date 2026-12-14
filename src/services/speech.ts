// Speech interfaces and browser implementations

export interface SpeechInput {
  start(): Promise<void>;
  stop(): Promise<void>;
  onResult(callback: (transcript: string, isFinal: boolean, confidence: number) => void): void;
  onError(callback: (error: SpeechError) => void): void;
  onEnd(callback: () => void): void;
  isListening(): boolean;
  getSupportedLanguages(): string[];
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
  private listening = false;
  private lang = 'es-MX';

  constructor(lang?: string) {
    if (lang) this.lang = lang;
    this.initRecognition();
  }

  private initRecognition(): void {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn('SpeechRecognition not available');
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.lang = this.lang;
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.maxAlternatives = 1;

    this.recognition.onresult = (event: any) => {
      let finalTranscript = '';
      let interimTranscript = '';
      let confidence = 0;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0].transcript;
        confidence = result[0].confidence || 0;

        if (result.isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (this.resultCallback) {
        if (finalTranscript) {
          this.resultCallback(finalTranscript, true, confidence);
        } else if (interimTranscript) {
          this.resultCallback(interimTranscript, false, confidence);
        }
      }
    };

    this.recognition.onerror = (event: any) => {
      if (this.errorCallback) {
        this.errorCallback({
          code: event.error,
          message: this.getErrorMessage(event.error),
        });
      }
    };

    this.recognition.onend = () => {
      this.listening = false;
      if (this.endCallback) {
        this.endCallback();
      }
    };

    this.recognition.onstart = () => {
      this.listening = true;
    };
  }

  private getErrorMessage(error: string): string {
    const messages: Record<string, string> = {
      'no-speech': 'Keine Sprache erkannt',
      'aborted': 'Abgebrochen',
      'audio-capture': 'Kein Mikrofon gefunden',
      'network': 'Netzwerkfehler',
      'not-allowed': 'Mikrofon-Zugriff verweigert',
      'service-not-allowed': 'Dienst nicht erlaubt',
      'bad-grammar': 'Grammatikfehler',
      'language-not-supported': 'Sprache nicht unterstützt',
    };
    return messages[error] || `Spracherkennungsfehler: ${error}`;
  }

  async start(): Promise<void> {
    if (!this.recognition) {
      throw new Error('SpeechRecognition not available in this browser');
    }

    try {
      this.recognition.start();
    } catch (e) {
      if ((e as Error).message.includes('already started')) {
        // Already listening, ignore
        return;
      }
      throw e;
    }
  }

  async stop(): Promise<void> {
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

  isListening(): boolean {
    return this.listening;
  }

  getSupportedLanguages(): string[] {
    // Common language codes for speech recognition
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