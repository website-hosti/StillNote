import type {
  ComputedHabitCorrelation,
  ComputedMonthMetrics,
  Habit,
  HabitCompletionMap,
  JournalEntry,
} from '../types/journal';
import { getDaysInMonth, getMonthDateKeys, isWeekend, shiftDate } from './dateUtils';

export function computeHabitStreak(
  habitId: string,
  habitLogs: HabitCompletionMap,
  referenceDateKey: string
): number {
  let streak = 0;
  let cursor = referenceDateKey;

  // If not completed today, allow streak calculation up to yesterday
  const todayDone = (habitLogs[cursor] || []).includes(habitId);
  if (!todayDone) {
    cursor = shiftDate(cursor, -1);
  }

  for (let i = 0; i < 365; i++) {
    const completed = (habitLogs[cursor] || []).includes(habitId);
    if (!completed) break;
    streak += 1;
    cursor = shiftDate(cursor, -1);
  }
  return streak;
}

export function computeMonthMetrics(
  monthKey: string,
  entriesMap: Record<string, JournalEntry>,
  habits: Habit[],
  habitLogs: HabitCompletionMap
): ComputedMonthMetrics {
  const activeHabits = habits.filter((h) => !h.archived);
  const dateKeys = getMonthDateKeys(monthKey);
  const daysInMonth = getDaysInMonth(monthKey);

  const monthEntries = dateKeys
    .map((k) => entriesMap[k])
    .filter((e): e is JournalEntry => Boolean(e));

  const avg = (nums: number[]): number | null => {
    if (nums.length === 0) return null;
    return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
  };

  const avgMood = avg(monthEntries.map((e) => e.moodScore));
  const avgEnergy = avg(monthEntries.map((e) => e.energyScore));
  const avgStress = avg(monthEntries.map((e) => e.stressScore));

  const weekdayMoods = monthEntries.filter((e) => !isWeekend(e.date)).map((e) => e.moodScore);
  const weekendMoods = monthEntries.filter((e) => isWeekend(e.date)).map((e) => e.moodScore);

  const emotionCounts: Record<string, number> = {};
  const triggerCounts: Record<string, number> = {};

  for (const entry of monthEntries) {
    for (const em of entry.emotions) {
      const clean = em.trim();
      if (clean) emotionCounts[clean] = (emotionCounts[clean] || 0) + 1;
    }
    for (const tr of entry.triggersNoted) {
      const clean = tr.trim();
      if (clean) triggerCounts[clean] = (triggerCounts[clean] || 0) + 1;
    }
  }

  const topEmotions = Object.entries(emotionCounts)
    .map(([emotion, count]) => ({ emotion, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const notedTriggers = Object.entries(triggerCounts)
    .map(([trigger, count]) => ({ trigger, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  let totalPossibleHabitChecks = 0;
  let totalCompletedHabitChecks = 0;

  // Consider days up to today if current month, otherwise full month
  const todayKey = new Date().toISOString().slice(0, 10);
  const elapsedDays = dateKeys.filter((d) => d <= todayKey);
  const denominatorDays = elapsedDays.length > 0 ? elapsedDays.length : daysInMonth;

  const habitCorrelations: ComputedHabitCorrelation[] = activeHabits.map((habit) => {
    const daysCompleted = dateKeys.filter((d) => (habitLogs[d] || []).includes(habit.id)).length;
    const completionRate = Math.round((daysCompleted / denominatorDays) * 100);

    totalPossibleHabitChecks += denominatorDays;
    totalCompletedHabitChecks += Math.min(daysCompleted, denominatorDays);

    const entriesWith = monthEntries.filter((e) => (habitLogs[e.date] || []).includes(habit.id));
    const entriesWithout = monthEntries.filter((e) => !(habitLogs[e.date] || []).includes(habit.id));

    const avgMoodWith = avg(entriesWith.map((e) => e.moodScore));
    const avgMoodWithout = avg(entriesWithout.map((e) => e.moodScore));
    const moodDelta =
      avgMoodWith !== null && avgMoodWithout !== null
        ? Number((avgMoodWith - avgMoodWithout).toFixed(2))
        : null;

    const avgStressWith = avg(entriesWith.map((e) => e.stressScore));
    const avgStressWithout = avg(entriesWithout.map((e) => e.stressScore));
    const stressDelta =
      avgStressWith !== null && avgStressWithout !== null
        ? Number((avgStressWith - avgStressWithout).toFixed(2))
        : null;

    return {
      habitId: habit.id,
      habitName: habit.name,
      category: habit.category,
      daysCompleted,
      completionRate: Math.min(100, completionRate),
      avgMoodWithHabit: avgMoodWith,
      avgMoodWithoutHabit: avgMoodWithout,
      moodDelta,
      avgStressWithHabit: avgStressWith,
      avgStressWithoutHabit: avgStressWithout,
      stressDelta,
    };
  });

  const overallHabitRate =
    totalPossibleHabitChecks > 0
      ? Math.round((totalCompletedHabitChecks / totalPossibleHabitChecks) * 100)
      : 0;

  return {
    monthKey,
    daysInMonth,
    entriesCount: monthEntries.length,
    avgMood,
    avgEnergy,
    avgStress,
    overallHabitRate,
    topEmotions,
    notedTriggers,
    habitCorrelations,
    weekdayAvgMood: avg(weekdayMoods),
    weekendAvgMood: avg(weekendMoods),
  };
}
