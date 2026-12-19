// OpenRouter TTS Implementation with Fish Audio S3 Pro (free)
import { sanitizeText } from './tts-utils';
import { type SpeechOptions, type VoiceOption, type SpeechDebugEvent, type SpeechOutput, type SpeechError } from './speech';

export interface OpenRouterTtsError {
  status: number;
  message: string;
  code: string;
  hint: string;
}

export function getTtsErrorExplanation(status: number, locale: 'de' | 'es' = 'de'): { message: string; hint: string } {
  if (status === 429) {
    return locale === 'de'
      ? { message: 'Tägliches/Minütliches Limit erreicht (429)', hint: 'Kostenloses Limit: 50 Anfragen/Tag (1000 nach $10 Guthaben).' }
      : { message: 'Límite diario/minuto alcanzado (429)', hint: 'Límite gratuito: 50 peticiones/día (1000 tras $10 de créditos).' };
  }
  if (status === 401 || status === 402) {
    return locale === 'de'
      ? { message: 'Ungültiger API-Schlüssel oder unzureichendes Guthaben', hint: 'Bitte überprüfe deinen OpenRouter API-Schlüssel in den Einstellungen.' }
      : { message: 'Clave API inválida o créditos insuficientes', hint: 'Por favor verifica tu clave API de OpenRouter en ajustes.' };
  }
  if (status >= 500) {
    return locale === 'de'
      ? { message: `OpenRouter Serverfehler (${status})`, hint: 'Der TTS-Dienst ist vorübergehend nicht erreichbar.' }
      : { message: `Error del servidor OpenRouter (${status})`, hint: 'El servicio de voz no está disponible temporalmente.' };
  }
  return locale === 'de'
    ? { message: `Netzwerk- oder CORS-Fehler (${status})`, hint: 'Bitte prüfe deine Internetverbindung.' }
    : { message: `Error de red o CORS (${status})`, hint: 'Por favor verifica tu conexión a internet.' };
}

export class OpenRouterSpeechOutput implements SpeechOutput {
  private apiKey: string;
  private speaking = false;
  private paused = false;
  private debugCallback: ((event: SpeechDebugEvent) => void) | null = null;
  private audio: HTMLAudioElement | null = null;
  private blobUrl: string | null = null;
  private audioCache = new Map<string, string>(); // messageId -> blobUrl
  private voices: VoiceOption[] = [];
  private lastError: SpeechError | null = null;
  private errorCallback: ((error: SpeechError) => void) | null = null;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.fetchVoices();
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

  private async fetchVoices(): Promise<void> {
    try {
      const response = await fetch('https://openrouter.ai/api/v1/audio/speech/models/fish-audio/s3-pro:free', {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'HTTP-Referer': window.location.origin,
          'X-Title': 'Habla Spanish Tutor',
        },
      });
      if (response.ok) {
        const data = await response.json();
        // If API returns voices array or object
        if (data && Array.isArray(data.voices)) {
          this.voices = data.voices.map((v: any) => ({
            name: v.id || v.name,
            lang: v.lang || 'es-ES',
            localService: false,
            default: v.default || false,
          }));
        }
      }
    } catch (err) {
      this.emitDebug('fetch-voices-error', { error: err instanceof Error ? err.message : 'Unknown' });
    }

