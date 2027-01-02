import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Haptics } from '@capacitor/haptics';
import {
  Bike,
  ChevronDown,
  Download,
  ExternalLink,
  Footprints,
  MapPin,
  Mountain,
  Pause,
  Play,
  RefreshCw,
  Square,
  Timer,
  Vibrate,
  X,
} from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import type { GpsPoint, OutdoorActivityType, OutdoorRoute } from '../types/workout';
import { formatDuration } from '../utils/feedback';
import {
  type LocationErrorInfo,
  getCurrentLocationFix,
  watchLocation,
} from '../utils/locationService';
import {
  type HysteresisState,
  type PaceZone,
  ACTIVITY_PACE_DEFAULTS,
  buildGoogleMapsRouteUrl,
  buildNearbySearchUrl,
  buildSvgPolylinePoints,
  calculatePaceMinPerKm,
  calculateRollingPaceAndSpeed,
  calculateRouteDistanceKm,
  calculateSpeedKmh,
  computeIntervalState,
  computeKmSplits,
  computeTargetPaceFromGoal,
  estimateOutdoorCalories,
  evaluatePaceZone,
  evaluateSpeedZone,
  formatPace,
  paceMinPerKmToSpeedKmh,
  parseDurationToMinutes,
  shouldAcceptGpsPoint,
  shouldSuppressPaceAlert,
  speedKmhToPaceMinPerKm,
  updateHysteresisZone,
} from '../utils/routeTracker';
import {
  formatIntervalPhaseCue,
  formatPaceZoneCue,
  speakCue,
} from '../utils/voiceCoach';
import { STRAVA_UPLOAD_URL, exportRouteGpx, exportRouteTcx } from '../utils/stravaExport';
import { isNativeApp } from '../utils/pwa';
import { LiveRouteMap } from './LiveRouteMap';
import { MusicBar } from './MusicBar';

interface OutdoorTrackerModalProps {
  isOpen: boolean;
  initialActivity?: OutdoorActivityType;
  onClose: () => void;
}

const ACTIVITIES: {
  id: OutdoorActivityType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'run', label: 'Run', icon: Footprints },
  { id: 'walk', label: 'Walk', icon: Footprints },
  { id: 'hike', label: 'Hike', icon: Mountain },
  { id: 'cycle', label: 'Cycle', icon: Bike },
];

const HAPTIC_COOLDOWN_MS = 35_000;
const HAPTIC_TRANSITION_DEBOUNCE_MS = 10_000;

type TargetInputMode = 'pace' | 'speed' | 'goal';
type HapticCueKind =
  | 'too_slow'
  | 'too_fast'
  | 'on_target'
  | 'split'
  | 'countdown_tick'
  | 'switch_jog'
  | 'switch_walk';

const VIBRATION_PATTERNS: Record<HapticCueKind, number[]> = {
  too_slow: [250, 150, 250], // 2 long heavy pulses
  too_fast: [100, 100, 100, 100, 100], // 3 sharp staccato pulses
  on_target: [120], // 1 crisp pulse
  split: [120], // 1 crisp pulse
  countdown_tick: [80], // light tick at 3s, 2s, 1s
  switch_jog: [500], // 1 long buzz
  switch_walk: [350, 120, 150], // 2 descending pulses
};

