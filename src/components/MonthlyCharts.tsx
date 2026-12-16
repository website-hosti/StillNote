import React, { useState } from 'react';
import type { JournalEntry } from '../types/journal';
import { formatShortDate, getMonthDateKeys } from '../utils/dateUtils';

interface MonthlyTrajectoryChartProps {
  monthKey: string;
  entriesMap: Record<string, JournalEntry>;
  onSelectDate: (dateKey: string) => void;
}

export const MonthlyTrajectoryChart: React.FC<MonthlyTrajectoryChartProps> = ({
  monthKey,
  entriesMap,
  onSelectDate,
}) => {
  const dateKeys = getMonthDateKeys(monthKey);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const chartWidth = 760;
  const chartHeight = 220;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const getX = (index: number) => {
    if (dateKeys.length <= 1) return padLeft + plotW / 2;
    return padLeft + (index / (dateKeys.length - 1)) * plotW;
  };

  const getY = (score: number) => {
    const clamped = Math.max(1, Math.min(5, score));
    return padTop + ((5 - clamped) / 4) * plotH;
  };

  const buildPath = (extractor: (e: JournalEntry) => number): string => {
    let d = '';
    let started = false;
    dateKeys.forEach((dk, idx) => {
      const entry = entriesMap[dk];
      if (!entry) {
        started = false;
        return;
      }
      const x = getX(idx).toFixed(1);
      const y = getY(extractor(entry)).toFixed(1);
      d += started ? ` L ${x} ${y}` : ` M ${x} ${y}`;
      started = true;
    });
    return d.trim();
  };

  const moodPath = buildPath((e) => e.moodScore);
  const energyPath = buildPath((e) => e.energyScore);
  const stressPath = buildPath((e) => e.stressScore);

  const activeEntry = hoveredDate ? entriesMap[hoveredDate] : undefined;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Emotional & Stress Trajectory</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Daily 1–5 ratings across the month. Hover or click a point to inspect the entry.
          </p>
        </div>
        <div className="flex items-center gap-5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-2">
            <span className="w-3.5 h-0.5 bg-[#0F766E] inline-block" />
            Mood
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3.5 h-0.5 border-t-2 border-dashed border-blue-600 inline-block" />
            Energy
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3.5 h-0.5 bg-amber-600 inline-block" />
            Stress
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full min-w-[560px] h-auto select-none"
          role="img"
          aria-label="Monthly mood, energy, and stress trajectory chart"
        >
          {[1, 2, 3, 4, 5].map((level) => {
            const y = getY(level);
            return (
              <g key={level}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={chartWidth - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono"
                >
                  {level}
                </text>
              </g>
            );
          })}

          {dateKeys.map((dk, idx) => {
            const day = Number(dk.slice(8));
            const showLabel = day === 1 || day % 5 === 0 || idx === dateKeys.length - 1;
            if (!showLabel) return null;
            return (
              <text
                key={dk}
                x={getX(idx)}
                y={chartHeight - 8}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {day}
              </text>
            );
          })}

          {energyPath && (
            <path
              d={energyPath}
              fill="none"
              stroke="#2563EB"
              strokeWidth="2"
              strokeDasharray="4 4"
              strokeLinecap="round"
            />
          )}
          {stressPath && (
            <path
              d={stressPath}
              fill="none"
              stroke="#D97706"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {moodPath && (
            <path
              d={moodPath}
              fill="none"
              stroke="#0F766E"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {dateKeys.map((dk, idx) => {
            const entry = entriesMap[dk];
            if (!entry) return null;
            const x = getX(idx);
            const yMood = getY(entry.moodScore);
            const yStress = getY(entry.stressScore);
            const isHovered = hoveredDate === dk;
            const hasTriggers = entry.triggersNoted.length > 0;

            return (
              <g
                key={dk}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredDate(dk)}
                onClick={() => onSelectDate(dk)}
              >
                {isHovered && (
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={chartHeight - padBottom}
                    stroke="#CBD5E1"
                    strokeWidth="1"
                  />
                )}
                <circle
                  cx={x}
                  cy={getY(entry.energyScore)}
                  r={isHovered ? 4 : 2.5}
                  fill="#2563EB"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <circle
                  cx={x}
                  cy={yStress}
                  r={isHovered ? 4.5 : hasTriggers ? 3.5 : 2.5}
                  fill={hasTriggers ? '#D97706' : '#F59E0B'}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <circle
                  cx={x}
                  cy={yMood}
                  r={isHovered ? 5 : 3.5}
                  fill="#0F766E"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <rect x={x - 10} y={padTop} width={20} height={plotH} fill="transparent" />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Day Inspector */}
      <div className="min-h-[48px] border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        {activeEntry ? (
          <>
            <div className="flex flex-wrap items-center gap-3 text-slate-700">
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatShortDate(activeEntry.date)}
              </span>
              <span className="font-medium text-slate-900">{activeEntry.title}</span>
              <span className="text-slate-400">·</span>
              <span className="font-mono tabular-nums text-[#0F766E]">
                Mood {activeEntry.moodScore}/5
              </span>
              <span className="font-mono tabular-nums text-blue-600">
                Energy {activeEntry.energyScore}/5
              </span>
              <span className="font-mono tabular-nums text-amber-700">
                Stress {activeEntry.stressScore}/5
              </span>
              {activeEntry.triggersNoted.length > 0 && (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="text-amber-800">
                    Triggers: {activeEntry.triggersNoted.join(', ')}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelectDate(activeEntry.date)}
              className="text-xs font-medium text-[#0F766E] hover:underline underline-offset-4 whitespace-nowrap"
            >
              Open Entry →
            </button>
          </>
        ) : (
          <span className="text-slate-400">
            Hover over any day on the chart to inspect mood, stress, and triggers logged that day.
          </span>
        )}
      </div>
    </div>
  );
};
