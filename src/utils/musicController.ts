import { Capacitor, registerPlugin } from '@capacitor/core';
import type { MusicAppOption } from '../types/workout';

interface MediaControlPluginInterface {
  playPause(): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
}

const MediaControl = registerPlugin<MediaControlPluginInterface>('MediaControl');

export const MUSIC_APP_LABELS: Record<MusicAppOption, string> = {
  spotify: 'Spotify',
  ytmusic: 'YouTube Music',
  applemusic: 'Apple Music',
  none: 'None',
};

const MUSIC_APP_DEFAULTS: Record<Exclude<MusicAppOption, 'none'>, string> = {
  spotify: 'spotify://',
  ytmusic: 'https://music.youtube.com/',
  applemusic: 'https://music.apple.com/',
};

export function isNativeMediaControlAvailable(): boolean {
  try {
    return (
      Capacitor.getPlatform() === 'android' &&
      Capacitor.isPluginAvailable('MediaControl')
    );
  } catch {
    return false;
  }
}

export function buildMusicLaunchUrl(
  app: MusicAppOption,
  playlistUrl?: string
): string | null {
  if (app === 'none') return null;
  const trimmed = (playlistUrl ?? '').trim();
  if (trimmed) {
    // Allow valid http(s) or known native music schemes
    if (/^(https?:\/\/|spotify:|youtubemusic:|music:)/i.test(trimmed)) {
      return trimmed;
    }
  }
  return MUSIC_APP_DEFAULTS[app];
}

export function openMusicApp(
  app: MusicAppOption,
  playlistUrl?: string
): { launched: boolean; url: string | null } {
  const url = buildMusicLaunchUrl(app, playlistUrl);
  if (!url) return { launched: false, url: null };
  try {
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(url, '_blank', 'noopener,noreferrer');
      return { launched: true, url };
    }
  } catch {
    // Fallback below
  }
  return { launched: false, url };
}

export type MediaCommand = 'previous' | 'playPause' | 'next';

export async function sendMediaCommand(
  command: MediaCommand
): Promise<{ handled: boolean; native: boolean; message?: string }> {
  if (isNativeMediaControlAvailable()) {
    try {
      if (command === 'previous') await MediaControl.previous();
      else if (command === 'next') await MediaControl.next();
      else await MediaControl.playPause();
      return { handled: true, native: true };
    } catch {
      return {
        handled: false,
        native: true,
        message: 'Could not dispatch media control event.',
      };
    }
  }

  return {
    handled: false,
    native: false,
    message: 'Media controls run natively in the Android app. Use Launch App on web.',
  };
}