function formatShortPaceString(paceMin: number): string {
  const formatted = formatPace(paceMin);
  return formatted === '--:--' ? '6:00' : formatted.replace(' /km', '');
}

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const OutdoorTrackerModal: React.FC<OutdoorTrackerModalProps> = ({
  isOpen,
  initialActivity = 'run',
  onClose,
}) => {
  const { weightEntries, settings, addOutdoorRoute } = useFitnessStore();
  const bodyWeightKg = weightEntries[0]?.weightKg ?? 70;
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const [activityType, setActivityType] =
    useState<OutdoorActivityType>(initialActivity);
  const [tracking, setTracking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [points, setPoints] = useState<GpsPoint[]>([]);
  const [currentLocation, setCurrentLocation] = useState<GpsPoint | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [gpsError, setGpsError] = useState<LocationErrorInfo | null>(null);
  const [locating, setLocating] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [savedNotice, setSavedNotice] = useState<OutdoorRoute | null>(null);

  // Haptic Pace / Speed & Split Alerts
  const initialDefaults = ACTIVITY_PACE_DEFAULTS[initialActivity];
  const [hapticAlertsEnabled, setHapticAlertsEnabled] = useState(true);
  const [targetMode, setTargetMode] = useState<TargetInputMode>(initialDefaults.defaultMode);
  const [targetPaceInput, setTargetPaceInput] = useState(initialDefaults.paceInput); // min:sec /km
  const [targetSpeedInput, setTargetSpeedInput] = useState(initialDefaults.speedInput); // km/h
  const [goalDistanceInput, setGoalDistanceInput] = useState('5'); // km
  const [goalDurationInput, setGoalDurationInput] = useState('30'); // min or hh:mm:ss
  const [toleranceSec, setToleranceSec] = useState<number>(15);
  const [toleranceKmh, setToleranceKmh] = useState<number>(2);
  const [splitIntervalKm, setSplitIntervalKm] = useState<number>(initialDefaults.splitKm);
  const [testBuzzStatus, setTestBuzzStatus] = useState<string | null>(null);

  // Jog / Walk Interval Timer (Run-Walk-Run)
  const [intervalsEnabled, setIntervalsEnabled] = useState(false);
  const [jogMinutesInput, setJogMinutesInput] = useState('3:00');
  const [walkMinutesInput, setWalkMinutesInput] = useState('1:00');
  const [intervalRoundsInput, setIntervalRoundsInput] = useState<number>(0); // 0 = continuous
  const [paceConfigOpen, setPaceConfigOpen] = useState(false);
  const [intervalConfigOpen, setIntervalConfigOpen] = useState(false);

  const watchCleanupRef = useRef<(() => void) | null>(null);
  const startedAtRef = useRef<string | null>(null);
  const activeStartMsRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const lastHapticCueAtRef = useRef<number>(0);
  const lastSplitMilestoneRef = useRef<number>(0);
  const prevZoneRef = useRef<PaceZone>('none');
  const prevIntervalPhaseRef = useRef<'jog' | 'walk' | 'done' | null>(null);
  const jogPhaseStartTsRef = useRef<number | undefined>(undefined);
  const lastCountdownTickRef = useRef<string | null>(null);
  const hysteresisRef = useRef<HysteresisState>({
    candidate: 'none',
    streak: 0,
    confirmed: 'none',
  });
  const patternTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const defs = ACTIVITY_PACE_DEFAULTS[initialActivity];
    setActivityType(initialActivity);
    setTargetMode(defs.defaultMode);
    setTargetPaceInput(defs.paceInput);
    setTargetSpeedInput(defs.speedInput);
    setSplitIntervalKm(defs.splitKm);
  }, [initialActivity]);

  const clearPatternTimers = useCallback(() => {
    for (const tid of patternTimersRef.current) {
      window.clearTimeout(tid);
    }
    patternTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearPatternTimers();
  }, [clearPatternTimers]);

  const stopWatcher = useCallback(() => {
    if (watchCleanupRef.current) {
      watchCleanupRef.current();
      watchCleanupRef.current = null;
    }
  }, []);

  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      void wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    try {
      if ('wakeLock' in navigator && navigator.wakeLock?.request) {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
      }
    } catch {
      // Optional API
    }
  }, []);

  const vibratePattern = useCallback(
    (kind: HapticCueKind, force = false) => {
      if (!force && (!settings.hapticsEnabled || !hapticAlertsEnabled)) return;
      const pattern = VIBRATION_PATTERNS[kind];
      clearPatternTimers();

      // Web vibration API fallback (runs reliably in Chrome/Android WebView when supported)
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(pattern.length === 1 ? pattern[0] : pattern);
        }
      } catch {
        // Ignore unsupported Web Vibration errors
      }

      // Native Capacitor Haptics.vibrate({ duration }) motor sequence
      if (!isNativeApp()) return;
      let offsetMs = 0;
      for (let i = 0; i < pattern.length; i += 2) {
        const dur = pattern[i];
        const delay = offsetMs;
        const runPulse = () => {
          void Haptics.vibrate({ duration: dur }).catch(() => {});
        };
        if (delay === 0) {
          runPulse();
        } else {
          const tid = window.setTimeout(runPulse, delay);
          patternTimersRef.current.push(tid);
        }
        offsetMs += dur + (pattern[i + 1] ?? 0);
      }
    },
    [settings.hapticsEnabled, hapticAlertsEnabled, clearPatternTimers]
  );

  const handleTestBuzz = useCallback(
    (kind: 'too_slow' | 'too_fast' | 'switch_jog', label: string) => {
      vibratePattern(kind, true);
      setTestBuzzStatus(`Buzzed: ${label}`);
      window.setTimeout(() => {
        setTestBuzzStatus((curr) => (curr === `Buzzed: ${label}` ? null : curr));
      }, 2200);
    },
    [vibratePattern]
  );

  const handleSelectActivity = (next: OutdoorActivityType) => {
    const defs = ACTIVITY_PACE_DEFAULTS[next];
    setActivityType(next);
    setTargetMode(defs.defaultMode);
    setTargetPaceInput(defs.paceInput);
    setTargetSpeedInput(defs.speedInput);
    setSplitIntervalKm(defs.splitKm);
    if (next === 'cycle') {
      setIntervalsEnabled(false);
      setIntervalConfigOpen(false);
    }
  };

  const fetchInitialFix = useCallback(async () => {
    setLocating(true);
    setGpsError(null);
    const res = await getCurrentLocationFix();
    setLocating(false);
    if (res.point) {
      setCurrentLocation(res.point);
    } else if (res.error) {
      setGpsError(res.error);
    }
  }, []);

  // Acquire initial GPS fix immediately when modal opens
  useEffect(() => {
    if (!isOpen) {
      stopWatcher();
      releaseWakeLock();
      return;
    }
    void fetchInitialFix();
    return () => {
      stopWatcher();
      releaseWakeLock();
    };
  }, [isOpen, fetchInitialFix, stopWatcher, releaseWakeLock]);

  // Active elapsed duration ticker (excludes paused intervals)
  useEffect(() => {
    if (!tracking || paused) return;
    const id = window.setInterval(() => {
      const runningMs =
        activeStartMsRef.current !== null ? Date.now() - activeStartMsRef.current : 0;
      setElapsedSeconds(Math.floor((accumulatedMsRef.current + runningMs) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [tracking, paused]);

  const startWatch = useCallback(async () => {
    stopWatcher();
    const cleanup = await watchLocation(
      (next) => {
        setCurrentLocation(next);
        setGpsError(null);
        setPoints((prev) => {
          const last = prev[prev.length - 1];
          if (!shouldAcceptGpsPoint(last, next, activityType)) {
            return prev;
          }
          return [...prev, next];
        });
      },
      (err) => {
        setGpsError(err);
      }
    );
    watchCleanupRef.current = cleanup;
  }, [activityType, stopWatcher]);

  const handleStart = async () => {
    setGpsError(null);
    setSavedNotice(null);
    setPoints(currentLocation ? [currentLocation] : []);
    setElapsedSeconds(0);
    accumulatedMsRef.current = 0;
    activeStartMsRef.current = Date.now();
    startedAtRef.current = new Date().toISOString();
    lastSplitMilestoneRef.current = 0;
    lastHapticCueAtRef.current = 0;
    prevZoneRef.current = 'none';
    prevIntervalPhaseRef.current = null;
    jogPhaseStartTsRef.current = intervalsEnabled ? Date.now() : undefined;
    lastCountdownTickRef.current = null;
    hysteresisRef.current = { candidate: 'none', streak: 0, confirmed: 'none' };
    setTracking(true);
    setPaused(false);
    void acquireWakeLock();
    await startWatch();
  };

  const handlePauseResume = async () => {
    if (!tracking) return;
    if (!paused) {
      if (activeStartMsRef.current !== null) {
        accumulatedMsRef.current += Date.now() - activeStartMsRef.current;
        activeStartMsRef.current = null;
      }
      setPaused(true);
      stopWatcher();
      releaseWakeLock();
    } else {
      activeStartMsRef.current = Date.now();
      setPaused(false);
      void acquireWakeLock();
      await startWatch();
    }
  };

  const handleStopAndSave = () => {
    stopWatcher();
    releaseWakeLock();
    let finalMs = accumulatedMsRef.current;
    if (activeStartMsRef.current !== null) {
      finalMs += Date.now() - activeStartMsRef.current;
      activeStartMsRef.current = null;
    }
    const finalSeconds = Math.max(elapsedSeconds, Math.floor(finalMs / 1000));
    setTracking(false);
    setPaused(false);

    if (points.length === 0) {
      setGpsError({
        code: 'unavailable',
        message: 'No GPS points recorded yet. Wait for a GPS fix before saving your route.',
      });
      return;
    }

    const distanceKm = calculateRouteDistanceKm(points);
    const avgPace = calculatePaceMinPerKm(distanceKm, finalSeconds);
    const avgSpeed = calculateSpeedKmh(distanceKm, finalSeconds);
    const calories = estimateOutdoorCalories(activityType, distanceKm, bodyWeightKg);
    const label =
      activityType === 'run'
        ? 'Outdoor Run'
        : activityType === 'hike'
          ? 'Outdoor Hike'
          : activityType === 'cycle'
            ? 'Cycling Ride'
            : 'Outdoor Walk';

    const saved = addOutdoorRoute({
      name: routeName.trim() || `${label} (${new Date().toLocaleDateString()})`,
      activityType,
      startedAt: startedAtRef.current ?? new Date().toISOString(),
      completedAt: new Date().toISOString(),
      durationSeconds: finalSeconds,
      distanceKm,
      avgPaceMinPerKm: avgPace,
      avgSpeedKmh: avgSpeed,
      caloriesBurned: calories,
      points,
    });
    setSavedNotice(saved);
  };

  const jogDurationSec = useMemo(() => {
    const mins = parseDurationToMinutes(jogMinutesInput);
    return mins !== null ? Math.max(10, Math.round(mins * 60)) : 180;
  }, [jogMinutesInput]);

  const walkDurationSec = useMemo(() => {
    const mins = parseDurationToMinutes(walkMinutesInput);
    return mins !== null ? Math.max(0, Math.round(mins * 60)) : 60;
  }, [walkMinutesInput]);

  const intervalState = useMemo(() => {
    if (!intervalsEnabled || !tracking) return null;
    return computeIntervalState(elapsedSeconds, {
      enabled: true,
      jogSeconds: jogDurationSec,
      walkSeconds: walkDurationSec,
      rounds: intervalRoundsInput > 0 ? intervalRoundsInput : null,
    });
  }, [intervalsEnabled, tracking, elapsedSeconds, jogDurationSec, walkDurationSec, intervalRoundsInput]);

  const distanceKm = useMemo(() => calculateRouteDistanceKm(points), [points]);
  const avgPace = useMemo(
    () => calculatePaceMinPerKm(distanceKm, elapsedSeconds),
    [distanceKm, elapsedSeconds]
  );
  const avgSpeed = useMemo(
    () => calculateSpeedKmh(distanceKm, elapsedSeconds),
    [distanceKm, elapsedSeconds]
  );
  const rolling = useMemo(
    () => calculateRollingPaceAndSpeed(points, 150, jogPhaseStartTsRef.current),
    [points, intervalState?.phase, intervalState?.round]
  );
  const splits = useMemo(() => computeKmSplits(points), [points]);
  const calories = useMemo(
    () => estimateOutdoorCalories(activityType, distanceKm, bodyWeightKg),
    [activityType, distanceKm, bodyWeightKg]
  );
  const svgRoute = useMemo(
    () => buildSvgPolylinePoints(points, 320, 160, 16),
    [points]
  );

  // Target pace/speed/goal parsing & haptic evaluation
  const parsedTargetPaceMin = useMemo(() => {
    const m = /^(\d{1,2}):([0-5]\d)$/.exec(targetPaceInput.trim());
    if (!m) return null;
    const val = Number(m[1]) + Number(m[2]) / 60;
    return val > 0 ? val : null;
  }, [targetPaceInput]);

  const parsedTargetSpeedKmh = useMemo(() => {
    const n = Number(targetSpeedInput);
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [targetSpeedInput]);

  const goalTarget = useMemo(() => {
    const dist = Number(goalDistanceInput);
    const durMin = parseDurationToMinutes(goalDurationInput);
    if (!Number.isFinite(dist) || dist <= 0 || durMin === null) return null;
    return computeTargetPaceFromGoal(dist, durMin);
  }, [goalDistanceInput, goalDurationInput]);

  const effectiveTargetPaceMin = useMemo(() => {
    if (targetMode === 'pace') return parsedTargetPaceMin;
    if (targetMode === 'speed') return speedKmhToPaceMinPerKm(parsedTargetSpeedKmh);
    return goalTarget?.paceMinPerKm ?? null;
  }, [targetMode, parsedTargetPaceMin, parsedTargetSpeedKmh, goalTarget]);

  const effectiveTargetSpeedKmh = useMemo(() => {
    if (targetMode === 'speed') return parsedTargetSpeedKmh;
    if (targetMode === 'pace') return paceMinPerKmToSpeedKmh(parsedTargetPaceMin);
    return goalTarget?.speedKmh ?? null;
  }, [targetMode, parsedTargetSpeedKmh, parsedTargetPaceMin, goalTarget]);

  const handleSwitchTargetMode = (nextMode: TargetInputMode) => {
    if (nextMode === 'speed' && effectiveTargetSpeedKmh !== null) {
      setTargetSpeedInput(effectiveTargetSpeedKmh.toFixed(1));
    } else if (nextMode === 'pace' && effectiveTargetPaceMin !== null) {
      setTargetPaceInput(formatShortPaceString(effectiveTargetPaceMin));
    }
    setTargetMode(nextMode);
  };

  const isCycling = activityType === 'cycle';
  const useSpeedComparison = targetMode === 'speed' || (targetMode === 'goal' && isCycling);

  const rawZone: PaceZone = useMemo(() => {
    if (!tracking || paused) return 'none';
    return useSpeedComparison
      ? evaluateSpeedZone(rolling.speedKmh ?? avgSpeed, effectiveTargetSpeedKmh, toleranceKmh)
      : evaluatePaceZone(rolling.paceMinPerKm ?? avgPace, effectiveTargetPaceMin, toleranceSec);
  }, [
    tracking,
    paused,
    useSpeedComparison,
    rolling.speedKmh,
    rolling.paceMinPerKm,
    avgSpeed,
    avgPace,
    effectiveTargetSpeedKmh,
    effectiveTargetPaceMin,
    toleranceKmh,
    toleranceSec,
  ]);

  const alertSuppressed = useMemo(
    () =>
      shouldSuppressPaceAlert({
        intervalState,
        currentSpeedKmh: rolling.speedKmh ?? avgSpeed,
        rawZone,
      }),
    [intervalState, rolling.speedKmh, avgSpeed, rawZone]
  );

  // Interval phase transitions & 3-2-1 countdown ticks before JOG
  useEffect(() => {
    if (!tracking || paused || !intervalState) return;
    const prevPhase = prevIntervalPhaseRef.current;

    if (prevPhase !== intervalState.phase) {
      prevIntervalPhaseRef.current = intervalState.phase;
      if (intervalState.phase === 'jog') {
        jogPhaseStartTsRef.current = Date.now();
        hysteresisRef.current = { candidate: 'none', streak: 0, confirmed: 'none' };
        prevZoneRef.current = 'none';
        vibratePattern('switch_jog');
        speakCue(
          formatIntervalPhaseCue('jog', jogDurationSec, intervalState.round, intervalState.totalRounds),
          settings.voiceEnabled,
          settings.voiceGender
        );
      } else if (intervalState.phase === 'walk') {
        vibratePattern('switch_walk');
        speakCue(
          formatIntervalPhaseCue('walk', walkDurationSec, intervalState.round, intervalState.totalRounds),
          settings.voiceEnabled,
          settings.voiceGender
        );
      } else if (intervalState.phase === 'done') {
        vibratePattern('split');
        speakCue(
          formatIntervalPhaseCue('done', 0),
          settings.voiceEnabled,
          settings.voiceGender
        );
      }
      return;
    }

    // 3, 2, 1 countdown ticks before switching from WALK REST → JOG
    if (
      intervalState.phase === 'walk' &&
      intervalState.phaseRemainingSeconds >= 1 &&
      intervalState.phaseRemainingSeconds <= 3
    ) {
      const tickKey = `${intervalState.round}-${intervalState.phaseRemainingSeconds}`;
      if (lastCountdownTickRef.current !== tickKey) {
        lastCountdownTickRef.current = tickKey;
        vibratePattern('countdown_tick');
      }
    }
  }, [
    tracking,
    paused,
    intervalState,
    jogDurationSec,
    walkDurationSec,
    vibratePattern,
    settings.voiceEnabled,
    settings.voiceGender,
  ]);

  // 2-sample hysteresis updated per new GPS fix (avoids false alerts from single noisy point)
  const [confirmedZone, setConfirmedZone] = useState<PaceZone>('none');
  useEffect(() => {
    if (!tracking || paused || alertSuppressed) {
      hysteresisRef.current = { candidate: 'none', streak: 0, confirmed: 'none' };
      setConfirmedZone('none');
      return;
    }
    const nextState = updateHysteresisZone(rawZone, hysteresisRef.current, 2);
    hysteresisRef.current = nextState;
    setConfirmedZone(nextState.confirmed);
  }, [tracking, paused, alertSuppressed, points.length, rawZone]);

  const currentZone = confirmedZone;

  // Split & over/under zone haptic + voice triggers
  useEffect(() => {
    if (!tracking || paused || !hapticAlertsEnabled) {
      prevZoneRef.current = currentZone;
      return;
    }

    if (distanceKm > 0 && splitIntervalKm > 0) {
      const nextMilestone = Math.floor(distanceKm / splitIntervalKm);
      if (nextMilestone > lastSplitMilestoneRef.current) {
        lastSplitMilestoneRef.current = nextMilestone;
        prevZoneRef.current = currentZone;
        vibratePattern('split');
        return;
      }
    }

    if (alertSuppressed) {
      prevZoneRef.current = 'none';
      return;
    }

    const prevZone = prevZoneRef.current;
    prevZoneRef.current = currentZone;
    const nowMs = Date.now();
    const elapsedSinceCue = nowMs - lastHapticCueAtRef.current;

    if (currentZone === 'too_slow' || currentZone === 'too_fast') {
      const zoneChanged = prevZone !== currentZone;
      if (
        (zoneChanged && elapsedSinceCue >= HAPTIC_TRANSITION_DEBOUNCE_MS) ||
        elapsedSinceCue >= HAPTIC_COOLDOWN_MS
      ) {
        lastHapticCueAtRef.current = nowMs;
        vibratePattern(currentZone);
        speakCue(
          formatPaceZoneCue(currentZone, useSpeedComparison),
          settings.voiceEnabled,
          settings.voiceGender
        );
      }
    } else if (
      currentZone === 'on_target' &&
      (prevZone === 'too_slow' || prevZone === 'too_fast') &&
      elapsedSinceCue >= HAPTIC_TRANSITION_DEBOUNCE_MS
    ) {
      lastHapticCueAtRef.current = nowMs;
      vibratePattern('on_target');
      speakCue(
        formatPaceZoneCue('on_target', useSpeedComparison),
        settings.voiceEnabled,
        settings.voiceGender
      );
    }
  }, [
    tracking,
    paused,
    hapticAlertsEnabled,
    alertSuppressed,
    distanceKm,
    splitIntervalKm,
    currentZone,
    useSpeedComparison,
    vibratePattern,
    settings.voiceEnabled,
    settings.voiceGender,
  ]);

  const gpsAccuracy = currentLocation?.accuracy;
  const signalMeta =
    typeof gpsAccuracy !== 'number'
      ? { label: locating ? 'Searching' : 'No Fix', color: 'text-slate-500 dark:text-slate-400' }
      : gpsAccuracy <= 15
        ? { label: `Strong ±${Math.round(gpsAccuracy)}m`, color: 'text-emerald-700 dark:text-emerald-400' }
        : gpsAccuracy <= 30
          ? { label: `Fair ±${Math.round(gpsAccuracy)}m`, color: 'text-amber-700 dark:text-amber-300' }
          : { label: `Weak ±${Math.round(gpsAccuracy)}m`, color: 'text-rose-700 dark:text-rose-300' };

  const zonePill =
    currentZone === 'on_target'
      ? {
          text: useSpeedComparison ? 'On Speed' : 'On Pace',
          cls: 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/35',
        }
      : currentZone === 'too_slow'
        ? {
            text: 'Under · Speed Up',
            cls: 'bg-amber-50 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/35',
          }
        : currentZone === 'too_fast'
          ? {
              text: 'Over · Slow Down',
              cls: 'bg-rose-50 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/35',
            }
          : null;

  const paceSummary = !hapticAlertsEnabled
    ? 'Off'
    : useSpeedComparison
      ? `${(effectiveTargetSpeedKmh ?? 0).toFixed(1)} km/h ±${toleranceKmh} km/h · ${splitIntervalKm} km splits`
      : `${effectiveTargetPaceMin !== null ? formatPace(effectiveTargetPaceMin) : '--:--'} ±${toleranceSec}s · ${splitIntervalKm} km splits`;

  const intervalSummary = !intervalsEnabled
    ? 'Off'
    : `${jogMinutesInput.trim() || '3:00'} jog / ${walkMinutesInput.trim() || '1:00'} walk · ${
        intervalRoundsInput > 0 ? `${intervalRoundsInput} rd${intervalRoundsInput === 1 ? '' : 's'}` : 'Continuous'
      }`;

  const isIdle = !tracking && points.length === 0;
  const googleMapsUrl = buildGoogleMapsRouteUrl(points, activityType);

  if (!isOpen) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Outdoor GPS Route Tracker"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[94dvh] bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.08] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 flex items-center justify-center shrink-0">
              {isCycling ? (
                <Bike className="h-4 w-4 text-emerald-800 dark:text-emerald-300" />
              ) : (
                <MapPin className="h-4 w-4 text-emerald-800 dark:text-emerald-300" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Outdoor GPS Tracker
              </h2>
              <p className={`text-[10px] font-semibold ${signalMeta.color}`}>
                GPS: {signalMeta.label}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close outdoor tracker"
            onClick={() => {
              stopWatcher();
              releaseWakeLock();
              onClose();
            }}
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] space-y-3">
          {/* Activity Picker */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-kaizen-inset border border-slate-200 dark:border-slate-800">
            {ACTIVITIES.map(({ id, label, icon: Icon }) => {
              const active = activityType === id;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={tracking}
                  onClick={() => handleSelectActivity(id)}
                  className={`inline-flex items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-bold transition-colors ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {label}
                </button>
              );
            })}
          </div>

          {/* Permission / GPS Error Banner */}
          {gpsError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-300 dark:border-rose-500/35 px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-rose-800 dark:text-rose-200 leading-snug">
                {gpsError.message}
              </span>
              <button
                type="button"
                onClick={() => void fetchInitialFix()}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-700 text-white text-[10px] font-bold"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            </div>
          )}

          {/* Natural-Color Live Map + Frosted Stat Dock */}
          <div className="relative">
            <LiveRouteMap
              points={points}
              currentLocation={currentLocation}
              svgRoute={svgRoute}
              isDark={settings.theme === 'dark'}
              tracking={tracking && !paused}
              mapsApiKey={mapsApiKey}
              heightClass="h-56"
            />
            {zonePill && (
              <div className="pointer-events-none absolute top-2.5 left-2.5 z-[400]">
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border shadow-xs ${zonePill.cls}`}>
                  {zonePill.text}
                </span>
              </div>
            )}
            {intervalState && (
              <div className="mt-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Timer className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-300 shrink-0" />
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-900 dark:text-emerald-200 truncate">
                    {intervalState.phase === 'done'
                      ? 'Intervals Complete'
                      : intervalState.phase === 'jog'
                        ? `JOG · ${formatMMSS(intervalState.phaseRemainingSeconds)} left`
                        : `WALK REST · ${formatMMSS(intervalState.phaseRemainingSeconds)} left`}
                  </span>
                </div>
                <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 shrink-0 tabular-nums">
                  {intervalState.phase === 'walk'
                    ? 'Alerts muted'
                    : intervalState.phase === 'jog' && intervalState.phaseElapsedSeconds < 15
                      ? `Grace ${15 - intervalState.phaseElapsedSeconds}s`
                      : intervalState.totalRounds
                        ? `Rd ${intervalState.round}/${intervalState.totalRounds}`
                        : `Rd ${intervalState.round}`}
                </span>
              </div>
            )}
            <div className="mt-2 rounded-2xl bg-slate-50/95 dark:bg-kaizen-inset/95 border border-slate-200 dark:border-white/[0.08] p-2.5 grid grid-cols-4 gap-1 text-center">
              <div>
                <div className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Time
                </div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {formatDuration(elapsedSeconds)}
                </div>
              </div>
              <div>
                <div className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Dist
                </div>
                <div className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300 tabular-nums mt-0.5">
                  {distanceKm.toFixed(2)} km
                </div>
              </div>
              <div>
                <div className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  {isCycling ? 'Speed' : 'Pace'}
                </div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {isCycling
                    ? `${(rolling.speedKmh ?? avgSpeed ?? 0).toFixed(1)}`
                    : formatPace(rolling.paceMinPerKm ?? avgPace).replace(' /km', '')}
                </div>
                {!isIdle ? (
                  <div className="text-[8px] text-slate-400 tabular-nums">
                    Avg {isCycling ? `${(avgSpeed ?? 0).toFixed(1)} km/h` : formatPace(avgPace).replace(' /km', '')}
                  </div>
                ) : hapticAlertsEnabled && (effectiveTargetPaceMin !== null || effectiveTargetSpeedKmh !== null) ? (
                  <div className="text-[8px] text-emerald-700/80 dark:text-emerald-400/80 tabular-nums font-semibold">
                    Target {useSpeedComparison
                      ? `${(effectiveTargetSpeedKmh ?? 0).toFixed(1)} km/h`
                      : formatPace(effectiveTargetPaceMin).replace(' /km', '')}
                  </div>
                ) : null}
              </div>
              <div>
                <div className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">
                  Burn
                </div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {calories}
                </div>
                <div className="text-[8px] text-slate-400">kcal</div>
              </div>
            </div>
          </div>

          {/* Reusable Music Bar with Now Playing */}
          <MusicBar compact />

          {/* Primary Controls (above setup sections for fast access) */}
          <div className="flex items-center gap-2">
            {!tracking ? (
              <button
                type="button"
                onClick={() => void handleStart()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-3 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-sm font-extrabold min-h-[46px]"
              >
                <Play className="h-4 w-4 fill-current" />
                Start Tracking
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handlePauseResume()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-3 rounded-full border border-emerald-400 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 text-sm font-extrabold min-h-[46px]"
                >
                  {paused ? (
                    <>
                      <Play className="h-4 w-4 fill-current" />
                      Resume
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4 fill-current" />
                      Pause
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleStopAndSave}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-3 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-sm font-extrabold min-h-[46px]"
                >
                  <Square className="h-4 w-4 fill-current" />
                  Stop &amp; Save
                </button>
              </>
            )}
          </div>

          {/* Target Pace/Speed & Haptic Alerts (Collapsible) */}
          <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] overflow-hidden">
            <div className="flex items-center gap-2 px-3 py-2.5">
              <button
                type="button"
                aria-expanded={paceConfigOpen}
                onClick={() => setPaceConfigOpen((v) => !v)}
                className="flex-1 flex items-center justify-between gap-2 text-left min-w-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Vibrate className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                      Pace &amp; Split Alerts
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      {paceSummary}
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${
                    paceConfigOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <button
                type="button"
                role="switch"
                aria-label="Toggle pace and split alerts"
                aria-checked={hapticAlertsEnabled}
                onClick={() =>
                  setHapticAlertsEnabled((v) => {
                    const next = !v;
                    if (next && !paceConfigOpen) setPaceConfigOpen(true);
                    return next;
                  })
                }
                className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                  hapticAlertsEnabled
                    ? 'bg-emerald-800 dark:bg-emerald-500'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <div
                  className={`h-4 w-4 rounded-full bg-white transition-transform ${
                    hapticAlertsEnabled ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {hapticAlertsEnabled && paceConfigOpen && (
              <div className="px-3 pb-3 pt-2 border-t border-slate-200/80 dark:border-white/[0.06] space-y-2.5">
                {/* 3-way target mode selector */}
                <div className="grid grid-cols-3 gap-1 bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.08] rounded-xl p-0.5">
                  {(
                    [
                      { id: 'pace', label: 'Pace' },
                      { id: 'speed', label: 'Speed' },
                      { id: 'goal', label: 'Dist + Time' },
                    ] as const
                  ).map((mode) => {
                    const active = targetMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSwitchTargetMode(mode.id)}
                        className={`py-1.5 px-1 rounded-lg text-[10px] font-bold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>

                {/* Active mode inputs (converted equivalent shown inline) */}
                {targetMode === 'pace' && (
                  <label className="block text-[10px] text-slate-500 dark:text-slate-400 space-y-1">
                    <span className="font-semibold flex items-center justify-between gap-2">
                      <span>Target Pace (min:sec /km)</span>
                      {effectiveTargetSpeedKmh !== null && (
                        <span className="text-emerald-800 dark:text-emerald-300 font-bold tabular-nums">
                          = {effectiveTargetSpeedKmh.toFixed(1)} km/h
                        </span>
                      )}
                    </span>
                    <input
                      type="text"
                      inputMode="text"
                      placeholder="6:00"
                      value={targetPaceInput}
                      onChange={(e) => setTargetPaceInput(e.target.value)}
                      className="min-w-0 w-full h-8 rounded-lg bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 px-2.5 text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </label>
                )}

                {targetMode === 'speed' && (
                  <label className="block text-[10px] text-slate-500 dark:text-slate-400 space-y-1">
                    <span className="font-semibold flex items-center justify-between gap-2">
                      <span>Target Speed (km/h)</span>
                      {effectiveTargetPaceMin !== null && (
                        <span className="text-emerald-800 dark:text-emerald-300 font-bold tabular-nums">
                          = {formatPace(effectiveTargetPaceMin)}
                        </span>
                      )}
                    </span>
                    <input
                      type="number"
                      min="1"
                      max="80"
                      step="0.5"
                      placeholder="10"
                      value={targetSpeedInput}
                      onChange={(e) => setTargetSpeedInput(e.target.value)}
                      className="min-w-0 w-full h-8 rounded-lg bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 px-2.5 text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </label>
                )}

                {targetMode === 'goal' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="min-w-0 text-[10px] text-slate-500 dark:text-slate-400 space-y-1">
                        <span className="font-semibold">Distance (km)</span>
                        <input
                          type="number"
                          min="0.1"
                          max="300"
                          step="0.5"
                          placeholder="5"
                          value={goalDistanceInput}
                          onChange={(e) => setGoalDistanceInput(e.target.value)}
                          className="min-w-0 w-full h-8 rounded-lg bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 px-2.5 text-xs font-bold text-slate-900 dark:text-white"
                        />
                      </label>
                      <label className="min-w-0 text-[10px] text-slate-500 dark:text-slate-400 space-y-1">
                        <span className="font-semibold">Duration (min / h:mm:ss)</span>
                        <input
                          type="text"
                          placeholder="30 or 1:05:00"
                          value={goalDurationInput}
                          onChange={(e) => setGoalDurationInput(e.target.value)}
                          className="min-w-0 w-full h-8 rounded-lg bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 px-2.5 text-xs font-bold text-slate-900 dark:text-white"
                        />
                      </label>
                    </div>
                    <div className="rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-2.5 py-1.5 text-[11px] font-bold text-emerald-900 dark:text-emerald-300 tabular-nums">
                      {effectiveTargetPaceMin !== null && effectiveTargetSpeedKmh !== null
                        ? `Target: ${formatPace(effectiveTargetPaceMin)} · ${effectiveTargetSpeedKmh.toFixed(1)} km/h`
                        : 'Enter a valid distance & duration.'}
                    </div>
                  </div>
                )}

                {/* Tolerance + Split Alert */}
                <div className="grid grid-cols-2 gap-2">
                  <label className="min-w-0 text-[10px] text-slate-500 dark:text-slate-400 space-y-1">
                    <span className="font-semibold">Tolerance</span>
                    {useSpeedComparison ? (
                      <select
                        value={toleranceKmh}
                        onChange={(e) => setToleranceKmh(Number(e.target.value))}
                        className="min-w-0 w-full rounded-lg bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 leading-normal text-xs font-bold text-slate-900 dark:text-white"
                      >
                        <option value={1}>±1.0 km/h</option>
                        <option value={2}>±2.0 km/h</option>
                        <option value={3}>±3.0 km/h</option>
                      </select>
                    ) : (
                      <select
                        value={toleranceSec}
                        onChange={(e) => setToleranceSec(Number(e.target.value))}
                        className="min-w-0 w-full rounded-lg bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 leading-normal text-xs font-bold text-slate-900 dark:text-white"
                      >
                        <option value={10}>±10 sec/km</option>
                        <option value={15}>±15 sec/km</option>
                        <option value={25}>±25 sec/km</option>
                        <option value={30}>±30 sec/km</option>
                      </select>
                    )}
                  </label>
                  <label className="min-w-0 text-[10px] text-slate-500 dark:text-slate-400 space-y-1">
                    <span className="font-semibold">Split Alert</span>
                    <select
                      value={splitIntervalKm}
                      onChange={(e) => setSplitIntervalKm(Number(e.target.value))}
                      className="min-w-0 w-full rounded-lg bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 leading-normal text-xs font-bold text-slate-900 dark:text-white"
                    >
                      {isCycling ? (
                        <>
                          <option value={1}>Every 1 km</option>
                          <option value={5}>Every 5 km</option>
                        </>
                      ) : (
                        <>
                          <option value={0.5}>Every 0.5 km</option>
                          <option value={1}>Every 1.0 km</option>
                        </>
                      )}
                    </select>
                  </label>
                </div>

                {/* Compact Test Buzz (Under · Over only) */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[9px] font-bold uppercase text-slate-400">Test Buzz:</span>
                  <button
                    type="button"
                    onClick={() => handleTestBuzz('too_slow', 'Under Pace')}
                    className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-kaizen-surface text-[10px] font-bold text-slate-700 dark:text-slate-200"
                  >
                    Under
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTestBuzz('too_fast', 'Over Pace')}
                    className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-kaizen-surface text-[10px] font-bold text-slate-700 dark:text-slate-200"
                  >
                    Over
                  </button>
                  {testBuzzStatus && (testBuzzStatus.includes('Under') || testBuzzStatus.includes('Over')) && (
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {testBuzzStatus}
                    </span>
                  )}
                </div>
                {!settings.hapticsEnabled && (
                  <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    Device haptics are turned off in Settings.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Jog / Walk Interval Timer (Collapsible, hidden in Cycle mode) */}
          {!isCycling && (
          <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] overflow-hidden">
            <div className="flex items-center gap-2 px-3 py-2.5">
              <button
                type="button"
                aria-expanded={intervalConfigOpen}
                onClick={() => setIntervalConfigOpen((v) => !v)}
                className="flex-1 flex items-center justify-between gap-2 text-left min-w-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Timer className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                      Jog / Walk Intervals
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      {intervalSummary}
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${
                    intervalConfigOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <button
                type="button"
                role="switch"
                aria-label="Toggle jog walk intervals"
                aria-checked={intervalsEnabled}
                onClick={() =>
                  setIntervalsEnabled((v) => {
                    const next = !v;
                    if (next && !intervalConfigOpen) setIntervalConfigOpen(true);
                    return next;
                  })
                }
                className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                  intervalsEnabled
                    ? 'bg-emerald-800 dark:bg-emerald-500'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <div
                  className={`h-4 w-4 rounded-full bg-white transition-transform ${
                    intervalsEnabled ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            {intervalsEnabled && intervalConfigOpen && (
              <div className="px-3 pb-3 pt-2 border-t border-slate-200/80 dark:border-white/[0.06] space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <label className="min-w-0 text-[10px] text-slate-500 dark:text-slate-400 space-y-1">
                    <span className="font-semibold">Jog (m:ss)</span>
                    <input
                      type="text"
                      disabled={tracking}
                      value={jogMinutesInput}
                      onChange={(e) => setJogMinutesInput(e.target.value)}
                      placeholder="3:00"
                      className="min-w-0 w-full h-8 rounded-lg bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 px-2 text-xs font-bold text-slate-900 dark:text-white disabled:opacity-60"
                    />
                  </label>
                  <label className="min-w-0 text-[10px] text-slate-500 dark:text-slate-400 space-y-1">
                    <span className="font-semibold">Walk (m:ss)</span>
                    <input
                      type="text"
                      disabled={tracking}
                      value={walkMinutesInput}
                      onChange={(e) => setWalkMinutesInput(e.target.value)}
                      placeholder="1:00"
                      className="min-w-0 w-full h-8 rounded-lg bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 px-2 text-xs font-bold text-slate-900 dark:text-white disabled:opacity-60"
                    />
                  </label>
                  <label className="min-w-0 text-[10px] text-slate-500 dark:text-slate-400 space-y-1">
                    <span className="font-semibold">Rounds</span>
                    <select
                      disabled={tracking}
                      value={intervalRoundsInput}
                      onChange={(e) => setIntervalRoundsInput(Number(e.target.value))}
                      className="min-w-0 w-full rounded-lg bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 px-2 py-1.5 leading-normal text-xs font-bold text-slate-900 dark:text-white disabled:opacity-60"
                    >
                      <option value={0}>Continuous</option>
                      {[1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'round' : 'rounds'}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-bold uppercase text-slate-400">Test Buzz:</span>
                    <button
                      type="button"
                      onClick={() => handleTestBuzz('switch_jog', 'Interval Jog')}
                      className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-kaizen-surface text-[10px] font-bold text-slate-700 dark:text-slate-200"
                    >
                      Interval
                    </button>
                    {testBuzzStatus && testBuzzStatus.includes('Interval') && (
                      <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        {testBuzzStatus}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Pace alerts auto-mute on Walk Rest and during the first 15s of each Jog phase.
                </p>
              </div>
            )}
          </div>
          )}

          {/* Route Name (when idle or stopped) */}
          {!tracking && (
            <input
              type="text"
              autoComplete="off"
              value={routeName}
              onChange={(e) => setRouteName(e.target.value)}
              placeholder={`Route name (optional, e.g., Morning ${isCycling ? 'Ride' : 'Run'})`}
              className="w-full bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-700"
            />
          )}

          {/* Saved Route + Strava GPX */}
          {savedNotice && (
            <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 p-3 space-y-2">
              <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                Saved "{savedNotice.name}" ({savedNotice.distanceKm.toFixed(2)} km)
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => void exportRouteGpx(savedNotice)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-[11px] font-bold"
                >
                  <Download className="h-3 w-3" />
                  Export GPX / Share to Strava
                </button>
                <button
                  type="button"
                  onClick={() => void exportRouteTcx(savedNotice)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-700/40 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 text-[11px] font-bold text-emerald-900 dark:text-emerald-200"
                >
                  <Download className="h-3 w-3" />
                  TCX
                </button>
                <a
                  href={STRAVA_UPLOAD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-kaizen-surface text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                >
                  <ExternalLink className="h-3 w-3" />
                  Open Strava Upload
                </a>
              </div>
            </div>
          )}

          {/* Splits */}
          {splits.length > 0 && (
            <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] p-3 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                Splits (per km)
              </div>
              <div className="space-y-1">
                {splits.map((s) => (
                  <div
                    key={s.km}
                    className="flex items-center justify-between text-[11px] tabular-nums"
                  >
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      KM {s.km}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {formatDuration(s.durationSeconds)}
                    </span>
                    <span className="font-bold text-emerald-800 dark:text-emerald-300">
                      {isCycling
                        ? `${(s.speedKmh ?? 0).toFixed(1)} km/h`
                        : formatPace(s.paceMinPerKm)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Deep Links */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {googleMapsUrl && (
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-kaizen-inset text-[11px] font-semibold text-slate-700 dark:text-slate-300"
              >
                <ExternalLink className="h-3 w-3" />
                Open in Google Maps
              </a>
            )}
            <a
              href={buildNearbySearchUrl(isCycling ? 'bike trails' : 'parks', currentLocation ?? undefined)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-kaizen-inset text-[11px] font-semibold text-slate-700 dark:text-slate-300"
            >
              <MapPin className="h-3 w-3" />
              Find Nearby {isCycling ? 'Trails' : 'Parks'}
            </a>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
