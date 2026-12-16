import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Habit,
  HabitCategory,
  HabitCompletionMap,
  JournalAttachment,
  JournalEntry,
} from '../types/journal';
import { computeHabitStreak } from '../utils/analyticsUtils';
import { formatReadableDate, getTodayKey, shiftDate } from '../utils/dateUtils';
import { SketchPad } from './SketchPad';

interface TodayJournalViewProps {
  selectedDate: string;
  onChangeDate: (dateKey: string) => void;
  entry: JournalEntry | undefined;
  habits: Habit[];
  habitLogs: HabitCompletionMap;
  onSaveEntry: (entry: Omit<JournalEntry, 'id' | 'updatedAt'>) => void;
  onDeleteEntry: (dateKey: string) => void;
  onToggleHabit: (dateKey: string, habitId: string) => void;
  onAddHabit: (name: string, category: HabitCategory, targetDaysPerWeek: number) => void;
}

const EMOTION_OPTIONS = [
  'Calm',
  'Focused',
  'Grateful',
  'Energized',
  'Content',
  'Anxious',
  'Overwhelmed',
  'Frustrated',
  'Scattered',
  'Tired',
  'Lonely',
  'Hopeful',
];

const REFLECTION_PROMPTS = [
  'What shifted my energy or mood noticeably today?',
  'What moment felt tense, and what triggered it?',
  'Which habit helped me stay grounded today?',
];

const SCORE_LABELS = {
  mood: ['Very low', 'Low', 'Steady', 'Good', 'Great'],
  energy: ['Depleted', 'Low', 'Moderate', 'High', 'Vibrant'],
  stress: ['Minimal', 'Mild', 'Moderate', 'High', 'Overloaded'],
};

