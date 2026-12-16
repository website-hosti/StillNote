import React, { useState } from 'react';
import { LineChart, Menu, PenLine } from 'lucide-react';
import { ArchiveView } from './components/ArchiveView';
import { HabitLedgerView } from './components/HabitLedgerView';
import { MonthlyInsightsView } from './components/MonthlyInsightsView';
import { Sidebar } from './components/Sidebar';
import { TodayJournalView } from './components/TodayJournalView';
import { useJournalStore } from './store/useJournalStore';
import type { AppView, StillnoteStoreState } from './types/journal';
import { computeMonthMetrics } from './utils/analyticsUtils';
import { formatMonthLabel, getMonthKey, getTodayKey } from './utils/dateUtils';

const VIEW_TITLES: Record<AppView, string> = {
  today: "Today's Journal",
  habits: 'Habit Ledger',
  insights: 'Monthly Insights',
  archive: 'Archive',
};

export default function App() {
  const {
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
  } = useJournalStore();

  const todayKey = getTodayKey();
  const [activeView, setActiveView] = useState<AppView>('today');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [selectedMonth, setSelectedMonth] = useState<string>(getMonthKey(todayKey));
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const currentMonthMetrics = computeMonthMetrics(
    selectedMonth,
    state.entries,
    state.habits,
    state.habitLogs
  );

  const handleOpenDate = (dateKey: string) => {
    setSelectedDate(dateKey);
    setSelectedMonth(getMonthKey(dateKey));
    setActiveView('today');
  };

  const handleLoadSampleMonth = () => {
    const sampleMonthKey = loadSampleMonth();
    setSelectedMonth(sampleMonthKey);
    setActiveView('insights');
    setBannerMessage(
      `Loaded 23 sample journal entries and habit logs for ${formatMonthLabel(sampleMonthKey)}. Click "Analyze Month" to inspect triggers and emotional patterns.`
    );
  };

  const handleExportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stillnote-backup-${getTodayKey()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportData = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as StillnoteStoreState;
        importStoreData(parsed);
        setBannerMessage('Journal backup imported successfully.');
      } catch {
        setBannerMessage('Could not import file: invalid JSON backup format.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] text-slate-900">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        entriesCountThisMonth={currentMonthMetrics.entriesCount}
        habitRateThisMonth={currentMonthMetrics.overallHabitRate}
        currentMonthLabel={formatMonthLabel(selectedMonth)}
        onLoadSampleMonth={handleLoadSampleMonth}
        onExportData={handleExportData}
        onImportData={handleImportData}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-[#F7F8FA]/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate">
              <span className="font-medium text-slate-900">Stillnote</span>
              <span className="mx-2 text-slate-300">/</span>
              <span>{VIEW_TITLES[activeView]}</span>
            </div>
          </div>

          <div className="shrink-0">
            {activeView === 'insights' ? (
              <button
                type="button"
                onClick={() => handleOpenDate(todayKey)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-white border border-slate-200 text-slate-800 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>Write Today</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveView('insights')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#0F766E] text-white rounded-lg hover:bg-[#0D655E] transition-colors whitespace-nowrap"
              >
                <LineChart className="w-3.5 h-3.5" />
                <span>Monthly Insights</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1200px] w-full mx-auto space-y-6">
          {bannerMessage && (
            <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between gap-4 text-xs text-slate-700">
              <span>{bannerMessage}</span>
              <button
                type="button"
                onClick={() => setBannerMessage(null)}
                className="font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeView === 'today' && (
            <TodayJournalView
              selectedDate={selectedDate}
              onChangeDate={(dk) => {
                setSelectedDate(dk);
                setSelectedMonth(getMonthKey(dk));
              }}
              entry={state.entries[selectedDate]}
              habits={state.habits}
              habitLogs={state.habitLogs}
              onSaveEntry={saveEntry}
              onDeleteEntry={deleteEntry}
              onToggleHabit={toggleHabitForDate}
              onAddHabit={addHabit}
            />
          )}

          {activeView === 'habits' && (
            <HabitLedgerView
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              habits={state.habits}
              habitLogs={state.habitLogs}
              onToggleHabit={toggleHabitForDate}
              onAddHabit={addHabit}
              onArchiveHabit={archiveHabit}
            />
          )}

          {activeView === 'insights' && (
            <MonthlyInsightsView
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              entriesMap={state.entries}
              habits={state.habits}
              habitLogs={state.habitLogs}
              savedAnalysis={state.analyses[selectedMonth]}
              onSaveAnalysis={saveMonthlyAnalysis}
              onOpenDate={handleOpenDate}
              onLoadSampleMonth={handleLoadSampleMonth}
            />
          )}

          {activeView === 'archive' && (
            <ArchiveView
              entriesMap={state.entries}
              habits={state.habits}
              habitLogs={state.habitLogs}
              onOpenDate={handleOpenDate}
              onLoadSampleMonth={handleLoadSampleMonth}
              onResetAllData={resetAllData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
