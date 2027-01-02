import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  BookOpen,
  Bug,
  Check,
  ChevronDown,
  Copy,
  Download,
  Dumbbell,
  ExternalLink,
  HelpCircle,
  Info,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import {
  APP_VERSION,
  APP_VERSION_LABEL,
  GITHUB_RELEASES_URL,
  type UpdateCheckResult,
  checkForAppUpdate,
  formatLastChecked,
  getCachedUpdateCheck,
} from '../utils/appUpdater';
import { getPlatformDiagnosticLabel, isNativeApp } from '../utils/pwa';
import {
  GITHUB_ISSUES_URL,
  type IssueCategory,
  buildGitHubIssueUrl,
  buildPlaintextReport,
  formatUrlIssueBody,
} from '../utils/githubIssue';

interface AboutHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdateStatusChange?: (hasUpdate: boolean) => void;
}

type ModalTab = 'about' | 'help' | 'report';

const ISSUE_CATEGORIES: { id: IssueCategory; label: string }[] = [
  { id: 'bug', label: 'Bug' },
  { id: 'enhancement', label: 'Feature' },
  { id: 'question', label: 'Question' },
];

interface GuideItem {
  id: string;
  title: string;
  summary: string;
  tips: string[];
}

const GUIDE_ITEMS: GuideItem[] = [
  {
    id: 'plans',
    title: 'Plans, Routines & Smart Generator',
    summary:
      'Organize individual workout plans into Routines so you can activate or pause an entire training split in one tap.',
    tips: [
      'Use the Routines tab to expand any grouped plan and preview its exercise list before starting.',
      'Open Full Plan List to rename plans inline, toggle active/paused status, or multi-select plans into a new routine.',
      'Use Smart Generator (under Programs or Full Plan List) to select only your available equipment and compile plans directly into a routine.',
    ],
  },
  {
    id: 'workout',
    title: 'Active Workout (Checklist & Guided)',
    summary:
      'Track sets in flexible Checklist mode or step through exercises hands-free with Guided mode.',
    tips: [
      'Switch between 1× Total and 2× Per Hand weight modes, add +Strap weight, or enable L/R unilateral rep inputs.',
      'Tap the (i) button for target muscles, 3-step form cues, and common mistakes without pausing your timers.',
      'Use Skip / Undo on any exercise, customize Voice Coach cues, and launch your preferred music app from the Music Bar.',
    ],
  },
  {
    id: 'muscles',
    title: 'Target Muscle Visuals & Zoom',
    summary:
      'Inspect overall muscle focus across Home cards, Routines, Programs, and individual workout plans.',
    tips: [
      'Primary muscles appear in deep green and secondary muscles in soft sage on a high-contrast anatomy stage.',
      'Tap any compact muscle diagram to open the zoom viewer (100% / 140% / 180%) with full primary and secondary breakdowns.',
    ],
  },
  {
    id: 'body',
    title: 'Steps, Live GPS Map, Health & Nutrition',
    summary:
      'Monitor daily movement, body metrics, and offline-first nutrition tracking in the Body tab.',
    tips: [
      'Steps includes a weekly/monthly Step Calendar (tap any day to edit) and a live GPS Outdoor Tracker with route previews and Google Maps links.',
      'Health tracks birthdate (auto age), height, auto-calculated BMI/BMR/TDEE, timestamped weight logs, and Weight/BMI trend charts.',
      'Nutrition provides a scrollable offline food catalog with macro filters, star-to-pin favorites, discoverable online search, timestamped meal logs, and a 14-day Calorie Trend chart.',
    ],
  },
  {
    id: 'settings',
    title: 'Backups, Clock Format & Settings',
    summary:
      'All workout, health, and nutrition logs are stored locally on your device for speed and privacy.',
    tips: [
      'Switch between Dark and Light matte greenscale themes and 12-Hour / 24-Hour time formats in Settings.',
      'Enable Automatic Local Backup (Daily or Weekly) and periodically export a JSON file for off-device safekeeping.',
      'Configure workout reminders, Health Connect sync (on Android), Voice Coach gender, and preferred music app from Settings.',
    ],
  },
];

