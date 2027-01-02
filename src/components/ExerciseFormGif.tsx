import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Dumbbell, Maximize2, X } from 'lucide-react';
import { resolvePublicAssetUrl } from '../utils/assetUrl';
import { matchBundledExerciseGif } from '../utils/exerciseGifMatcher';

// Shift coral/red muscle highlights in the monochrome GIFs to deep emerald green
// while keeping white backgrounds and grayscale bodies neutral.
const GIF_EMERALD_FILTER = 'hue-rotate(150deg) saturate(0.9) contrast(1.08)';

interface ExerciseFormGifProps {
  src?: string;
  alt: string;
  compact?: boolean;
  minimal?: boolean;
  size?: 'default' | 'compact' | 'thumbnail';
}

export const ExerciseFormGif: React.FC<ExerciseFormGifProps> = ({
  src,
  alt,
  compact = false,
  minimal = false,
  size,
}) => {
  const resolvedSize = size ?? (compact ? 'compact' : 'default');
  const isThumbnail = resolvedSize === 'thumbnail';
  const resolvedSrc = resolvePublicAssetUrl(src);
  const fallbackBundledSrc = resolvePublicAssetUrl(matchBundledExerciseGif(alt));
  const [useFallbackGif, setUseFallbackGif] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const [enlarged, setEnlarged] = useState(false);

  const canSwitchToBundled =
    Boolean(fallbackBundledSrc) && fallbackBundledSrc !== resolvedSrc;
  const displaySrc =
    !resolvedSrc || useFallbackGif ? fallbackBundledSrc : resolvedSrc;

  useEffect(() => {
    setUseFallbackGif(false);
    setLoaded(false);
    setErrored(false);
  }, [resolvedSrc, alt]);

  useEffect(() => {
    if (!enlarged) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEnlarged(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enlarged]);

  const showFallback = !displaySrc || errored;
  const isGifMedia = Boolean(displaySrc && /\.gif(\?|$)/i.test(displaySrc));

  const containerSizeClass = isThumbnail
    ? 'h-16 w-16 shrink-0'
    : resolvedSize === 'compact'
      ? 'h-32 w-full'
      : 'h-44 w-full';

  return (
    <>
      {/* Inner GIF stage stays white so white-background GIFs blend seamlessly in both themes */}
      <div
        className={`relative rounded-xl overflow-hidden shadow-xs flex items-center justify-center border ${
          showFallback
            ? 'bg-emerald-50/70 dark:bg-[#16201D] border-emerald-200/80 dark:border-emerald-500/25'
            : 'bg-white border-slate-200 dark:border-slate-700'
        } ${containerSizeClass}`}
      >
        {showFallback ? (
          isThumbnail ? (
            <div
              aria-hidden="true"
              className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-800 dark:text-emerald-400"
            >
              <Dumbbell className="h-5 w-5" />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center px-3 py-4 gap-1.5">
              <div className="h-10 w-10 rounded-2xl bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-800 dark:text-emerald-400">
                <Dumbbell className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-300">
                Custom Exercise
              </span>
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Form guide below
              </span>
            </div>
          )
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setEnlarged(true);
            }}
            aria-label={
              isThumbnail
                ? `Zoom ${alt} form demonstration`
                : `Enlarge ${alt} form demonstration`
            }
            className="relative w-full h-full flex items-center justify-center group focus:outline-none focus:ring-2 focus:ring-emerald-800/40"
          >
            {!loaded && (
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-slate-100 animate-pulse"
              />
            )}
            <img
              src={displaySrc}
              alt={`${alt} form demonstration`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={() => setLoaded(true)}
              onError={() => {
                if (!useFallbackGif && resolvedSrc && canSwitchToBundled) {
                  setUseFallbackGif(true);
                  setLoaded(false);
                  return;
                }
                setErrored(true);
                setLoaded(false);
              }}
              style={isGifMedia ? { filter: GIF_EMERALD_FILTER } : undefined}
              className={`${
                isGifMedia ? 'max-h-full max-w-full object-contain' : 'h-full w-full object-cover'
              } transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
            />
            {loaded &&
              (isThumbnail ? (
                <span className="absolute bottom-1 right-1 inline-flex items-center justify-center p-1 rounded-md bg-emerald-900/85 text-white shadow-xs backdrop-blur-xs">
                  <Maximize2 className="h-3 w-3" />
                </span>
              ) : (
                <span
                  className={`absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-lg bg-slate-900/75 text-white text-[10px] font-semibold backdrop-blur-xs whitespace-nowrap ${
                    minimal ? 'p-1.5' : 'px-2 py-1'
                  }`}
                >
                  <Maximize2 className="h-3 w-3" />
                  {!minimal && 'Tap to zoom'}
                </span>
              ))}
          </button>
        )}
      </div>

      {enlarged &&
        !showFallback &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${alt} enlarged form demonstration`}
            onClick={() => setEnlarged(false)}
            className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {alt}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Form demonstration
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEnlarged(false)}
                  aria-label="Close enlarged GIF"
                  className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="bg-white p-4 flex items-center justify-center min-h-[260px]">
                <img
                  src={displaySrc}
                  alt={`${alt} form demonstration enlarged`}
                  referrerPolicy="no-referrer"
                  style={isGifMedia ? { filter: GIF_EMERALD_FILTER } : undefined}
                  className="w-full max-w-[280px] aspect-square object-contain"
                />
              </div>
              <div className="px-4 pt-3 pb-4 dark:border-t dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEnlarged(false)}
                  className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-bold min-h-[44px]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
