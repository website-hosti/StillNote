export type AppView = 'today' | 'habits' | 'insights' | 'archive';

export type HabitCategory = 'Mind' | 'Body' | 'Focus' | 'Rest';

export interface Habit {
  id: string;
  name: string;
  category: HabitCategory;
  targetDaysPerWeek: number;
  createdAt: string;
  archived?: boolean;
}

export interface JournalAttachment {
  id: string;
  type: 'photo' | 'drawing';
  dataUrl: string;
  caption?: string;
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  content: string;
  moodScore: number; // 1 to 5
  energyScore: number; // 1 to 5
  stressScore: number; // 1 to 5
  emotions: string[];
  triggersNoted: string[];
  attachments?: JournalAttachment[];
  updatedAt: string;
}

export interface TriggerInsight {
  name: string;
  category: 'Work' | 'Relationships' | 'Health & Sleep' | 'Routine' | 'Environment' | 'Internal';
  severity: 'High' | 'Moderate' | 'Low';
  frequencyCount: number;
  description: string;
  emotionalResponse: string;
  evidenceDates: string[];
  quoteSnippet: string;
}

export interface EmotionalPattern {
  patternTitle: string;
  cycleType: 'Weekday vs Weekend' | 'Habit Loop' | 'Escalation' | 'Recovery' | 'Cognitive';
  summary: string;
  affectedDates: string[];
  actionableShift: string;
}

export interface HabitImpactInsight {
  habitName: string;
  impactDirection: 'Protective' | 'Neutral' | 'Draining when missed';
  correlationNarrative: string;
  recommendedCadence: string;
}

export interface MonthlyExperiment {
  title: string;
  rationale: string;
  microStep: string;
}

export interface MonthlyAnalysisPayload {
  executiveSummary: string;
  dominantEmotion: string;
  emotionalTrajectory: 'Improving' | 'Declining' | 'Volatile' | 'Steady';
  triggers: TriggerInsight[];
  emotionalPatterns: EmotionalPattern[];
  habitImpactInsights: HabitImpactInsight[];
  peakDay: {
    date: string;
    reason: string;
  };
  hardestDay: {
    date: string;
    reason: string;
  };
  nextMonthExperiments: MonthlyExperiment[];
}

export interface StoredMonthlyAnalysis {
  monthKey: string; // YYYY-MM
  generatedAt: string;
  entryCountAnalyzed: number;
  analysis: MonthlyAnalysisPayload;
}

export interface HabitCompletionMap {
  [dateKey: string]: string[]; // array of habit IDs completed on YYYY-MM-DD
}

export interface StillnoteStoreState {
  habits: Habit[];
  habitLogs: HabitCompletionMap;
  entries: Record<string, JournalEntry>; // keyed by YYYY-MM-DD
  analyses: Record<string, StoredMonthlyAnalysis>; // keyed by YYYY-MM
}

export interface ComputedHabitCorrelation {
  habitId: string;
  habitName: string;
  category: HabitCategory;
  daysCompleted: number;
  completionRate: number;
  avgMoodWithHabit: number | null;
  avgMoodWithoutHabit: number | null;
  moodDelta: number | null;
  avgStressWithHabit: number | null;
  avgStressWithoutHabit: number | null;
  stressDelta: number | null;
}

export interface ComputedMonthMetrics {
  monthKey: string;
  daysInMonth: number;
  entriesCount: number;
  avgMood: number | null;
  avgEnergy: number | null;
  avgStress: number | null;
  overallHabitRate: number;
  topEmotions: Array<{ emotion: string; count: number }>;
  notedTriggers: Array<{ trigger: string; count: number }>;
  habitCorrelations: ComputedHabitCorrelation[];
  weekdayAvgMood: number | null;
  weekendAvgMood: number | null;
}
