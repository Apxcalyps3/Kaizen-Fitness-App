import React, { useRef, useState } from 'react';
import {
  Download,
  RotateCcw,
  Upload,
  Vibrate,
  Volume2,
} from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import { REST_PRESETS } from '../types/workout';

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings, exportData, importData, resetData } =
    useFitnessStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExport = () => {
    const json = exportData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kaizen-backup-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage({ type: 'success', text: 'Backup exported successfully.' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = importData(text);
      if (result.ok) {
        setStatusMessage({ type: 'success', text: 'Backup restored successfully!' });
      } else {
        setStatusMessage({
          type: 'error',
          text: result.error ?? 'Failed to import backup.',
        });
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'Could not read the selected file.' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-white">Settings</h2>
        <p className="text-xs text-slate-400">
          Preferences & offline backup management
        </p>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`p-3 rounded-xl text-xs font-medium border ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Units & Rest */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-white">Weight Unit</div>
            <div className="text-xs text-slate-400">Default display across plans</div>
          </div>
          <div className="grid grid-cols-2 bg-slate-950 border border-slate-800 rounded-xl p-1">
            {(['kg', 'lbs'] as const).map((unit) => {
              const active = settings.weightUnit === unit;
              return (
                <button
                  key={unit}
                  type="button"
                  onClick={() => updateSettings({ weightUnit: unit })}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors ${
                    active ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  {unit}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-800/80">
          <div>
            <div className="text-sm font-semibold text-white">Default Rest Timer</div>
            <div className="text-xs text-slate-400">
              Applied when adding new exercises to a plan
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {REST_PRESETS.map((preset) => {
              const active = settings.defaultRestSeconds === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateSettings({ defaultRestSeconds: preset })}
                  className={`py-2 rounded-xl text-xs font-semibold border transition-colors min-h-[40px] ${
                    active
                      ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                      : 'bg-slate-950 text-slate-300 border-slate-800'
                  }`}
                >
                  {preset}s
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Timer Feedback */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl divide-y divide-slate-800/80">
        <button
          type="button"
          onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
          className="w-full p-4 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 text-left">
            <Volume2 className="h-5 w-5 text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-white">Rest Timer Sound</div>
              <div className="text-xs text-slate-400">
                Play a chime when rest reaches 0:00
              </div>
            </div>
          </div>
          <div
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              settings.soundEnabled ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
          >
            <div
              className={`h-5 w-5 rounded-full bg-white transition-transform ${
                settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ hapticsEnabled: !settings.hapticsEnabled })}
          className="w-full p-4 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 text-left">
            <Vibrate className="h-5 w-5 text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-white">Haptic Feedback</div>
              <div className="text-xs text-slate-400">
                Subtle vibration on Android when completing sets
              </div>
            </div>
          </div>
          <div
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              settings.hapticsEnabled ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
          >
            <div
              className={`h-5 w-5 rounded-full bg-white transition-transform ${
                settings.hapticsEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </div>
        </button>
      </div>

      {/* Backup & Restore */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div>
          <div className="text-sm font-semibold text-white">Backup & Restore</div>
          <div className="text-xs text-slate-400">
            Save your plans, custom exercises, and history as a JSON file
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/50 text-xs font-semibold text-white min-h-[44px]"
          >
            <Download className="h-4 w-4 text-emerald-400" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/50 text-xs font-semibold text-white min-h-[44px]"
          >
            <Upload className="h-4 w-4 text-emerald-400" />
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {/* Reset */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold min-h-[44px]"
          >
            <RotateCcw className="h-4 w-4" />
            Reset App Data to Defaults
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-rose-300 text-center font-medium">
              This will restore starter plans and erase custom data & history.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="py-2.5 rounded-xl border border-slate-700 text-xs font-medium text-slate-200 min-h-[42px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetData();
                  setConfirmReset(false);
                  setStatusMessage({
                    type: 'success',
                    text: 'App reset to default starter data.',
                  });
                }}
                className="py-2.5 rounded-xl bg-rose-500 text-white text-xs font-bold min-h-[42px]"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-center text-[11px] text-slate-500 pt-1">
        Kaizen v1.0.0 · 100% Offline-First
      </p>
    </div>
  );
};
