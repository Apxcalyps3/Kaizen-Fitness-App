import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Music2,
  Pause,
  Play,
  ShieldAlert,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import {
  MUSIC_APP_LABELS,
  type MediaCommand,
  type NowPlayingInfo,
  getNowPlaying,
  isNativeMediaControlAvailable,
  launchNativeMusicApp,
  openNotificationAccessSettings,
  sendMediaCommand,
} from '../utils/musicController';

interface MusicBarProps {
  compact?: boolean;
  onStatus?: (message: string) => void;
}

const INITIAL_NOW_PLAYING: NowPlayingInfo = {
  native: false,
  hasPermission: false,
  isPlaying: false,
  title: '',
  artist: '',
  album: '',
  sourceApp: '',
  artwork: '',
};

export const MusicBar: React.FC<MusicBarProps> = ({ compact = false, onStatus }) => {
  const nativeAvailable = isNativeMediaControlAvailable();
  const { settings } = useFitnessStore();
  const [nowPlaying, setNowPlaying] = useState<NowPlayingInfo>(() => ({
    ...INITIAL_NOW_PLAYING,
    native: nativeAvailable,
  }));
  const [artworkFailed, setArtworkFailed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const optimisticUntilRef = useRef<number>(0);
  const followUpTimersRef = useRef<number[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setArtworkFailed(false);
  }, [nowPlaying.artwork]);

  const showNotice = useCallback(
    (msg: string) => {
      if (onStatus) onStatus(msg);
      else {
        if (toastTimerRef.current !== null) {
          window.clearTimeout(toastTimerRef.current);
        }
        setToast(msg);
        toastTimerRef.current = window.setTimeout(() => {
          setToast(null);
          toastTimerRef.current = null;
        }, 2600);
      }
    },
    [onStatus]
  );

  const refreshNowPlaying = useCallback(async () => {
    if (!nativeAvailable) return;
    const info = await getNowPlaying();
    setNowPlaying((prev) => {
      // Keep the optimistic play/pause icon briefly while the external player updates state
      const keepOptimistic = Date.now() < optimisticUntilRef.current;
      return {
        ...info,
        isPlaying: keepOptimistic ? prev.isPlaying : info.isPlaying,
      };
    });
  }, [nativeAvailable]);

  useEffect(() => {
    if (!nativeAvailable) return;

    void refreshNowPlaying();
    const id = window.setInterval(() => {
      void refreshNowPlaying();
    }, 3000);

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'hidden') return;
      void refreshNowPlaying();
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      for (const t of followUpTimersRef.current) {
        window.clearTimeout(t);
      }
      followUpTimersRef.current = [];
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [nativeAvailable, refreshNowPlaying]);

  // Hide the Android-only native music bar on web and iOS PWA
  if (!nativeAvailable) return null;

  const scheduleRefresh = (delayMs: number) => {
    const t = window.setTimeout(() => {
      void refreshNowPlaying();
    }, delayMs);
    followUpTimersRef.current.push(t);
  };

  const handleCommand = async (command: MediaCommand) => {
    if (command === 'playPause') {
      optimisticUntilRef.current = Date.now() + 900;
      setNowPlaying((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
    }

    const res = await sendMediaCommand(command);
    if (!res.handled && res.message) {
      if (command === 'playPause') {
        optimisticUntilRef.current = 0;
        setNowPlaying((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
      }
      showNotice(res.message);
      return;
    }
    if (res.native) {
      scheduleRefresh(command === 'playPause' ? 1000 : 350);
      scheduleRefresh(command === 'playPause' ? 1800 : 900);
    }
  };

  const handleLaunch = async () => {
    const activeSource = nowPlaying.sourceApp.trim();
    if (settings.preferredMusicApp === 'none' && !activeSource) {
      showNotice('Pick Spotify, YouTube Music, or Apple Music in Settings.');
      return;
    }
    const res = await launchNativeMusicApp(
      settings.preferredMusicApp,
      settings.workoutPlaylistUrl,
      activeSource
    );
    if (!res.launched) {
      const label =
        settings.preferredMusicApp !== 'none'
          ? MUSIC_APP_LABELS[settings.preferredMusicApp]
          : 'your music app';
      showNotice(`Open ${label} on your device.`);
    }
  };

  const preferredLabel =
    settings.preferredMusicApp !== 'none'
      ? MUSIC_APP_LABELS[settings.preferredMusicApp]
      : 'Music';

  const hasTrack = nowPlaying.title.trim().length > 0;
  const hasArtwork = Boolean(nowPlaying.artwork && !artworkFailed);
  const needsAndroidPermission = nowPlaying.native && !nowPlaying.hasPermission;

  return (
    <div
      className={`rounded-2xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] shadow-xs ${
        compact ? 'px-3 py-2 space-y-1.5' : 'px-3.5 py-2.5 space-y-2'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="h-8 w-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center shrink-0 overflow-hidden">
            {hasArtwork ? (
              <img
                src={nowPlaying.artwork}
                alt=""
                onError={() => setArtworkFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <Music2 className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-300" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            {hasTrack ? (
              <>
                <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate leading-tight">
                  {nowPlaying.title}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate leading-tight">
                  {nowPlaying.artist || preferredLabel}
                </div>
              </>
            ) : (
              <>
                <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate leading-tight">
                  {preferredLabel}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate leading-tight">
                  {nowPlaying.native
                    ? needsAndroidPermission
                      ? nowPlaying.isPlaying
                        ? 'Playing · Grant access for track info'
                        : 'Grant access for live track info'
                      : nowPlaying.isPlaying
                        ? 'Playing audio'
                        : 'Nothing playing right now'
                    : 'Open app for playback'}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="Previous track"
            onClick={() => void handleCommand('previous')}
            className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-kaizen-inset text-slate-600 dark:text-slate-300 flex items-center justify-center hover:border-emerald-500/50"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={nowPlaying.isPlaying ? 'Pause music' : 'Play or pause music'}
            aria-pressed={nowPlaying.isPlaying}
            title={nowPlaying.isPlaying ? 'Pause music' : 'Play music'}
            onClick={() => void handleCommand('playPause')}
            className="h-8 w-8 rounded-lg bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink flex items-center justify-center"
          >
            {nowPlaying.isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
          </button>
          <button
            type="button"
            aria-label="Next track"
            onClick={() => void handleCommand('next')}
            className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-kaizen-inset text-slate-600 dark:text-slate-300 flex items-center justify-center hover:border-emerald-500/50"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Launch ${preferredLabel}`}
            onClick={() => void handleLaunch()}
            className="h-8 px-2 rounded-lg border border-emerald-300 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 text-[10px] font-bold inline-flex items-center gap-1"
          >
            <ExternalLink className="h-3 w-3" />
            {!compact && <span>Launch</span>}
          </button>
        </div>
      </div>

      {needsAndroidPermission && (
        <button
          type="button"
          onClick={() => void openNotificationAccessSettings()}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-300/80 dark:border-amber-500/30 text-[10px] font-bold text-amber-900 dark:text-amber-300"
        >
          <ShieldAlert className="h-3 w-3 shrink-0" />
          Enable Now Playing (Notification Access)
        </button>
      )}

      {toast && (
        <div
          role="status"
          className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-500/10 rounded-lg px-2 py-1 text-center"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
