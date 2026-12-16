import { useCallback, useEffect, useState } from 'react';
import { buildSampleMonthDataset, DEFAULT_HABITS } from '../data/sampleData';
import type {
  Habit,
  HabitCategory,
  JournalEntry,
  StillnoteStoreState,
  StoredMonthlyAnalysis,
} from '../types/journal';

const STORAGE_KEY = 'stillnote_journal_store_v1';

function loadInitialState(): StillnoteStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StillnoteStoreState>;
      return {
        habits: Array.isArray(parsed.habits) && parsed.habits.length > 0 ? parsed.habits : DEFAULT_HABITS,
        habitLogs: parsed.habitLogs && typeof parsed.habitLogs === 'object' ? parsed.habitLogs : {},
        entries: parsed.entries && typeof parsed.entries === 'object' ? parsed.entries : {},
        analyses: parsed.analyses && typeof parsed.analyses === 'object' ? parsed.analyses : {},
      };
    }
  } catch (err) {
    console.error('Failed to read local store:', err);
  }
  return {
    habits: DEFAULT_HABITS,
    habitLogs: {},
    entries: {},
    analyses: {},
  };
}

export function useJournalStore() {
  const [state, setState] = useState<StillnoteStoreState>(() => loadInitialState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Failed to persist local store:', err);
    }
  }, [state]);

  const saveEntry = useCallback(
    (entry: Omit<JournalEntry, 'id' | 'updatedAt'>) => {
      setState((prev) => ({
        ...prev,
        entries: {
          ...prev.entries,
          [entry.date]: {
            ...entry,
            id: prev.entries[entry.date]?.id || `entry_${entry.date}`,
            updatedAt: new Date().toISOString(),
          },
        },
      }));
    },
    []
  );

  const deleteEntry = useCallback((dateKey: string) => {
    setState((prev) => {
      const nextEntries = { ...prev.entries };
      delete nextEntries[dateKey];
      return { ...prev, entries: nextEntries };
    });
  }, []);

  const toggleHabitForDate = useCallback((dateKey: string, habitId: string) => {
    setState((prev) => {
      const current = prev.habitLogs[dateKey] || [];
      const exists = current.includes(habitId);
      const updated = exists ? current.filter((id) => id !== habitId) : [...current, habitId];
      return {
        ...prev,
        habitLogs: {
          ...prev.habitLogs,
          [dateKey]: updated,
        },
      };
    });
  }, []);

  const addHabit = useCallback((name: string, category: HabitCategory, targetDaysPerWeek: number) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const newHabit: Habit = {
      id: `hab_${Date.now().toString(36)}`,
      name: cleanName,
      category,
      targetDaysPerWeek: Math.max(1, Math.min(7, targetDaysPerWeek)),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      habits: [...prev.habits, newHabit],
    }));
  }, []);

  const archiveHabit = useCallback((habitId: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === habitId ? { ...h, archived: true } : h)),
    }));
  }, []);

  const saveMonthlyAnalysis = useCallback((analysis: StoredMonthlyAnalysis) => {
    setState((prev) => ({
      ...prev,
      analyses: {
        ...prev.analyses,
        [analysis.monthKey]: analysis,
      },
    }));
  }, []);

  const loadSampleMonth = useCallback((): string => {
    const sample = buildSampleMonthDataset();
    setState((prev) => {
      const existingIds = new Set(prev.habits.map((h) => h.id));
      const mergedHabits = [...prev.habits];
      for (const dh of DEFAULT_HABITS) {
        if (!existingIds.has(dh.id)) {
          mergedHabits.push(dh);
        } else {
          // Ensure sample habits are unarchived if previously archived
          const idx = mergedHabits.findIndex((h) => h.id === dh.id);
          if (idx >= 0 && mergedHabits[idx].archived) {
            mergedHabits[idx] = { ...mergedHabits[idx], archived: false };
          }
        }
      }
      return {
        ...prev,
        habits: mergedHabits,
        entries: {
          ...sample.entries,
          ...prev.entries,
        },
        habitLogs: {
          ...sample.habitLogs,
          ...prev.habitLogs,
        },
      };
    });
    return sample.targetMonthKey;
  }, []);

  const importStoreData = useCallback((imported: StillnoteStoreState) => {
    setState({
      habits: Array.isArray(imported.habits) && imported.habits.length > 0 ? imported.habits : DEFAULT_HABITS,
      habitLogs: imported.habitLogs || {},
      entries: imported.entries || {},
      analyses: imported.analyses || {},
    });
  }, []);

  const resetAllData = useCallback(() => {
    setState({
      habits: DEFAULT_HABITS,
      habitLogs: {},
      entries: {},
      analyses: {},
    });
  }, []);

  return {
    state,
    saveEntry,
    deleteEntry,
    toggleHabitForDate,
    addHabit,
    archiveHabit,
    saveMonthlyAnalysis,
    loadSampleMonth,
    importStoreData,
    resetAllData,
  };
}
