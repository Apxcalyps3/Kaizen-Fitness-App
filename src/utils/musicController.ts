import { Capacitor, registerPlugin } from '@capacitor/core';
import type { MusicAppOption } from '../types/workout';

export interface NowPlayingInfo {
  native: boolean;
  hasPermission: boolean;
  isPlaying: boolean;
  title: string;
  artist: string;
  album: string;
  sourceApp: string;
  artwork?: string;
}

interface MediaControlPluginInterface {
  playPause(): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
  getNowPlaying(): Promise<Omit<NowPlayingInfo, 'native'>>;
  launchMusicApp(options?: {
    packageName?: string;
    url?: string;
  }): Promise<{ launched: boolean }>;
  openNotificationAccessSettings(): Promise<void>;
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

export const MUSIC_APP_PACKAGES: Record<Exclude<MusicAppOption, 'none'>, string> = {
  spotify: 'com.spotify.music',
  ytmusic: 'com.google.android.apps.youtube.music',
  applemusic: 'com.apple.android.music',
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

export async function getNowPlaying(): Promise<NowPlayingInfo> {
  if (!isNativeMediaControlAvailable()) {
    return {
      native: false,
      hasPermission: false,
      isPlaying: false,
      title: '',
      artist: '',
      album: '',
      sourceApp: '',
      artwork: '',
    };
  }
  try {
    const info = await MediaControl.getNowPlaying();
    return {
      native: true,
      hasPermission: Boolean(info?.hasPermission),
      isPlaying: Boolean(info?.isPlaying),
      title: typeof info?.title === 'string' ? info.title : '',
      artist: typeof info?.artist === 'string' ? info.artist : '',
      album: typeof info?.album === 'string' ? info.album : '',
      sourceApp: typeof info?.sourceApp === 'string' ? info.sourceApp : '',
      artwork: typeof info?.artwork === 'string' ? info.artwork : '',
    };
  } catch {
    return {
      native: true,
      hasPermission: false,
      isPlaying: false,
      title: '',
      artist: '',
      album: '',
      sourceApp: '',
      artwork: '',
    };
  }
}

export async function openNotificationAccessSettings(): Promise<boolean> {
  if (!isNativeMediaControlAvailable()) return false;
  try {
    await MediaControl.openNotificationAccessSettings();
    return true;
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

export async function launchNativeMusicApp(
  app: MusicAppOption,
  playlistUrl?: string,
  activeSourceApp?: string
): Promise<{ launched: boolean; url: string | null }> {
  const url = playlistUrl?.trim() ? buildMusicLaunchUrl(app, playlistUrl) : null;
  if (isNativeMediaControlAvailable()) {
    const packageName =
      activeSourceApp?.trim() || (app !== 'none' ? MUSIC_APP_PACKAGES[app] : undefined);
    try {
      const res = await MediaControl.launchMusicApp({
        packageName: packageName || undefined,
        url: url || undefined,
      });
      if (res?.launched) {
        return { launched: true, url };
      }
    } catch {
      // Fallback below
    }
  }
  return openMusicApp(app, playlistUrl);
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
