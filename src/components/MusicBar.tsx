import React, { useCallback, useEffect, useState } from 'react';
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
  openMusicApp,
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
};

export const MusicBar: React.FC<MusicBarProps> = ({ compact = false, onStatus }) => {
  const { settings } = useFitnessStore();
  const [nowPlaying, setNowPlaying] = useState<NowPlayingInfo>(INITIAL_NOW_PLAYING);
  const [toast, setToast] = useState<string | null>(null);

  const showNotice = useCallback(
    (msg: string) => {
      if (onStatus) onStatus(msg);
      else {
        setToast(msg);
        window.setTimeout(() => setToast(null), 2600);
      }
    },
    [onStatus]
  );

  const refreshNowPlaying = useCallback(async () => {
    const info = await getNowPlaying();
    setNowPlaying(info);
  }, []);

  useEffect(() => {
    void refreshNowPlaying();
    const id = window.setInterval(() => {
      void refreshNowPlaying();
    }, 3000);
    return () => window.clearInterval(id);
  }, [refreshNowPlaying]);

  const handleCommand = async (command: MediaCommand) => {
    const res = await sendMediaCommand(command);
    if (!res.handled && res.message) {
      showNotice(res.message);
      return;
    }
    if (res.native) {
      window.setTimeout(() => {
        void refreshNowPlaying();
      }, 350);
    }
  };

  const handleLaunch = () => {
    if (settings.preferredMusicApp === 'none') {
      showNotice('Pick Spotify, YouTube Music, or Apple Music in Settings.');
      return;
    }
    const res = openMusicApp(
      settings.preferredMusicApp,
      settings.workoutPlaylistUrl
    );
    if (!res.launched) {
      showNotice(`Open ${MUSIC_APP_LABELS[settings.preferredMusicApp]} on your device.`);
    }
  };

  const preferredLabel =
    settings.preferredMusicApp !== 'none'
      ? MUSIC_APP_LABELS[settings.preferredMusicApp]
      : 'Music';

  const hasTrack = nowPlaying.title.trim().length > 0;
  const needsAndroidPermission = nowPlaying.native && !nowPlaying.hasPermission;

  return (
    <div
      className={`rounded-2xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] shadow-xs ${
        compact ? 'px-3 py-2 space-y-1.5' : 'px-3.5 py-2.5 space-y-2'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="h-7 w-7 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center shrink-0">
            <Music2 className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-300" />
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
                      ? 'Grant access for live track info'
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
            onClick={handleLaunch}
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