    // Fallback default Spanish voices if API voices couldn't be fetched
    if (this.voices.length === 0) {
      this.voices = [
        { name: 'es-ES', lang: 'es-ES', localService: false, default: true },
        { name: 'es-MX', lang: 'es-MX', localService: false, default: false },
      ];
    }
  }

  async speak(text: string, options: SpeechOptions & { messageId?: string } = {}): Promise<void> {
    this.stop();

    const cleanedText = sanitizeText(text);
    if (!cleanedText) {
      this.speaking = false;
      return;
    }

    const messageId = options.messageId;
    let blobUrl: string | undefined = messageId ? this.audioCache.get(messageId) : undefined;

    this.speaking = true;
    this.paused = false;
    this.lastError = null;

    try {
      if (!blobUrl) {
        const startTime = Date.now();
        this.emitDebug('request-start', { text: cleanedText, model: 'fish-audio/s3-pro:free' });

        const response = await fetch('https://openrouter.ai/api/v1/audio/speech', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': window.location.origin,
            'X-Title': 'Habla Spanish Tutor',
          },
          body: JSON.stringify({
            model: 'fish-audio/s3-pro:free',
            input: cleanedText,
            voice: options.voice || 'es-ES',
            response_format: 'mp3',
          }),
        });

        const duration = Date.now() - startTime;

        if (!response.ok) {
          const errInfo = getTtsErrorExplanation(response.status);
          const speechErr: SpeechError = {
            code: `tts-${response.status}`,
            message: errInfo.message,
            hint: errInfo.hint,
          };
          this.lastError = speechErr;
          if (this.errorCallback) this.errorCallback(speechErr);
          this.emitDebug('request-error', { status: response.status, duration, error: errInfo.message });
          throw new Error(errInfo.message);
        }

        const blob = await response.blob();
        blobUrl = URL.createObjectURL(blob);
        if (messageId) {
          this.audioCache.set(messageId, blobUrl);
        }
        this.emitDebug('request-success', { duration, size: blob.size });
      }

      this.blobUrl = blobUrl;
      this.audio = new Audio(this.blobUrl);

      return new Promise((resolve, reject) => {
        if (!this.audio) {
          this.speaking = false;
          resolve();
          return;
        }

        this.audio.onended = () => {
          this.speaking = false;
          this.paused = false;
          this.emitDebug('playback-end');
          resolve();
        };

        this.audio.onerror = (e) => {
          this.speaking = false;
          this.paused = false;
          const speechErr: SpeechError = {
            code: 'audio-playback-error',
            message: 'Audio playback failed',
            hint: 'Please check your audio settings.',
          };
          this.lastError = speechErr;
          if (this.errorCallback) this.errorCallback(speechErr);
          this.emitDebug('playback-error', { error: e });
          reject(new Error('Audio playback failed'));
        };

        this.audio.play().catch(err => {
          this.speaking = false;
          this.paused = false;
          const speechErr: SpeechError = {
            code: 'audio-play-blocked',
            message: 'Browser blocked audio autoplay',
            hint: 'Click the play button to listen.',
          };
          this.lastError = speechErr;
          if (this.errorCallback) this.errorCallback(speechErr);
          this.emitDebug('play-blocked', { error: err.message });
          reject(err);
        });
      });
    } catch (err) {
      this.speaking = false;
      this.paused = false;
      this.emitDebug('error', { error: err instanceof Error ? err.message : 'Unknown error' });
      throw err;
    }
  }

  stop(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
      this.audio = null;
    }
    // Note: Do not revoke blobUrl immediately if cached in audioCache, or let GC handle cache cleanup.
    // If we created a temporary un-cached blobUrl we can revoke it.
    this.speaking = false;
    this.paused = false;
  }

  pause(): void {
    if (this.audio && this.speaking && !this.paused) {
      this.audio.pause();
      this.paused = true;
    }
  }

  resume(): void {
    if (this.audio && this.paused) {
      this.audio.play();
      this.paused = false;
    }
  }

  getVoices(): VoiceOption[] {
    return this.voices.length > 0 ? this.voices : [
      { name: 'es-ES', lang: 'es-ES', localService: false, default: true },
      { name: 'es-MX', lang: 'es-MX', localService: false, default: false },
    ];
  }

  getAvailableSpanishVoices(): VoiceOption[] {
    return this.getVoices();
  }

  isSpeaking(): boolean {
    return this.speaking;
  }

  isPaused(): boolean {
    return this.paused;
  }

  onDebug(callback: (event: SpeechDebugEvent) => void): void {
    this.debugCallback = callback;
  }

  onError(callback: (error: SpeechError) => void): void {
    this.errorCallback = callback;
  }

  getLastError(): SpeechError | null {
    return this.lastError;
  }
}
