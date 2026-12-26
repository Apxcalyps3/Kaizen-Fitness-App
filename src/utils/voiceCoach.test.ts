import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  formatGetReadyCue,
  formatRestStartCue,
  formatUpNextCue,
  formatWorkStartCue,
  speakCue,
  stopSpeaking,
} from './voiceCoach';

describe('voiceCoach utilities', () => {
  const originalSpeechSynthesis = (
    window as unknown as { speechSynthesis?: SpeechSynthesis }
  ).speechSynthesis;
  const originalUtterance = (
    window as unknown as { SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance }
  ).SpeechSynthesisUtterance;

  let cancelMock: ReturnType<typeof vi.fn>;
  let speakMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    cancelMock = vi.fn();
    speakMock = vi.fn();

    class MockUtterance {
      text: string;
      rate = 1;
      pitch = 1;
      constructor(text: string) {
        this.text = text;
      }
    }

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: {
        cancel: cancelMock,
        speak: speakMock,
      },
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      writable: true,
      value: MockUtterance,
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: originalSpeechSynthesis,
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      writable: true,
      value: originalUtterance,
    });
  });

  it('formats crisp spoken cues for workouts and rest transitions', () => {
    expect(formatGetReadyCue('Bench Press')).toBe('Get ready: Bench Press');
    expect(formatWorkStartCue('Plank', '45 seconds')).toBe('Plank, 45 seconds');
    expect(formatRestStartCue(60, 'Push-Ups')).toBe(
      'Rest 60 seconds. Up next: Push-Ups'
    );
    expect(formatRestStartCue(45)).toBe('Rest 45 seconds');
    expect(formatUpNextCue('Seated Cable Row')).toBe('Up next: Seated Cable Row');
  });

  it('cancels active speech before speaking and skips when disabled or blank', () => {
    speakCue('Should not speak', false);
    speakCue('   ', true);
    expect(cancelMock).not.toHaveBeenCalled();
    expect(speakMock).not.toHaveBeenCalled();

    speakCue('Halfway', true);
    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(speakMock.mock.calls[0][0].text).toBe('Halfway');
    expect(cancelMock.mock.invocationCallOrder[0]).toBeLessThan(
      speakMock.mock.invocationCallOrder[0]
    );
  });

  it('stops active speech and handles missing/throwing speechSynthesis safely', () => {
    stopSpeaking();
    expect(cancelMock).toHaveBeenCalledTimes(1);

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: {
        cancel: () => {
          throw new Error('blocked');
        },
        speak: () => {
          throw new Error('blocked');
        },
      },
    });
    expect(() => speakCue('Go', true)).not.toThrow();
    expect(() => stopSpeaking()).not.toThrow();

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: undefined,
    });
    expect(() => speakCue('Go', true)).not.toThrow();
    expect(() => stopSpeaking()).not.toThrow();
  });
});