export const TodayJournalView: React.FC<TodayJournalViewProps> = ({
  selectedDate,
  onChangeDate,
  entry,
  habits,
  habitLogs,
  onSaveEntry,
  onDeleteEntry,
  onToggleHabit,
  onAddHabit,
}) => {
  const [title, setTitle] = useState(entry?.title ?? '');
  const [content, setContent] = useState(entry?.content ?? '');
  const [moodScore, setMoodScore] = useState(entry?.moodScore ?? 3);
  const [energyScore, setEnergyScore] = useState(entry?.energyScore ?? 3);
  const [stressScore, setStressScore] = useState(entry?.stressScore ?? 2);
  const [emotions, setEmotions] = useState<string[]>(entry?.emotions ?? []);
  const [triggersNoted, setTriggersNoted] = useState<string[]>(entry?.triggersNoted ?? []);
  const [attachments, setAttachments] = useState<JournalAttachment[]>(entry?.attachments ?? []);
  const [showSketchPad, setShowSketchPad] = useState(false);
  const [lightboxAttachment, setLightboxAttachment] = useState<JournalAttachment | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [triggerDraft, setTriggerDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [showAddHabit, setShowAddHabit] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitCategory, setNewHabitCategory] = useState<HabitCategory>('Mind');

  useEffect(() => {
    setTitle(entry?.title ?? '');
    setContent(entry?.content ?? '');
    setMoodScore(entry?.moodScore ?? 3);
    setEnergyScore(entry?.energyScore ?? 3);
    setStressScore(entry?.stressScore ?? 2);
    setEmotions(entry?.emotions ?? []);
    setTriggersNoted(entry?.triggersNoted ?? []);
    setAttachments(entry?.attachments ?? []);
    setShowSketchPad(false);
    setPhotoError(null);
    setTriggerDraft('');
    setSavedNotice(null);
  }, [selectedDate, entry]);

  useEffect(() => {
    if (!lightboxAttachment) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxAttachment(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxAttachment]);

  const activeHabits = habits.filter((h) => !h.archived);
  const completedTodayIds = habitLogs[selectedDate] || [];
  const todayKey = getTodayKey();

  const toggleEmotion = (emotion: string) => {
    setEmotions((prev) =>
      prev.includes(emotion) ? prev.filter((e) => e !== emotion) : [...prev, emotion]
    );
  };

  const addTrigger = () => {
    const clean = triggerDraft.trim();
    if (!clean) return;
    if (!triggersNoted.includes(clean)) {
      setTriggersNoted((prev) => [...prev, clean]);
    }
    setTriggerDraft('');
  };

  const removeTrigger = (trigger: string) => {
    setTriggersNoted((prev) => prev.filter((t) => t !== trigger));
  };

  const compressPhotoFile = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Unable to read image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Unsupported image format.'));
        img.onload = () => {
          const maxDim = 1100;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas unavailable.'));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setPhotoError(null);

    try {
      const nextItems: JournalAttachment[] = [];
      for (const file of files.slice(0, 4)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await compressPhotoFile(file);
        nextItems.push({
          id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'photo',
          dataUrl,
          caption: '',
          createdAt: new Date().toISOString(),
        });
      }
      if (nextItems.length > 0) {
        setAttachments((prev) => [...prev, ...nextItems]);
      }
    } catch (err: unknown) {
      setPhotoError(err instanceof Error ? err.message : 'Could not process selected photo.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAttachDrawing = (dataUrl: string) => {
    setAttachments((prev) => [
      ...prev,
      {
        id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'drawing',
        dataUrl,
        caption: '',
        createdAt: new Date().toISOString(),
      },
    ]);
    setShowSketchPad(false);
  };

  const updateAttachmentCaption = (id: string, caption: string) => {
    setAttachments((prev) => prev.map((a) => (a.id === id ? { ...a, caption } : a)));
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim() && attachments.length === 0) return;
    onSaveEntry({
      date: selectedDate,
      title: title.trim() || formatReadableDate(selectedDate),
      content: content.trim(),
      moodScore,
      energyScore,
      stressScore,
      emotions,
      triggersNoted,
      attachments,
    });
    const now = new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
    setSavedNotice(`Saved at ${now}`);
  };

  const handleCreateHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) return;
    onAddHabit(newHabitName.trim(), newHabitCategory, 5);
    setNewHabitName('');
    setShowAddHabit(false);
  };

  const insertPrompt = (promptText: string) => {
    setContent((prev) => (prev.trim() ? `${prev.trim()}\n\n${promptText}\n` : `${promptText}\n`));
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Daily Entry {selectedDate === todayKey ? '· Today' : ''}
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mt-1">
            {formatReadableDate(selectedDate)}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeDate(shiftDate(selectedDate, -1))}
            aria-label="Previous day"
            className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && onChangeDate(e.target.value)}
            aria-label="Select date"
            className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-mono tabular-nums text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          />
          <button
            type="button"
            onClick={() => onChangeDate(shiftDate(selectedDate, 1))}
            aria-label="Next day"
            className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {selectedDate !== todayKey && (
            <button
              type="button"
              onClick={() => onChangeDate(todayKey)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Jump to Today
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Writing Desk */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
        >
          <div className="space-y-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Headline for your day..."
              maxLength={140}
              className="w-full font-serif text-xl font-medium text-slate-900 placeholder:text-slate-400 border-0 border-b border-slate-100 pb-3 focus:outline-none focus:border-[#0F766E]"
            />

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-slate-400">Prompts:</span>
              {REFLECTION_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => insertPrompt(p)}
                  className="text-xs text-slate-600 hover:text-[#0F766E] underline decoration-slate-200 hover:decoration-[#0F766E] underline-offset-4 transition-colors text-left"
                >
                  {p}
                </button>
              ))}
            </div>

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write freely about how your day unfolded—what drained you, what felt steady, conversations, sleep, or small wins..."
              rows={11}
              className="w-full resize-y text-[15px] leading-[1.7] text-slate-800 placeholder:text-slate-400 border border-slate-200 rounded-lg p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] bg-slate-50/40"
            />
            <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
              <span>{wordCount} words</span>
              {savedNotice && <span className="text-[#0F766E] font-medium">{savedNotice}</span>}
            </div>
          </div>

          {/* Photos & Drawings */}
          <div className="border-t border-slate-100 pt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-medium text-slate-900">Photos & Drawings</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Attach snapshots or freehand sketches from your day
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-slate-500" />
                  <span>Add Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSketchPad((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap ${
                    showSketchPad
                      ? 'bg-[#0F766E]/10 border-[#0F766E] text-[#0F766E]'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{showSketchPad ? 'Hide Sketch Pad' : 'Add Drawing'}</span>
                </button>
              </div>
            </div>

            {photoError && <p className="text-xs text-red-600">{photoError}</p>}

            {showSketchPad && (
              <SketchPad
                onSave={handleAttachDrawing}
                onCancel={() => setShowSketchPad(false)}
              />
            )}

            {attachments.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="border border-slate-200 rounded-lg overflow-hidden bg-white flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-slate-50 group">
                      <button
                        type="button"
                        onClick={() => setLightboxAttachment(att)}
                        className="w-full h-full block focus:outline-none"
                        title="View larger"
                      >
                        <img
                          src={att.dataUrl}
                          alt={att.caption || (att.type === 'drawing' ? 'Journal sketch' : 'Journal photo')}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeAttachment(att.id)}
                        aria-label="Remove attachment"
                        className="absolute top-2 right-2 p-1.5 bg-white/90 hover:bg-white text-slate-700 hover:text-red-600 rounded-md border border-slate-200 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="p-2.5 border-t border-slate-100 flex items-center gap-2">
                      <span className="text-[11px] font-medium text-slate-400 shrink-0">
                        {att.type === 'drawing' ? 'Sketch' : 'Photo'}
                      </span>
                      <input
                        type="text"
                        value={att.caption || ''}
                        onChange={(e) => updateAttachmentCaption(att.id, e.target.value)}
                        placeholder="Add caption..."
                        maxLength={80}
                        className="flex-1 min-w-0 text-xs text-slate-700 placeholder:text-slate-400 border-0 focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Emotions selector */}
          <div className="border-t border-slate-100 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-900">Emotions present today</label>
              <span className="text-xs text-slate-500 tabular-nums">{emotions.length} selected</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {EMOTION_OPTIONS.map((em) => {
                const selected = emotions.includes(em);
                return (
                  <button
                    key={em}
                    type="button"
                    onClick={() => toggleEmotion(em)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {em}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Triggers noted */}
          <div className="border-t border-slate-100 pt-5 space-y-3">
            <label htmlFor="trigger-input" className="block text-sm font-medium text-slate-900">
              Triggers or friction points noticed
            </label>
            <div className="flex gap-2">
              <input
                id="trigger-input"
                type="text"
                value={triggerDraft}
                onChange={(e) => setTriggerDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTrigger();
                  }
                }}
                placeholder="e.g., Late Slack ping, skipped lunch, poor sleep..."
                maxLength={80}
                className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              />
              <button
                type="button"
                onClick={addTrigger}
                className="px-4 py-2 text-xs font-medium bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                Add Trigger
              </button>
            </div>
            {triggersNoted.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {triggersNoted.map((tr) => (
                  <button
                    key={tr}
                    type="button"
                    onClick={() => removeTrigger(tr)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 transition-colors"
                    title="Remove trigger"
                  >
                    <span>{tr}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-5 flex items-center justify-between gap-4">
            {entry ? (
              <button
                type="button"
                onClick={() => onDeleteEntry(selectedDate)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Entry</span>
              </button>
            ) : (
              <span className="text-xs text-slate-400">Stored privately in your browser</span>
            )}
            <button
              type="submit"
              disabled={!title.trim() && !content.trim() && attachments.length === 0}
              className="px-5 py-2.5 bg-[#0F766E] text-white text-sm font-medium rounded-lg hover:bg-[#0D655E] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              {entry ? 'Update Entry' : 'Save Entry'}
            </button>
          </div>
        </form>

        {/* Right Rail: Daily Check-In & Habits */}
        <div className="lg:col-span-5 space-y-6">
          {/* Mood / Energy / Stress */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-sm font-semibold text-slate-900">Emotional & Physical Check-in</h2>

            {(
              [
                {
                  key: 'mood',
                  label: 'Mood',
                  value: moodScore,
                  setter: setMoodScore,
                  labels: SCORE_LABELS.mood,
                  activeClass: 'bg-[#0F766E] text-white border-[#0F766E]',
                },
                {
                  key: 'energy',
                  label: 'Energy',
                  value: energyScore,
                  setter: setEnergyScore,
                  labels: SCORE_LABELS.energy,
                  activeClass: 'bg-slate-900 text-white border-slate-900',
                },
                {
                  key: 'stress',
                  label: 'Stress Load',
                  value: stressScore,
                  setter: setStressScore,
                  labels: SCORE_LABELS.stress,
                  activeClass: 'bg-amber-600 text-white border-amber-600',
                },
              ] as const
            ).map((metric) => (
              <div key={metric.key} className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{metric.label}</span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {metric.value}/5 · {metric.labels[metric.value - 1]}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((num) => {
                    const active = metric.value === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => metric.setter(num)}
                        className={`py-2 rounded-lg text-xs font-mono font-medium border transition-colors tabular-nums ${
                          active
                            ? metric.activeClass
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>

          {/* Daily Habit Checklist */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Daily Habits</h2>
                <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                  {completedTodayIds.filter((id) => activeHabits.some((h) => h.id === id)).length} of{' '}
                  {activeHabits.length} completed
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddHabit((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Habit</span>
              </button>
            </div>

            {showAddHabit && (
              <form
                onSubmit={handleCreateHabit}
                className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
              >
                <input
                  type="text"
                  value={newHabitName}
                  onChange={(e) => setNewHabitName(e.target.value)}
                  placeholder="Habit name (e.g., 15-min stretch)"
                  maxLength={60}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={newHabitCategory}
                    onChange={(e) => setNewHabitCategory(e.target.value as HabitCategory)}
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
                  >
                    <option value="Mind">Mind</option>
                    <option value="Body">Body</option>
                    <option value="Focus">Focus</option>
                    <option value="Rest">Rest</option>
                  </select>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddHabit(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 text-xs font-medium bg-[#0F766E] text-white rounded-lg hover:bg-[#0D655E]"
                    >
                      Save Habit
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="divide-y divide-slate-100">
              {activeHabits.map((habit) => {
                const isDone = completedTodayIds.includes(habit.id);
                const streak = computeHabitStreak(habit.id, habitLogs, selectedDate);
                return (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => onToggleHabit(selectedDate, habit.id)}
                    className="w-full flex items-center justify-between gap-3 py-3 text-left group hover:bg-slate-50/80 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 transition-colors ${
                          isDone
                            ? 'bg-[#0F766E] border-[#0F766E] text-white'
                            : 'bg-white border-slate-300 group-hover:border-[#0F766E]'
                        }`}
                      >
                        {isDone && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium truncate ${
                            isDone ? 'text-slate-500 line-through' : 'text-slate-900'
                          }`}
                        >
                          {habit.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {habit.category} · Target {habit.targetDaysPerWeek}d/wk
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                      {streak > 0 ? `${streak}d streak` : '—'}
                    </span>
                  </button>
                );
              })}
              {activeHabits.length === 0 && (
                <p className="py-4 text-sm text-slate-500">
                  No active habits yet. Add one above to track alongside your daily entries.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>

      {lightboxAttachment && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4"
          onClick={() => setLightboxAttachment(null)}
        >
          <div
            className="bg-white rounded-xl max-w-3xl w-full overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <span className="text-xs font-medium text-slate-600">
                {lightboxAttachment.type === 'drawing' ? 'Journal Sketch' : 'Journal Photo'}
                {lightboxAttachment.caption ? ` · ${lightboxAttachment.caption}` : ''}
              </span>
              <button
                type="button"
                onClick={() => setLightboxAttachment(null)}
                aria-label="Close preview"
                className="p-1 text-slate-500 hover:text-slate-900 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-50 max-h-[80vh] flex items-center justify-center p-4">
              <img
                src={lightboxAttachment.dataUrl}
                alt={lightboxAttachment.caption || 'Journal attachment preview'}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] w-auto object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
