import React from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  Download,
  LineChart,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { AppView } from '../types/journal';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  entriesCountThisMonth: number;
  habitRateThisMonth: number;
  currentMonthLabel: string;
  onLoadSampleMonth: () => void;
  onExportData: () => void;
  onImportData: (file: File) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'today', label: "Today's Journal", icon: BookOpen },
  { id: 'habits', label: 'Habit Ledger', icon: CheckSquare },
  { id: 'insights', label: 'Monthly Insights', icon: LineChart },
  { id: 'archive', label: 'Archive', icon: CalendarDays },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  entriesCountThisMonth,
  habitRateThisMonth,
  currentMonthLabel,
  onLoadSampleMonth,
  onExportData,
  onImportData,
  mobileOpen,
  onCloseMobile,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportData(file);
      e.target.value = '';
    }
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200 px-4 py-6">
      <div className="space-y-8">
        <div className="flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => {
              onSelectView('today');
              onCloseMobile();
            }}
            className="font-serif text-2xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded"
          >
            Stillnote
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden p-2 text-slate-500 hover:text-slate-900 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                  isActive
                    ? 'bg-[#0F766E]/10 text-[#0F766E]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#0F766E]' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 pt-5 px-2 space-y-3">
          <p className="text-xs font-medium text-slate-500">{currentMonthLabel}</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {entriesCountThisMonth}
              </div>
              <div className="text-xs text-slate-500">Entries</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {habitRateThisMonth}%
              </div>
              <div className="text-xs text-slate-500">Habits</div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-100 pt-4 space-y-1.5">
        <button
          type="button"
          onClick={() => {
            onLoadSampleMonth();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
          <span>Load Sample Month</span>
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onExportData}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Export</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[252px] shrink-0 h-screen sticky top-0">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[264px] max-w-[82vw] h-full z-10">{navContent}</aside>
        </div>
      )}
    </>
  );
};
