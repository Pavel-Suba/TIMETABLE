import type { AppLanguage, VoiceLanguage } from '../i18n/translations';
import { synthesizeGeminiSpeech } from './aiClient';
import type { AiSettings } from './types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isWebSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isMediaRecorderSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

export function resolveSpeechLocale(voiceLang: VoiceLanguage, appLang: AppLanguage): string {
  if (voiceLang === 'cs') return 'cs-CZ';
  if (voiceLang === 'en') return 'en-US';
  return appLang === 'en' ? 'en-US' : 'cs-CZ';
}

export interface LiveDictationController {
  stop: () => void;
  abort: () => void;
}

/**
 * Spustí živé diktování (styl Win+H) přes Web Speech API s průběžným streamováním výsledků.
 */
export function startLiveSpeechRecognition(params: {
  locale: string;
  initialPrefix?: string;
  onUpdate: (fullText: string, interimText: string) => void;
  onEnd: (finalText: string) => void;
  onError: (errorMessage: string) => void;
}): LiveDictationController {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    throw new Error('Web Speech API is not supported in this browser.');
  }

  const recognition = new Ctor();
  recognition.lang = params.locale;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  const prefix = params.initialPrefix?.trim() ? `${params.initialPrefix.trim()} ` : '';
  let finalTranscript = '';
  let lastInterim = '';
  let manualStop = false;
  let aborted = false;

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const text = result[0]?.transcript ?? '';
      if (result.isFinal) {
        finalTranscript += `${text} `;
      } else {
        interim += text;
      }
    }
    lastInterim = interim;
    const combined = `${prefix}${finalTranscript}${interim}`.replace(/\s+/g, ' ').trim();
    params.onUpdate(combined, interim);
  };

  recognition.onerror = (ev) => {
    if (ev.error === 'aborted' || (manualStop && ev.error === 'no-speech')) {
      return;
    }
    params.onError(ev.error || 'speech-recognition-error');
  };

  recognition.onend = () => {
    if (aborted) return;
    const finalCombined = `${prefix}${finalTranscript}${lastInterim}`.replace(/\s+/g, ' ').trim();
    params.onEnd(finalCombined);
  };

  recognition.start();

  return {
    stop: () => {
      manualStop = true;
      try {
        recognition.stop();
      } catch {
        // ignore if already stopped
      }
    },
    abort: () => {
      aborted = true;
      try {
        recognition.abort();
      } catch {
        // ignore
      }
    },
  };
}

export interface AudioRecorderController {
  stop: () => Promise<{ base64: string; mimeType: string }>;
  abort: () => void;
}

/**
 * Fallback nahrávání audia pro prohlížeče bez Web Speech API (odesílá se do gemini-transcribe-1).
 */
export async function startFallbackAudioRecording(): Promise<AudioRecorderController> {
  if (!isMediaRecorderSupported()) {
    throw new Error('Audio recording is not supported in this browser.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
    ? 'audio/webm;codecs=opus'
    : MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

  const recorder = preferredMime
    ? new MediaRecorder(stream, { mimeType: preferredMime })
    : new MediaRecorder(stream);

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const cleanupStream = () => {
    stream.getTracks().forEach((track) => track.stop());
  };

  recorder.start(250);

  return {
    stop: () =>
      new Promise<{ base64: string; mimeType: string }>((resolve, reject) => {
        recorder.onstop = () => {
          cleanupStream();
          const rawMime = recorder.mimeType || preferredMime || 'audio/webm';
          const cleanMime = rawMime.split(';')[0] || 'audio/webm';
          const blob = new Blob(chunks, { type: cleanMime });
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = typeof reader.result === 'string' ? reader.result : '';
            const base64 = result.includes(',') ? result.split(',')[1] : result;
            resolve({ base64, mimeType: cleanMime });
          };
          reader.onerror = () => reject(new Error('Failed to encode recorded audio.'));
          reader.readAsDataURL(blob);
        };
        recorder.onerror = () => {
          cleanupStream();
          reject(new Error('Audio recording failed.'));
        };
        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          cleanupStream();
          resolve({ base64: '', mimeType: 'audio/webm' });
        }
      }),
    abort: () => {
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // ignore
      }
      cleanupStream();
    },
  };
}

let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.src = '';
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
}

function pickBestBrowserVoice(language: AppLanguage): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const prefix = language === 'cs' ? 'cs' : 'en';
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (!matching.length) return null;

  // Prefer Google / Natural / Online voices when available
  const preferred =
    matching.find((v) => /google|natural|neural|zuzana|vlasta|samantha|aria/i.test(v.name)) ??
    matching.find((v) => v.localService) ??
    matching[0];
  return preferred ?? null;
}

export function speakWithBrowserTts(
  text: string,
  language: AppLanguage,
  callbacks?: { onStart?: () => void; onEnd?: () => void }
): void {
  stopSpeaking();
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    callbacks?.onEnd?.();
    return;
  }

  const utterance = new SpeechSynthesisUtterance(text.trim());
  utterance.lang = language === 'cs' ? 'cs-CZ' : 'en-US';
  utterance.rate = 1.03;
  utterance.pitch = 1.0;

  const voice = pickBestBrowserVoice(language);
  if (voice) {
    utterance.voice = voice;
  }

  utterance.onstart = () => callbacks?.onStart?.();
  utterance.onend = () => callbacks?.onEnd?.();
  utterance.onerror = () => callbacks?.onEnd?.();

  window.speechSynthesis.speak(utterance);
}

/**
 * Přehraje hlasovou odpověď agenta:
 * - výchozí: prohlížečová SpeechSynthesis (zdarma, okamžitě)
 * - volitelně: Gemini TTS (gemini-3.8-flash-lite-tts) s automatickým fallbackem na prohlížeč při chybě.
 */
export async function speakAssistantReply(params: {
  text: string;
  language: AppLanguage;
  settings: AiSettings;
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<void> {
  const cleanText = params.text.replace(/[*_`#]/g, '').trim();
  if (!cleanText) {
    params.onEnd?.();
    return;
  }

  stopSpeaking();

  if (params.settings.ttsEngine === 'gemini') {
    try {
      const tts = await synthesizeGeminiSpeech(params.settings, cleanText, params.language);
      const bytes = Uint8Array.from(atob(tts.audioBase64), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: tts.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      activeAudioUrl = url;
      const audio = new Audio(url);
      activeAudioEl = audio;

      audio.onplay = () => params.onStart?.();
      audio.onended = () => {
        stopSpeaking();
        params.onEnd?.();
      };
      audio.onerror = () => {
        stopSpeaking();
        speakWithBrowserTts(cleanText, params.language, {
          onStart: params.onStart,
          onEnd: params.onEnd,
        });
      };

      await audio.play();
      return;
    } catch {
      // Fallback transparently to browser speech synthesis
    }
  }

  speakWithBrowserTts(cleanText, params.language, {
    onStart: params.onStart,
    onEnd: params.onEnd,
  });
}
