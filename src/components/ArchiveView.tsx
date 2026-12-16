import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Search, Sparkles, Trash2 } from 'lucide-react';
import type { Habit, HabitCompletionMap, JournalEntry } from '../types/journal';
import { formatMonthLabel, formatReadableDate, getMonthKey } from '../utils/dateUtils';

interface ArchiveViewProps {
  entriesMap: Record<string, JournalEntry>;
  habits: Habit[];
  habitLogs: HabitCompletionMap;
  onOpenDate: (dateKey: string) => void;
  onLoadSampleMonth: () => void;
  onResetAllData: () => void;
}

type ArchiveFilter = 'all' | 'high_stress' | 'peak_mood' | 'has_triggers';

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  entriesMap,
  habits,
  habitLogs,
  onOpenDate,
  onLoadSampleMonth,
  onResetAllData,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<ArchiveFilter>('all');
  const [confirmReset, setConfirmReset] = useState(false);

  const allEntries = useMemo(() => {
    return Object.values(entriesMap).sort((a, b) => b.date.localeCompare(a.date));
  }, [entriesMap]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const e of allEntries) {
      set.add(getMonthKey(e.date));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [allEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (monthFilter !== 'all' && getMonthKey(entry.date) !== monthFilter) return false;
      if (modeFilter === 'high_stress' && entry.stressScore < 4) return false;
      if (modeFilter === 'peak_mood' && entry.moodScore < 4) return false;
      if (modeFilter === 'has_triggers' && entry.triggersNoted.length === 0) return false;

      if (!q) return true;
      const haystack = [
        entry.title,
        entry.content,
        ...entry.emotions,
        ...entry.triggersNoted,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allEntries, monthFilter, modeFilter, searchQuery]);

  const activeHabitIds = useMemo(
    () => new Set(habits.filter((h) => !h.archived).map((h) => h.id)),
    [habits]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">Journal Archive</p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mt-1">
            Past Entries & Search
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {allEntries.length > 0 && !confirmReset && (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-red-600 hover:border-red-200 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All Data</span>
            </button>
          )}
          {confirmReset && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5 text-xs">
              <span className="text-red-800 font-medium">Erase all local entries?</span>
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setConfirmReset(false);
                }}
                className="font-semibold text-red-700 hover:underline"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-slate-600 hover:underline"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search entries, emotions, or triggers..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter by month"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700"
          >
            <option value="all">All Months ({allEntries.length})</option>
            {availableMonths.map((mk) => (
              <option key={mk} value={mk}>
                {formatMonthLabel(mk)}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'high_stress', label: 'High Stress' },
                { id: 'peak_mood', label: 'Peak Mood' },
                { id: 'has_triggers', label: 'With Triggers' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setModeFilter(tab.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  modeFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Entries List */}
      {allEntries.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto space-y-4">
          <h2 className="font-serif text-xl font-semibold text-slate-900">Your archive is empty</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Every daily journal entry you save appears here for reflection and search. You can
            start writing today or load a 30-day sample month to see how entries and habits look.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenDate(new Date().toISOString().slice(0, 10))}
              className="px-4 py-2.5 bg-white border border-slate-200 text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
            >
              Write Today's Entry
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
      ) : filteredEntries.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No journal entries match your current filters.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {filteredEntries.map((entry) => {
            const habitsDone = (habitLogs[entry.date] || []).filter((id) =>
              activeHabitIds.has(id)
            ).length;
            return (
              <article
                key={entry.date}
                className="p-5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-2 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-medium text-slate-700 tabular-nums">
                      {formatReadableDate(entry.date)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#0F766E] tabular-nums">
                      Mood {entry.moodScore}/5
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-amber-700 tabular-nums">
                      Stress {entry.stressScore}/5
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{habitsDone} habits</span>
                    {entry.attachments && entry.attachments.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {entry.attachments.length}{' '}
                          {entry.attachments.length === 1 ? 'attachment' : 'attachments'}
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="font-serif text-lg font-semibold text-slate-900">
                    {entry.title}
                  </h3>

                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {entry.content}
                  </p>

                  {entry.attachments && entry.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {entry.attachments.slice(0, 4).map((att) => (
                        <img
                          key={att.id}
                          src={att.dataUrl}
                          alt={att.caption || (att.type === 'drawing' ? 'Sketch' : 'Photo')}
                          referrerPolicy="no-referrer"
                          className="w-16 h-12 object-cover rounded border border-slate-200 bg-slate-50"
                        />
                      ))}
                    </div>
                  )}

                  {(entry.emotions.length > 0 || entry.triggersNoted.length > 0) && (
                    <div className="text-xs text-slate-500 pt-0.5 flex flex-wrap items-center gap-2">
                      {entry.emotions.length > 0 && (
                        <span>Emotions: {entry.emotions.join(', ')}</span>
                      )}
                      {entry.emotions.length > 0 && entry.triggersNoted.length > 0 && (
                        <span aria-hidden="true">·</span>
                      )}
                      {entry.triggersNoted.length > 0 && (
                        <span className="text-amber-800">
                          Triggers: {entry.triggersNoted.join(', ')}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenDate(entry.date)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:underline underline-offset-4 whitespace-nowrap shrink-0 self-start"
                >
                  <span>Open Entry</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
