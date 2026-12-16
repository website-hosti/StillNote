import React, { useState } from 'react';
import { Archive, Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { Habit, HabitCategory, HabitCompletionMap } from '../types/journal';
import { computeHabitStreak } from '../utils/analyticsUtils';
import {
  formatMonthLabel,
  getMonthDateKeys,
  getTodayKey,
  getWeekdayShort,
  isWeekend,
  shiftMonth,
} from '../utils/dateUtils';

interface HabitLedgerViewProps {
  selectedMonth: string;
  onChangeMonth: (monthKey: string) => void;
  habits: Habit[];
  habitLogs: HabitCompletionMap;
  onToggleHabit: (dateKey: string, habitId: string) => void;
  onAddHabit: (name: string, category: HabitCategory, targetDaysPerWeek: number) => void;
  onArchiveHabit: (habitId: string) => void;
}

export const HabitLedgerView: React.FC<HabitLedgerViewProps> = ({
  selectedMonth,
  onChangeMonth,
  habits,
  habitLogs,
  onToggleHabit,
  onAddHabit,
  onArchiveHabit,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<HabitCategory>('Body');
  const [target, setTarget] = useState(5);

  const activeHabits = habits.filter((h) => !h.archived);
  const dateKeys = getMonthDateKeys(selectedMonth);
  const todayKey = getTodayKey();

  const totalCheckins = dateKeys.reduce((acc, dk) => {
    const done = (habitLogs[dk] || []).filter((id) => activeHabits.some((h) => h.id === id));
    return acc + done.length;
  }, 0);

  const elapsedCount = dateKeys.filter((d) => d <= todayKey).length || dateKeys.length;
  const maxPossible = activeHabits.length * elapsedCount;
  const overallRate = maxPossible > 0 ? Math.round((totalCheckins / maxPossible) * 100) : 0;

  const bestCurrentStreak = activeHabits.reduce((max, h) => {
    const s = computeHabitStreak(h.id, habitLogs, todayKey);
    return s > max ? s : max;
  }, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddHabit(name.trim(), category, target);
    setName('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">Monthly Habit Matrix</p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mt-1">
            {formatMonthLabel(selectedMonth)}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(selectedMonth, -1))}
            aria-label="Previous month"
            className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-mono text-slate-700 tabular-nums">
            {selectedMonth}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(selectedMonth, 1))}
            aria-label="Next month"
            className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Active Habits</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
            {activeHabits.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Monthly Adherence</div>
          <div className="font-mono text-2xl font-semibold text-[#0F766E] tabular-nums mt-1">
            {overallRate}%
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Total Check-ins</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
            {totalCheckins}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Longest Active Streak</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
            {bestCurrentStreak}d
          </div>
        </div>
      </div>

      {/* Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70">
                <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 min-w-[210px] border-r border-slate-200">
                  Habit
                </th>
                {dateKeys.map((dk) => {
                  const dayNum = dk.slice(8);
                  const weekend = isWeekend(dk);
                  const isToday = dk === todayKey;
                  return (
                    <th
                      key={dk}
                      className={`px-1 py-2.5 text-center min-w-[34px] border-r border-slate-100 ${
                        isToday ? 'bg-[#0F766E]/10' : weekend ? 'bg-slate-100/60' : ''
                      }`}
                    >
                      <div className="text-[10px] font-medium text-slate-400">
                        {getWeekdayShort(dk).slice(0, 1)}
                      </div>
                      <div
                        className={`font-mono text-xs tabular-nums ${
                          isToday ? 'font-bold text-[#0F766E]' : 'text-slate-600'
                        }`}
                      >
                        {dayNum}
                      </div>
                    </th>
                  );
                })}
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-700 min-w-[90px]">
                  Done
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeHabits.map((habit) => {
                const completedCount = dateKeys.filter((dk) =>
                  (habitLogs[dk] || []).includes(habit.id)
                ).length;
                const rate = Math.min(100, Math.round((completedCount / elapsedCount) * 100));

                return (
                  <tr key={habit.id} className="hover:bg-slate-50/60">
                    <td className="sticky left-0 z-10 bg-white px-4 py-2.5 border-r border-slate-200">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {habit.name}
                          </div>
                          <div className="text-xs text-slate-400">
                            {habit.category} · {habit.targetDaysPerWeek}d/wk
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onArchiveHabit(habit.id)}
                          title="Archive habit"
                          className="p-1.5 text-slate-300 hover:text-red-600 rounded transition-colors shrink-0"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    {dateKeys.map((dk) => {
                      const done = (habitLogs[dk] || []).includes(habit.id);
                      const weekend = isWeekend(dk);
                      return (
                        <td
                          key={dk}
                          className={`p-1 text-center border-r border-slate-100 ${
                            weekend ? 'bg-slate-50/60' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleHabit(dk, habit.id)}
                            aria-label={`Toggle ${habit.name} on ${dk}`}
                            className={`w-6 h-6 mx-auto rounded flex items-center justify-center transition-colors ${
                              done
                                ? 'bg-[#0F766E] text-white'
                                : 'border border-slate-200 bg-white hover:border-[#0F766E]/60'
                            }`}
                          >
                            {done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                          </button>
                        </td>
                      );
                    })}
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {completedCount}d · {rate}%
                    </td>
                  </tr>
                );
              })}
              {activeHabits.length === 0 && (
                <tr>
                  <td colSpan={dateKeys.length + 2} className="px-6 py-10 text-center text-sm text-slate-500">
                    No active habits configured. Add a habit below to start tracking.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Habit Bar */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-end gap-4"
      >
        <div className="flex-1 min-w-[220px] space-y-1.5">
          <label htmlFor="new-habit-name" className="block text-xs font-medium text-slate-700">
            New Habit
          </label>
          <input
            id="new-habit-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., 10-min breathwork before bed"
            maxLength={60}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="new-habit-category" className="block text-xs font-medium text-slate-700">
            Category
          </label>
          <select
            id="new-habit-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as HabitCategory)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800"
          >
            <option value="Mind">Mind</option>
            <option value="Body">Body</option>
            <option value="Focus">Focus</option>
            <option value="Rest">Rest</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="new-habit-target" className="block text-xs font-medium text-slate-700">
            Weekly Target
          </label>
          <select
            id="new-habit-target"
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 font-mono tabular-nums"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <option key={d} value={d}>
                {d} days / wk
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={!name.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F766E] text-white text-sm font-medium rounded-lg hover:bg-[#0D655E] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Habit</span>
        </button>
      </form>
    </div>
  );
};