export const AboutHelpModal: React.FC<AboutHelpModalProps> = ({
  isOpen,
  onClose,
  onUpdateStatusChange,
}) => {
  const { settings } = useFitnessStore();
  const [tab, setTab] = useState<ModalTab>('about');
  const [openGuideId, setOpenGuideId] = useState<string>(GUIDE_ITEMS[0].id);
  const [issueCategory, setIssueCategory] = useState<IssueCategory>('bug');
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [issueSteps, setIssueSteps] = useState('');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [copied, setCopied] = useState(false);
  const [urlTruncatedNotice, setUrlTruncatedNotice] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(() =>
    getCachedUpdateCheck()
  );

  const handleCheckForUpdates = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const result = await checkForAppUpdate();
      setUpdateResult(result);
      onUpdateStatusChange?.(result.status === 'update_available');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const isNative = isNativeApp();
  const platform = getPlatformDiagnosticLabel();
  const themeLabel = settings.theme === 'dark' ? 'Dark' : 'Light';
  const viewportLabel =
    typeof window !== 'undefined'
      ? `${window.innerWidth}×${window.innerHeight}`
      : undefined;

  const canSubmitIssue =
    issueTitle.trim().length > 0 && issueDesc.trim().length > 0;

  const reportPayload = {
    category: issueCategory,
    title: issueTitle,
    description: issueDesc,
    steps: issueCategory === 'bug' ? issueSteps : undefined,
    includeDiagnostics,
    diagnostics: {
      appVersion: APP_VERSION_LABEL,
      platform,
      theme: themeLabel,
      viewport: viewportLabel,
    },
  };

  const handleOpenGitHubIssue = () => {
    if (!canSubmitIssue) return;
    const { truncated } = formatUrlIssueBody(reportPayload);
    if (truncated) {
      const fullText = buildPlaintextReport(reportPayload);
      void navigator.clipboard?.writeText(fullText).catch(() => {});
      setUrlTruncatedNotice(true);
      window.setTimeout(() => setUrlTruncatedNotice(false), 6000);
    } else {
      setUrlTruncatedNotice(false);
    }
    const url = buildGitHubIssueUrl(reportPayload);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopyReport = async () => {
    const text = buildPlaintextReport(reportPayload);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in insecure contexts
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="About & Help"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.08] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 flex items-center justify-center shrink-0">
              <HelpCircle className="h-4 w-4 text-emerald-800 dark:text-emerald-300" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              About &amp; Help
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close about and help"
            onClick={onClose}
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 pt-3 pb-2 shrink-0">
          <div
            role="tablist"
            aria-label="About and help sections"
            className="grid grid-cols-3 gap-1 p-1 rounded-full bg-slate-100 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'about'}
              onClick={() => setTab('about')}
              className={`inline-flex items-center justify-center gap-1 py-2 rounded-full text-[11px] font-bold transition-all min-h-[36px] ${
                tab === 'about'
                  ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Info className="h-3.5 w-3.5 shrink-0" />
              About
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'help'}
              onClick={() => setTab('help')}
              className={`inline-flex items-center justify-center gap-1 py-2 rounded-full text-[11px] font-bold transition-all min-h-[36px] ${
                tab === 'help'
                  ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              Help
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'report'}
              onClick={() => setTab('report')}
              className={`inline-flex items-center justify-center gap-1 py-2 rounded-full text-[11px] font-bold transition-all min-h-[36px] ${
                tab === 'report'
                  ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Bug className="h-3.5 w-3.5 shrink-0" />
              Report
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-2 space-y-3.5">
          {tab === 'about' && (
            <>
              <div className="rounded-2xl bg-emerald-50/70 dark:bg-kaizen-inset border border-emerald-200/80 dark:border-emerald-500/25 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      aria-hidden="true"
                      className="flex flex-col items-center justify-center leading-none gap-[1px] shrink-0 select-none"
                    >
                      <span className="font-kaizen-kanji font-normal text-[19px] leading-[0.95] bg-gradient-to-b from-emerald-700 via-emerald-800 to-emerald-950 dark:from-emerald-300 dark:via-emerald-400 dark:to-emerald-500 bg-clip-text text-transparent">
                        改
                      </span>
                      <span className="font-kaizen-kanji font-normal text-[19px] leading-[0.95] bg-gradient-to-b from-emerald-700 via-emerald-800 to-emerald-950 dark:from-emerald-300 dark:via-emerald-400 dark:to-emerald-500 bg-clip-text text-transparent">
                        善
                      </span>
                    </div>
                    <span className="font-kaizen-brand font-normal text-[26px] leading-tight pr-1 text-slate-900 dark:text-white">
                      Kaizen
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-800/10 dark:bg-emerald-500/15 border border-emerald-700/25 dark:border-emerald-400/30 text-emerald-900 dark:text-emerald-300">
                    {APP_VERSION_LABEL}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Continuous daily improvement — 100% offline-first fitness, nutrition, and outdoor training tracker.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] p-3 space-y-1">
                  <WifiOff className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    100% Offline-First
                  </div>
                  <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    Works anywhere with bundled exercises, GIFs, and foods.
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] p-3 space-y-1">
                  <Dumbbell className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Smart Training
                  </div>
                  <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    Routines, equipment-aware splits, and Guided mode.
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] p-3 space-y-1">
                  <Activity className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Body &amp; Nutrition
                  </div>
                  <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    Steps, GPS routes, BMI trends, and calorie tracking.
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] p-3 space-y-1">
                  <ShieldCheck className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Privacy &amp; Backups
                  </div>
                  <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    No account required; local snapshots &amp; JSON export.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] divide-y divide-slate-200 dark:divide-white/[0.07] text-xs">
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">Version</span>
                  <span className="font-bold text-slate-900 dark:text-white">{APP_VERSION}</span>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">Data Storage</span>
                  <span className="font-bold text-slate-900 dark:text-white">Local Device (Offline)</span>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">Design</span>
                  <span className="font-bold text-slate-900 dark:text-white">Matte Greenscale</span>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] p-3.5 space-y-2.5">
                {!isNative ? (
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      App Updates
                    </div>
                    <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      This web app updates automatically in the background. When a new version is ready, tap <span className="font-semibold text-emerald-800 dark:text-emerald-300">Refresh</span> on the update banner.
                    </p>
                  </div>
                ) : (
                <>
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      App Updates
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {updateResult
                        ? `Last checked: ${formatLastChecked(updateResult.checkedAt)}`
                        : 'Check GitHub Releases for a newer APK.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={checkingUpdate}
                    onClick={() => void handleCheckForUpdates()}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-60 text-white dark:text-kaizen-cta-ink text-[11px] font-bold min-h-[34px] transition-colors"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 shrink-0 ${checkingUpdate ? 'animate-spin' : ''}`}
                    />
                    {checkingUpdate
                      ? 'Checking…'
                      : updateResult?.status === 'offline' ||
                          updateResult?.status === 'error'
                        ? 'Retry'
                        : updateResult?.status === 'up_to_date'
                          ? 'Check Again'
                          : 'Check for Updates'}
                  </button>
                </div>

                {!checkingUpdate && updateResult?.status === 'up_to_date' && (
                  <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 px-3 py-2 flex items-center gap-2 text-[11px] font-medium text-emerald-900 dark:text-emerald-300">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span>You&apos;re on the latest version ({APP_VERSION_LABEL}).</span>
                  </div>
                )}

                {!checkingUpdate && updateResult?.status === 'update_available' && (
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-300 dark:border-emerald-500/35 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-emerald-950 dark:text-emerald-200">
                        Update Available
                      </span>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink">
                        v{updateResult.latestVersion}
                      </span>
                    </div>
                    {updateResult.releaseNotes && (
                      <p className="text-[11px] leading-snug text-slate-700 dark:text-slate-300 whitespace-pre-line">
                        {updateResult.releaseNotes}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {updateResult.apkDownloadUrl && (
                        <a
                          href={updateResult.apkDownloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-[11px] font-bold min-h-[34px]"
                        >
                          <Download className="h-3.5 w-3.5 shrink-0" />
                          Download APK
                        </a>
                      )}
                      <a
                        href={updateResult.releaseUrl || GITHUB_RELEASES_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-emerald-700/30 dark:border-emerald-400/35 bg-white/80 dark:bg-kaizen-surface text-emerald-900 dark:text-emerald-300 text-[11px] font-bold min-h-[34px]"
                      >
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        View on GitHub
                      </a>
                    </div>
                  </div>
                )}

                {!checkingUpdate &&
                  (updateResult?.status === 'offline' ||
                    updateResult?.status === 'error') && (
                    <div className="rounded-xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.08] px-3 py-2 flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                      <WifiOff className="h-3.5 w-3.5 shrink-0 mt-0.5 text-slate-500 dark:text-slate-400" />
                      <span className="leading-snug">
                        {updateResult.errorMessage ??
                          'Could not check for updates right now. Kaizen continues working 100% offline.'}
                      </span>
                    </div>
                  )}
                </>
                )}
              </div>
            </>
          )}

          {tab === 'help' && (
            <>
              <div className="space-y-2">
                {GUIDE_ITEMS.map((item) => {
                  const isOpenItem = openGuideId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpenItem}
                        onClick={() =>
                          setOpenGuideId((curr) => (curr === item.id ? '' : item.id))
                        }
                        className="w-full flex items-center justify-between gap-2 px-3.5 py-3 text-left"
                      >
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0 transition-transform ${
                            isOpenItem ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpenItem && (
                        <div className="px-3.5 pb-3 pt-0.5 space-y-2 border-t border-slate-200/70 dark:border-white/[0.06]">
                          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 pt-2">
                            {item.summary}
                          </p>
                          <ul className="space-y-1.5">
                            {item.tips.map((tip) => (
                              <li
                                key={tip}
                                className="flex items-start gap-2 text-[11px] leading-snug text-slate-600 dark:text-slate-400"
                              >
                                <span
                                  aria-hidden="true"
                                  className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-700 dark:bg-emerald-400 shrink-0"
                                />
                                <span>{tip}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 p-3 flex items-start gap-2.5">
                <Sparkles className="h-4 w-4 text-emerald-800 dark:text-emerald-300 shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed text-emerald-950 dark:text-emerald-200">
                  <span className="font-bold">Backup Tip:</span> Turn on Automatic Local Backup in{' '}
                  <span className="font-semibold">Settings</span> and export a JSON copy occasionally before clearing browser storage or switching devices.
                </p>
              </div>
            </>
          )}

          {tab === 'report' && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  Category
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {ISSUE_CATEGORIES.map(({ id, label }) => {
                    const active = issueCategory === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setIssueCategory(id)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors min-h-[38px] ${
                          active
                            ? 'bg-emerald-800 dark:bg-emerald-500 border-emerald-800 dark:border-emerald-400 text-white dark:text-kaizen-cta-ink'
                            : 'bg-slate-50 dark:bg-kaizen-inset border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:border-emerald-500/50'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="kaizen-issue-title"
                  className="text-[11px] font-bold text-slate-700 dark:text-slate-300"
                >
                  Title
                </label>
                <input
                  id="kaizen-issue-title"
                  type="text"
                  aria-label="Issue title"
                  value={issueTitle}
                  onChange={(e) => setIssueTitle(e.target.value)}
                  placeholder="Short summary of the bug or idea"
                  className="w-full bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.08] rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-400"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="kaizen-issue-desc"
                  className="text-[11px] font-bold text-slate-700 dark:text-slate-300"
                >
                  Description
                </label>
                <textarea
                  id="kaizen-issue-desc"
                  rows={3}
                  aria-label="Issue description"
                  value={issueDesc}
                  onChange={(e) => setIssueDesc(e.target.value)}
                  placeholder="What happened, or what would you like improved?"
                  className="w-full bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.08] rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-400 resize-none"
                />
              </div>

              {issueCategory === 'bug' && (
                <div className="space-y-1">
                  <label
                    htmlFor="kaizen-issue-steps"
                    className="text-[11px] font-bold text-slate-700 dark:text-slate-300"
                  >
                    Steps to reproduce (optional)
                  </label>
                  <textarea
                    id="kaizen-issue-steps"
                    rows={2}
                    aria-label="Steps to reproduce"
                    value={issueSteps}
                    onChange={(e) => setIssueSteps(e.target.value)}
                    placeholder="1. Open Plans  2. Tap ..."
                    className="w-full bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.08] rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-400 resize-none"
                  />
                </div>
              )}

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDiagnostics}
                  onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-emerald-700 dark:accent-emerald-500 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-slate-900 dark:text-white">
                    Include app &amp; device info (no personal data)
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {APP_VERSION_LABEL} · {platform} · {themeLabel}
                    {viewportLabel ? ` · ${viewportLabel}` : ''}
                  </div>
                </div>
              </label>

              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={handleOpenGitHubIssue}
                  disabled={!canSubmitIssue}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-45 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[44px] transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  Send to GitHub Issues
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyReport()}
                  disabled={!canSubmitIssue}
                  aria-label="Copy report"
                  className="inline-flex items-center justify-center gap-1 px-3.5 py-2.5 rounded-full border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-kaizen-inset hover:border-emerald-500/50 disabled:opacity-45 text-slate-700 dark:text-slate-200 text-xs font-bold min-h-[44px] shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              {urlTruncatedNotice && (
                <div
                  role="status"
                  className="text-[11px] font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/35 rounded-xl px-3 py-2 text-center"
                >
                  Report was shortened to fit GitHub&apos;s URL limit — full report copied to your clipboard. Paste it into the issue description if needed.
                </div>
              )}

              <p className="text-[10px] leading-snug text-center text-slate-500 dark:text-slate-400">
                Opens a pre-filled report on GitHub where you can review and submit.{' '}
                <a
                  href={GITHUB_ISSUES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-emerald-800 dark:text-emerald-400 hover:underline"
                >
                  Browse existing issues
                </a>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
