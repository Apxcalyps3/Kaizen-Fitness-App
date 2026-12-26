import { Capacitor, registerPlugin } from '@capacitor/core';

interface VoiceCoachPluginInterface {
  isAvailable(): Promise<{ available: boolean }>;
  speak(options: { text: string; rate?: number }): Promise<void>;
  stop(): Promise<void>;
}

const VoiceCoach = registerPlugin<VoiceCoachPluginInterface>('VoiceCoach');

export function isNativeVoiceAvailable(): boolean {
  try {
    return (
      Capacitor.getPlatform() === 'android' &&
      Capacitor.isPluginAvailable('VoiceCoach')
    );
  } catch {
    return false;
  }
}

export function formatGetReadyCue(exerciseName: string): string {
  return `Get ready: ${exerciseName}`;
}

export function formatWorkStartCue(
  exerciseName: string,
  targetLabel: string
): string {
  return `${exerciseName}, ${targetLabel}`;
}

export function formatRestStartCue(
  seconds: number,
  nextExerciseName?: string
): string {
  const safeSeconds = Math.max(0, Math.round(seconds));
  if (nextExerciseName && nextExerciseName.trim()) {
    return `Rest ${safeSeconds} seconds. Up next: ${nextExerciseName.trim()}`;
  }
  return `Rest ${safeSeconds} seconds`;
}

export function formatUpNextCue(nextExerciseName: string): string {
  return `Up next: ${nextExerciseName.trim()}`;
}

export function speakCue(text: string, enabled: boolean): void {
  if (!enabled) return;
  const clean = text.trim();
  if (!clean) return;

  if (isNativeVoiceAvailable()) {
    VoiceCoach.speak({ text: clean, rate: 1.02 }).catch(() => {});
    return;
  }

  try {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      !window.speechSynthesis ||
      typeof window.SpeechSynthesisUtterance === 'undefined'
    ) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(clean);
    utterance.rate = 1.02;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Web Speech API unavailable or blocked; ignore safely.
  }
}

export function stopSpeaking(): void {
  if (isNativeVoiceAvailable()) {
    VoiceCoach.stop().catch(() => {});
    return;
  }

  try {
    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      window.speechSynthesis
    ) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore safely.
  }
}
