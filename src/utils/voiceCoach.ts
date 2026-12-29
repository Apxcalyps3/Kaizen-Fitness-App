import { Capacitor, registerPlugin } from '@capacitor/core';
import type { VoiceGender } from '../types/workout';

interface VoiceCoachPluginInterface {
  isAvailable(): Promise<{ available: boolean }>;
  speak(options: { text: string; rate?: number; gender?: VoiceGender }): Promise<void>;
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

export function formatFormCue(formTip: string): string {
  const clean = formTip.trim();
  if (!clean) return '';
  return `Form cue: ${clean}`;
}

export function formatTempoCue(phase: 'down' | 'hold' | 'up'): string {
  if (phase === 'down') return 'Lower slowly';
  if (phase === 'hold') return 'Hold steady';
  return 'Drive up';
}

function formatSpokenDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const remSec = safe % 60;
  if (mins > 0 && remSec === 0) {
    return `${mins} minute${mins === 1 ? '' : 's'}`;
  }
  if (mins > 0) {
    return `${mins} minute${mins === 1 ? '' : 's'} ${remSec} seconds`;
  }
  return `${remSec} second${remSec === 1 ? '' : 's'}`;
}

export function formatIntervalPhaseCue(
  phase: 'jog' | 'walk' | 'done',
  durationSeconds: number,
  round?: number,
  totalRounds?: number | null
): string {
  if (phase === 'done') {
    return 'Intervals complete, great work';
  }
  const dur = formatSpokenDuration(durationSeconds);
  const roundLabel =
    typeof round === 'number' && round > 0 && totalRounds
      ? ` Round ${round} of ${totalRounds}.`
      : '';
  if (phase === 'jog') {
    return `Start jogging for ${dur}.${roundLabel}`;
  }
  return `Walk rest for ${dur}.${roundLabel}`;
}

export function formatPaceZoneCue(
  zone: 'too_slow' | 'too_fast' | 'on_target',
  isSpeedMode = false
): string {
  const metric = isSpeedMode ? 'speed' : 'pace';
  if (zone === 'too_slow') return `Slightly under target ${metric}, pick it up`;
  if (zone === 'too_fast') return `Slow down, over target ${metric}`;
  return `Back on target ${metric}`;
}

function selectWebVoice(gender: VoiceGender): SpeechSynthesisVoice | null {
  if (gender === 'system') return null;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices?.() ?? [];
  if (voices.length === 0) return null;

  const maleHints = ['male', 'david', 'mark', 'daniel', 'alex', 'guy', 'james', 'george', 'matthew', 'andrew', 'ryan'];
  const femaleHints = ['female', 'samantha', 'zira', 'karen', 'victoria', 'aria', 'jenny', 'susan', 'hazel', 'emma', 'ava', 'sonia'];
  const hints = gender === 'male' ? maleHints : femaleHints;
  const avoid = gender === 'male' ? 'female' : 'male';

  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  return (
    pool.find((v) => {
      const n = v.name.toLowerCase();
      return hints.some((h) => n.includes(h)) && !n.includes(avoid);
    }) ?? null
  );
}

export function speakCue(
  text: string,
  enabled: boolean,
  gender: VoiceGender = 'system'
): void {
  if (!enabled) return;
  const clean = text.trim();
  if (!clean) return;

  if (isNativeVoiceAvailable()) {
    VoiceCoach.speak({ text: clean, rate: 1.02, gender }).catch(() => {});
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
    utterance.pitch = gender === 'male' ? 0.94 : gender === 'female' ? 1.06 : 1.0;
    const preferred = selectWebVoice(gender);
    if (preferred) utterance.voice = preferred;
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
