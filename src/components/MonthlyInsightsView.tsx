import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type {
  Habit,
  HabitCompletionMap,
  JournalEntry,
  StoredMonthlyAnalysis,
} from '../types/journal';
import { computeMonthMetrics } from '../utils/analyticsUtils';
import {
  formatMonthLabel,
  formatShortDate,
  getMonthDateKeys,
  shiftMonth,
} from '../utils/dateUtils';
import { MonthlyTrajectoryChart } from './MonthlyCharts';

interface MonthlyInsightsViewProps {
  selectedMonth: string;
  onChangeMonth: (monthKey: string) => void;
  entriesMap: Record<string, JournalEntry>;
  habits: Habit[];
  habitLogs: HabitCompletionMap;
  savedAnalysis: StoredMonthlyAnalysis | undefined;
  onSaveAnalysis: (analysis: StoredMonthlyAnalysis) => void;
  onOpenDate: (dateKey: string) => void;
  onLoadSampleMonth: () => void;
}

export const MonthlyInsightsView: React.FC<MonthlyInsightsViewProps> = ({
  selectedMonth,
  onChangeMonth,
  entriesMap,
  habits,
  habitLogs,
  savedAnalysis,
  onSaveAnalysis,
  onOpenDate,
  onLoadSampleMonth,
}) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const metrics = computeMonthMetrics(selectedMonth, entriesMap, habits, habitLogs);
  const dateKeys = getMonthDateKeys(selectedMonth);
  const monthEntries = dateKeys
    .map((dk) => entriesMap[dk])
    .filter((e): e is JournalEntry => Boolean(e));

  const activeHabits = habits.filter((h) => !h.archived);

  const handleRunAnalysis = async () => {
    if (monthEntries.length === 0) return;
    setIsAnalyzing(true);
    setErrorMsg(null);

    try {
      const payloadEntries = monthEntries.map((e) => {
        const doneIds = habitLogs[e.date] || [];
        const completedHabits = activeHabits
          .filter((h) => doneIds.includes(h.id))
          .map((h) => h.name);
        const missedHabits = activeHabits
          .filter((h) => !doneIds.includes(h.id))
          .map((h) => h.name);

        return {
          date: e.date,
          moodScore: e.moodScore,
          energyScore: e.energyScore,
          stressScore: e.stressScore,
          emotions: e.emotions,
          triggersNoted: e.triggersNoted,
          title: e.title,
          content: e.content,
          completedHabits,
          missedHabits,
        };
      });

      const payloadHabits = metrics.habitCorrelations.map((hc) => ({
        name: hc.habitName,
        category: hc.category,
        completionRate: hc.completionRate,
      }));

      const res = await fetch('/api/analyze-month', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          monthKey: selectedMonth,
          monthLabel: formatMonthLabel(selectedMonth),
          entries: payloadEntries,
          habits: payloadHabits,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze this month.');
      }

      onSaveAnalysis({
        monthKey: data.monthKey,
        generatedAt: data.generatedAt,
        entryCountAnalyzed: data.entryCountAnalyzed,
        analysis: data.analysis,
      });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete analysis.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const report = savedAnalysis?.analysis;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Monthly Triggers & Emotional Patterns
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mt-1">
            {formatMonthLabel(selectedMonth)}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                onChangeMonth(shiftMonth(selectedMonth, -1));
              }}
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
              onClick={() => {
                setErrorMsg(null);
                onChangeMonth(shiftMonth(selectedMonth, 1));
              }}
              aria-label="Next month"
              className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleRunAnalysis}
            disabled={isAnalyzing || monthEntries.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F766E] text-white text-sm font-medium rounded-lg hover:bg-[#0D655E] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Analyzing Month...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{report ? 'Refresh Analysis' : 'Analyze Month'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 text-sm text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Could not complete monthly analysis</p>
            <p className="text-red-700 mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Empty State */}
      {monthEntries.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto space-y-4">
          <h2 className="font-serif text-xl font-semibold text-slate-900">
            No journal entries in {formatMonthLabel(selectedMonth)} yet
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Write daily entries with your mood, stress, and habit check-ins to unlock monthly
            trigger detection and emotional pattern insights—or load a realistic 30-day sample
            month to explore the dashboard right away.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenDate(`${selectedMonth}-01`)}
              className="px-4 py-2.5 bg-white border border-slate-200 text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
            >
              Write First Entry
            </button>
            <button
              type="button"
              onClick={onLoadSampleMonth}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F766E] text-white text-sm font-medium rounded-lg hover:bg-[#0D655E] transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Load Sample Month</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Entries Logged</div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                {metrics.entriesCount}
                <span className="text-sm font-normal text-slate-400">/{metrics.daysInMonth}d</span>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Average Mood</div>
              <div className="font-mono text-2xl font-semibold text-[#0F766E] tabular-nums mt-1">
                {metrics.avgMood !== null ? metrics.avgMood.toFixed(1) : '—'}
                <span className="text-sm font-normal text-slate-400">/5</span>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Average Stress Load</div>
              <div className="font-mono text-2xl font-semibold text-amber-700 tabular-nums mt-1">
                {metrics.avgStress !== null ? metrics.avgStress.toFixed(1) : '—'}
                <span className="text-sm font-normal text-slate-400">/5</span>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Habit Adherence</div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                {metrics.overallHabitRate}%
              </div>
            </div>
          </div>

          {/* Trajectory Chart + Emotion Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
              <MonthlyTrajectoryChart
                monthKey={selectedMonth}
                entriesMap={entriesMap}
                onSelectDate={onOpenDate}
              />
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Recurring Emotions</h3>
                <p className="text-xs text-slate-500 mt-0.5">Most frequent feelings logged</p>
              </div>
              {metrics.topEmotions.length > 0 ? (
                <div className="space-y-2.5">
                  {metrics.topEmotions.slice(0, 6).map((item) => {
                    const maxCount = metrics.topEmotions[0].count || 1;
                    const widthPct = Math.round((item.count / maxCount) * 100);
                    return (
                      <div key={item.emotion} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-800">{item.emotion}</span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {item.count}d
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0F766E]/80 rounded-full"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400">No emotion tags logged this month.</p>
              )}

              <div className="border-t border-slate-100 pt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">Weekday Avg Mood</div>
                  <div className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5">
                    {metrics.weekdayAvgMood !== null ? metrics.weekdayAvgMood.toFixed(1) : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Weekend Avg Mood</div>
                  <div className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5">
                    {metrics.weekendAvgMood !== null ? metrics.weekendAvgMood.toFixed(1) : '—'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Loading Skeleton for AI Report */}
          {isAnalyzing && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse">
              <div className="h-5 bg-slate-200 rounded w-1/3" />
              <div className="h-4 bg-slate-100 rounded w-5/6" />
              <div className="h-4 bg-slate-100 rounded w-2/3" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3">
                <div className="h-32 bg-slate-100 rounded-lg" />
                <div className="h-32 bg-slate-100 rounded-lg" />
                <div className="h-32 bg-slate-100 rounded-lg" />
              </div>
            </div>
          )}

          {/* Prompt to generate AI analysis if not yet run */}
          {!isAnalyzing && !report && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-2xl space-y-1">
                <h2 className="font-serif text-lg font-semibold text-slate-900">
                  Ready to synthesize {metrics.entriesCount} entries from{' '}
                  {formatMonthLabel(selectedMonth)}
                </h2>
                <p className="text-sm text-slate-600">
                  Generate a deep monthly report identifying your hidden triggers, recurring
                  emotional loops, and protective habit patterns.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRunAnalysis}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F766E] text-white text-sm font-medium rounded-lg hover:bg-[#0D655E] transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                <span>Analyze {formatMonthLabel(selectedMonth)}</span>
              </button>
            </div>
          )}

          {/* AI Monthly Report Section */}
          {!isAnalyzing && report && (
            <div className="space-y-6">
              {/* Executive Summary */}
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500">
                      Monthly Reflection · {report.dominantEmotion} · Trajectory:{' '}
                      <span className="font-medium text-slate-800">
                        {report.emotionalTrajectory}
                      </span>
                    </div>
                    <h2 className="font-serif text-xl sm:text-2xl font-semibold text-slate-900">
                      Emotional Synthesis
                    </h2>
                  </div>
                  {savedAnalysis && (
                    <div className="text-xs text-slate-400 font-mono tabular-nums">
                      Analyzed {savedAnalysis.entryCountAnalyzed} entries ·{' '}
                      {new Date(savedAnalysis.generatedAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </div>
                  )}
                </div>

                <p className="text-[15px] leading-relaxed text-slate-800 max-w-4xl">
                  {report.executiveSummary}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div className="p-4 bg-slate-50/80 border border-slate-200/80 rounded-lg space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0F766E]">Peak Emotional Day</span>
                      <button
                        type="button"
                        onClick={() => onOpenDate(report.peakDay.date)}
                        className="font-mono text-slate-600 hover:text-[#0F766E] inline-flex items-center gap-1 tabular-nums"
                      >
                        <span>{formatShortDate(report.peakDay.date)}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">{report.peakDay.reason}</p>
                  </div>

                  <div className="p-4 bg-slate-50/80 border border-slate-200/80 rounded-lg space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-amber-700">Heaviest Stress Day</span>
                      <button
                        type="button"
                        onClick={() => onOpenDate(report.hardestDay.date)}
                        className="font-mono text-slate-600 hover:text-amber-700 inline-flex items-center gap-1 tabular-nums"
                      >
                        <span>{formatShortDate(report.hardestDay.date)}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {report.hardestDay.reason}
                    </p>
                  </div>
                </div>
              </section>

              {/* Triggers Breakdown */}
              <section className="space-y-3">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-slate-900">
                    Identified Triggers
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Recurring situations, thoughts, or routine disruptions linked to stress spikes
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {report.triggers.map((trigger, idx) => (
                    <article
                      key={`${trigger.name}-${idx}`}
                      className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                          <span>{trigger.category}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-medium ${
                              trigger.severity === 'High'
                                ? 'text-red-700'
                                : trigger.severity === 'Moderate'
                                  ? 'text-amber-700'
                                  : 'text-slate-700'
                            }`}
                          >
                            {trigger.severity} severity
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {trigger.frequencyCount}x noted
                          </span>
                        </div>

                        <h3 className="text-base font-semibold text-slate-900">{trigger.name}</h3>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {trigger.description}
                        </p>

                        <div className="text-xs text-slate-600 pt-1">
                          <span className="font-medium text-slate-800">Typical response: </span>
                          {trigger.emotionalResponse}
                        </div>

                        {trigger.quoteSnippet && (
                          <blockquote className="text-xs italic text-slate-500 border-t border-slate-100 pt-2.5">
                            “{trigger.quoteSnippet}”
                          </blockquote>
                        )}
                      </div>

                      {trigger.evidenceDates.length > 0 && (
                        <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-slate-400">Dates:</span>
                          {trigger.evidenceDates.map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => onOpenDate(d)}
                              className="font-mono text-[#0F766E] hover:underline underline-offset-4 tabular-nums"
                            >
                              {formatShortDate(d)}
                            </button>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </section>

              {/* Emotional Patterns & Cycles */}
              <section className="space-y-3">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-slate-900">
                    Emotional Patterns & Loops
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    How your mood and stress shift across routines, days of the week, and recovery
                    cycles
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {report.emotionalPatterns.map((pat, idx) => (
                    <div key={`${pat.patternTitle}-${idx}`} className="p-5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-slate-900">
                          {pat.patternTitle}
                        </h3>
                        <span className="text-xs text-slate-500">{pat.cycleType}</span>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">{pat.summary}</p>
                      <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200/70 rounded-lg p-3">
                        <span className="font-semibold text-[#0F766E]">Suggested shift: </span>
                        {pat.actionableShift}
                      </div>
                      {pat.affectedDates.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-xs pt-0.5">
                          <span className="text-slate-400">Observed on:</span>
                          {pat.affectedDates.map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => onOpenDate(d)}
                              className="font-mono text-slate-600 hover:text-[#0F766E] underline decoration-slate-200 underline-offset-4 tabular-nums"
                            >
                              {formatShortDate(d)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* Next Month Experiments */}
              <section className="space-y-3">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-slate-900">
                    Experiments for Next Month
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Small, concrete adjustments grounded in this month’s data
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {report.nextMonthExperiments.map((exp, idx) => (
                    <div
                      key={`${exp.title}-${idx}`}
                      className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                    >
                      <div className="font-mono text-xs text-slate-400 tabular-nums">
                        0{idx + 1}. Experiment
                      </div>
                      <h3 className="text-base font-semibold text-slate-900">{exp.title}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed">{exp.rationale}</p>
                      <div className="border-t border-slate-100 pt-3 text-xs text-slate-800">
                        <span className="font-semibold text-[#0F766E]">First step: </span>
                        {exp.microStep}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* Habit-Mood Correlation Ledger (Always available from local stats + AI insights if present) */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100">
              <h2 className="font-serif text-lg font-semibold text-slate-900">
                Habit & Mood Correlation
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Comparing your average mood and stress on days each habit was completed vs. skipped
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="px-6 py-3">Habit</th>
                    <th className="px-4 py-3 text-right">Completion</th>
                    <th className="px-4 py-3 text-right">Mood With</th>
                    <th className="px-4 py-3 text-right">Mood Without</th>
                    <th className="px-4 py-3 text-right">Mood Delta</th>
                    <th className="px-6 py-3 text-right">Stress Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {metrics.habitCorrelations.map((hc) => {
                    const aiNote = report?.habitImpactInsights.find(
                      (i) => i.habitName.toLowerCase() === hc.habitName.toLowerCase()
                    );
                    return (
                      <tr key={hc.habitId} className="hover:bg-slate-50/60">
                        <td className="px-6 py-3.5">
                          <div className="font-medium text-slate-900">{hc.habitName}</div>
                          <div className="text-xs text-slate-500">
                            {hc.category}
                            {aiNote ? ` · ${aiNote.impactDirection}` : ''}
                          </div>
                          {aiNote && (
                            <p className="text-xs text-slate-600 mt-1 max-w-md">
                              {aiNote.correlationNarrative}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {hc.completionRate}% ({hc.daysCompleted}d)
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {hc.avgMoodWithHabit !== null ? hc.avgMoodWithHabit.toFixed(1) : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-500 tabular-nums">
                          {hc.avgMoodWithoutHabit !== null
                            ? hc.avgMoodWithoutHabit.toFixed(1)
                            : '—'}
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums ${
                            hc.moodDelta === null
                              ? 'text-slate-400'
                              : hc.moodDelta > 0
                                ? 'text-[#0F766E]'
                                : hc.moodDelta < 0
                                  ? 'text-red-600'
                                  : 'text-slate-600'
                          }`}
                        >
                          {hc.moodDelta === null
                            ? '—'
                            : `${hc.moodDelta > 0 ? '+' : ''}${hc.moodDelta.toFixed(2)}`}
                        </td>
                        <td
                          className={`px-6 py-3.5 text-right font-mono text-xs font-semibold tabular-nums ${
                            hc.stressDelta === null
                              ? 'text-slate-400'
                              : hc.stressDelta < 0
                                ? 'text-[#0F766E]'
                                : hc.stressDelta > 0
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                          }`}
                        >
                          {hc.stressDelta === null
                            ? '—'
                            : `${hc.stressDelta > 0 ? '+' : ''}${hc.stressDelta.toFixed(2)}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
