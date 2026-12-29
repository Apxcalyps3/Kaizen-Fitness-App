import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarCheck,
  Check,
  Dumbbell,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { buildProgramDayPlan, getProgramProgress } from '../data/programs';
import { useFitnessStore } from '../store/useFitnessStore';
import { SET_STYLE_LABELS, type WorkoutPlan, type WorkoutProgram } from '../types/workout';

interface ProgramDetailViewProps {
  program: WorkoutProgram;
  onBack: () => void;
  onStartDay: (dayNumber: number, dayPlan: WorkoutPlan) => void;
  onDeleteCustom?: (programId: string) => void;
}

export const ProgramDetailView: React.FC<ProgramDetailViewProps> = ({
  program,
  onBack,
  onStartDay,
  onDeleteCustom,
}) => {
  const {
    activeProgram,
    startProgram,
    leaveProgram,
    getExerciseById,
    getProgramById,
  } = useFitnessStore();

  const isEnrolledHere = activeProgram?.programId === program.id;
  const otherActiveProgram =
    activeProgram && !isEnrolledHere
      ? getProgramById(activeProgram.programId)
      : undefined;

  const progress = useMemo(
    () => getProgramProgress(program, activeProgram),
    [program, activeProgram]
  );

  const [selectedDayNum, setSelectedDayNum] = useState<number>(
    isEnrolledHere ? progress.nextDayNumber : 1
  );
  const [confirmSwitch, setConfirmSwitch] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const selectedDay = program.schedule.find((d) => d.dayNumber === selectedDayNum);
  const selectedDayPlan = useMemo(
    () => buildProgramDayPlan(program, selectedDayNum),
    [program, selectedDayNum]
  );
  const isSelectedCompleted = Boolean(
    isEnrolledHere && activeProgram?.completedDays[selectedDayNum]
  );

  const handleEnroll = () => {
    if (otherActiveProgram && !confirmSwitch) {
      setConfirmSwitch(true);
      return;
    }
    startProgram(program.id);
    setConfirmSwitch(false);
    const firstWorkout = program.schedule.find((d) => d.type === 'workout');
    if (firstWorkout) setSelectedDayNum(firstWorkout.dayNumber);
  };

  const handleLaunchDay = (dayNumber: number) => {
    const plan = buildProgramDayPlan(program, dayNumber);
    if (!plan) return;
    if (!isEnrolledHere) {
      startProgram(program.id);
    }
    onStartDay(dayNumber, plan);
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300 min-h-[40px]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Programs
        </button>

        {program.isCustom && onDeleteCustom && !confirmDelete && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label={`Delete ${program.name}`}
            className="h-9 w-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-500/40 flex items-center justify-center"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {confirmDelete && onDeleteCustom && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 p-3 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
            Delete this custom program?
          </span>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onDeleteCustom(program.id)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Program Summary Card */}
      <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-3 shadow-xs">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {isEnrolledHere && (
              <span className="text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink">
                Active
              </span>
            )}
            {program.isCustom && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-300">
                Custom
              </span>
            )}
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {program.difficulty}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {program.equipmentTag}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {program.daysPerWeek} days/wk · 30 days
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
            {program.name}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {program.description}
          </p>
        </div>

        {isEnrolledHere && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                <CalendarCheck className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-400" />
                {progress.completedWorkoutDays} / {progress.totalWorkoutDays} workouts
              </span>
              <span className="font-bold text-emerald-800 dark:text-emerald-400 tabular-nums">
                {progress.percent}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-800 dark:bg-emerald-500 transition-all"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        )}

        {isEnrolledHere ? (
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => handleLaunchDay(progress.nextDayNumber)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-sm font-extrabold min-h-[44px] kaizen-glow-cta transition-all"
            >
              {progress.isCompleted ? (
                <>
                  <RotateCcw className="h-4 w-4" />
                  Repeat Day {progress.nextDayNumber}
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  Start Day {progress.nextDayNumber}
                </>
              )}
            </button>

            {!confirmLeave ? (
              <button
                type="button"
                onClick={() => setConfirmLeave(true)}
                className="w-full py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
              >
                Leave Program
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 p-2.5">
                <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                  Leave active program?
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmLeave(false)}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      leaveProgram();
                      setConfirmLeave(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                  >
                    Leave
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : confirmSwitch && otherActiveProgram ? (
          <div className="rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-3 space-y-2">
            <p className="text-xs text-amber-900 dark:text-amber-200">
              Switch from <strong>{otherActiveProgram.name}</strong>? Your current
              program progress will be replaced.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmSwitch(false)}
                className="py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleEnroll}
                className="py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold"
              >
                Switch Program
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleEnroll}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-sm font-extrabold min-h-[44px] kaizen-glow-cta transition-all"
          >
            <Play className="h-4 w-4 fill-current" />
            Start This 30-Day Program
          </button>
        )}
      </div>

      {/* 30-Day Grid */}
      <section className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-3.5 space-y-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            30-Day Schedule
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Tap any day to preview
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {program.schedule.map((day) => {
            const isCompleted = Boolean(
              isEnrolledHere && activeProgram?.completedDays[day.dayNumber]
            );
            const isNext =
              isEnrolledHere &&
              !progress.isCompleted &&
              day.dayNumber === progress.nextDayNumber;
            const isSelected = day.dayNumber === selectedDayNum;
            const isRest = day.type === 'rest';

            return (
              <button
                key={day.dayNumber}
                type="button"
                aria-pressed={isSelected}
                aria-label={`Day ${day.dayNumber}: ${day.title}`}
                onClick={() => setSelectedDayNum(day.dayNumber)}
                className={`relative rounded-xl py-2 px-1 flex flex-col items-center justify-center min-h-[48px] border transition-colors ${
                  isSelected ? 'ring-2 ring-emerald-500 ring-offset-1 ring-offset-white dark:ring-offset-slate-900' : ''
                } ${
                  isCompleted
                    ? 'bg-emerald-800 dark:bg-emerald-500 border-emerald-800 dark:border-emerald-400 text-white dark:text-kaizen-cta-ink'
                    : isNext
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-600 dark:border-emerald-400 text-emerald-900 dark:text-emerald-200'
                      : isRest
                        ? 'bg-slate-50 dark:bg-kaizen-inset border-slate-200/80 dark:border-white/[0.05] text-slate-400 dark:text-slate-500'
                        : 'bg-white dark:bg-kaizen-elevated border-slate-200 dark:border-white/[0.07] text-slate-800 dark:text-slate-200 hover:border-emerald-500/40'
                }`}
              >
                <span className="text-[11px] font-bold leading-none tabular-nums">
                  D{day.dayNumber}
                </span>
                <span className="mt-1 text-[9px] font-semibold leading-none inline-flex items-center gap-0.5">
                  {isCompleted ? (
                    <Check className="h-3 w-3" />
                  ) : isNext ? (
                    'Next'
                  ) : isRest ? (
                    'Rest'
                  ) : (
                    'Work'
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Day Preview Card */}
      {selectedDay && (
        <section className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-4 space-y-3 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  Day {selectedDay.dayNumber}
                </span>
                {selectedDay.progression?.label && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-300">
                    {selectedDay.progression.label}
                  </span>
                )}
                {isSelectedCompleted && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-800 dark:bg-emerald-600 text-white">
                    Completed
                  </span>
                )}
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1.5">
                {selectedDay.title}
              </h3>
            </div>
          </div>

          {selectedDay.type === 'rest' || !selectedDayPlan ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center shrink-0">
                <Dumbbell className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Active Recovery
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Walk, stretch, hydrate, and come back strong for the next training day.
                </p>
              </div>
            </div>
          ) : (
            <>
              <ul className="space-y-1.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-3">
                {selectedDayPlan.exercises.map((pe) => {
                  const ex = getExerciseById(pe.exerciseId);
                  return (
                    <li
                      key={pe.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {ex?.name ?? pe.exerciseId}
                        </span>
                        {pe.groupType && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300">
                            {pe.groupType}
                          </span>
                        )}
                        {pe.setStyle && pe.setStyle !== 'standard' && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300">
                            {SET_STYLE_LABELS[pe.setStyle]}
                          </span>
                        )}
                      </div>
                      <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0 tabular-nums">
                        {pe.sets} × {pe.reps} · {pe.restSeconds}s
                      </span>
                    </li>
                  );
                })}
              </ul>

              <button
                type="button"
                onClick={() => handleLaunchDay(selectedDay.dayNumber)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-sm font-extrabold min-h-[44px] kaizen-glow-cta transition-all"
              >
                {isSelectedCompleted ? (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    Repeat Day {selectedDay.dayNumber}
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    Start Day {selectedDay.dayNumber}
                  </>
                )}
              </button>
            </>
          )}
        </section>
      )}
    </div>
  );
};
