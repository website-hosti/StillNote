import type { Habit, HabitCompletionMap, JournalEntry } from '../types/journal';
import { getTodayKey, shiftMonth, getMonthKey } from '../utils/dateUtils';

export const DEFAULT_HABITS: Habit[] = [
  {
    id: 'hab_walk',
    name: '20-min Morning Walk',
    category: 'Body',
    targetDaysPerWeek: 5,
    createdAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'hab_focus',
    name: '90-min Deep Work Block',
    category: 'Focus',
    targetDaysPerWeek: 5,
    createdAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'hab_noscreens',
    name: 'Screen-Free After 9:30 PM',
    category: 'Rest',
    targetDaysPerWeek: 6,
    createdAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'hab_sleep',
    name: '7+ Hours Sleep',
    category: 'Rest',
    targetDaysPerWeek: 7,
    createdAt: '2026-01-01T08:00:00.000Z',
  },
  {
    id: 'hab_journal',
    name: 'Evening Decompression Note',
    category: 'Mind',
    targetDaysPerWeek: 6,
    createdAt: '2026-01-01T08:00:00.000Z',
  },
];

interface SampleTemplate {
  day: number;
  title: string;
  content: string;
  moodScore: number;
  energyScore: number;
  stressScore: number;
  emotions: string[];
  triggersNoted: string[];
  habits: string[];
}

const SAMPLE_TEMPLATES: SampleTemplate[] = [
  {
    day: 1,
    title: 'Slow Sunday reset before the sprint',
    content:
      'Took my coffee onto the porch without checking my phone for the first hour. Meal prepped roasted vegetables and sketched out priorities for the week. Felt a slight knot in my stomach around 8 PM thinking about Monday standup, so I closed the laptop early.',
    moodScore: 4,
    energyScore: 4,
    stressScore: 2,
    emotions: ['Calm', 'Anticipatory'],
    triggersNoted: ['Sunday evening work anticipation'],
    habits: ['hab_walk', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 2,
    title: 'Back-to-back meetings drained the morning',
    content:
      'Started Monday with three unscheduled status calls. Never got to my deep work block until 3:30 PM, by which point my focus was shredded. Snapped a bit impatiently during a design review because I felt behind on my own deliverables.',
    moodScore: 2,
    energyScore: 2,
    stressScore: 4,
    emotions: ['Frustrated', 'Scattered'],
    triggersNoted: ['Unscheduled meetings', 'Interrupted focus'],
    habits: ['hab_sleep', 'hab_journal'],
  },
  {
    day: 3,
    title: 'Reclaimed the morning block',
    content:
      'Muted Slack until 11 AM and finished the architecture write-up in one sitting. Walking in crisp air before opening my inbox made a noticeable difference in how steady my chest felt all afternoon.',
    moodScore: 4,
    energyScore: 4,
    stressScore: 2,
    emotions: ['Focused', 'Relieved'],
    triggersNoted: [],
    habits: ['hab_walk', 'hab_focus', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 4,
    title: 'Late Slack ping derailed wind-down',
    content:
      'Good productive afternoon, then made the mistake of checking messages at 10:15 PM. Saw an urgent client revision thread and spent the next hour ruminating in bed. Woke up feeling like I had not rested.',
    moodScore: 2,
    energyScore: 2,
    stressScore: 4,
    emotions: ['Anxious', 'Restless'],
    triggersNoted: ['Late-night work messages', 'Screen before bed'],
    habits: ['hab_focus', 'hab_journal'],
  },
  {
    day: 5,
    title: 'Running on fumes and too much caffeine',
    content:
      'Second coffee at 2 PM gave me jitters without real clarity. Over-committed on two timeline estimates just to get off a tense call quickly, then felt quiet dread about how much I promised.',
    moodScore: 2,
    energyScore: 1,
    stressScore: 5,
    emotions: ['Overwhelmed', 'Irritable'],
    triggersNoted: ['Poor sleep', 'Overcommitting under pressure'],
    habits: ['hab_journal'],
  },
  {
    day: 6,
    title: 'Honest conversation with Maya cleared the air',
    content:
      'Admitted to Maya that I had over-promised on Friday delivery and asked to split the QA pass. She was completely supportive. Funny how half of my tension came from trying to look effortless instead of just asking for help.',
    moodScore: 4,
    energyScore: 3,
    stressScore: 2,
    emotions: ['Relieved', 'Grounded'],
    triggersNoted: ['Fear of disappointing others'],
    habits: ['hab_walk', 'hab_focus', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 7,
    title: 'Rainy Saturday, quiet bookstore afternoon',
    content:
      'Slept almost nine hours. Walked down to the corner bakery and read two chapters of a novel while rain hit the window. Zero work thoughts until dinner, and even then they passed quickly.',
    moodScore: 5,
    energyScore: 4,
    stressScore: 1,
    emotions: ['Content', 'Restored'],
    triggersNoted: [],
    habits: ['hab_walk', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 8,
    title: 'Comparison spiral scrolling in the evening',
    content:
      'Had a decent afternoon, then spent forty minutes browsing peers’ launch announcements on social feeds. Immediately felt behind in my own career and restless about next year. Need to remember curated highlight reels distort reality.',
    moodScore: 3,
    energyScore: 3,
    stressScore: 3,
    emotions: ['Envious', 'Self-critical'],
    triggersNoted: ['Social comparison online'],
    habits: ['hab_walk', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 9,
    title: 'Clean Monday launch prep',
    content:
      'Kept my morning walk non-negotiable despite drizzle. Knocked out the release checklist before noon. Afternoon felt calm and deliberate rather than reactive.',
    moodScore: 4,
    energyScore: 4,
    stressScore: 2,
    emotions: ['Capable', 'Steady'],
    triggersNoted: [],
    habits: ['hab_walk', 'hab_focus', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 11,
    title: 'Scope creep mid-week',
    content:
      'Stakeholder added three last-minute reporting widgets two days before demo. Felt my jaw clench during the call and stayed glued to my desk skipping lunch. By 5 PM I had a tension headache.',
    moodScore: 2,
    energyScore: 2,
    stressScore: 5,
    emotions: ['Resentful', 'Tense'],
    triggersNoted: ['Last-minute scope changes', 'Skipped lunch break'],
    habits: ['hab_focus'],
  },
  {
    day: 12,
    title: 'Boundary held, energy bounced back',
    content:
      'Pushed back politely on one of the extra widgets and moved it to phase two. Left my desk at 5:45 PM, cooked pasta from scratch, and listened to jazz while cleaning up.',
    moodScore: 4,
    energyScore: 3,
    stressScore: 2,
    emotions: ['Proud', 'Calm'],
    triggersNoted: [],
    habits: ['hab_walk', 'hab_focus', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 13,
    title: 'Smooth demo, lingering adrenaline',
    content:
      'Product demo went really well. Ironically felt flat and slightly irritable right afterward—probably the adrenaline drop after two intense days. Needed a quiet hour alone before dinner.',
    moodScore: 3,
    energyScore: 3,
    stressScore: 3,
    emotions: ['Depleted', 'Relieved'],
    triggersNoted: ['Post-deadline adrenaline crash'],
    habits: ['hab_walk', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 14,
    title: 'Long lunch walk with Sam',
    content:
      'Caught up with Sam over tacos and walked around the lake. Laughing about old college stories reminded me how much lighter I feel when I actually step away from my screen midday.',
    moodScore: 5,
    energyScore: 5,
    stressScore: 1,
    emotions: ['Joyful', 'Connected'],
    triggersNoted: [],
    habits: ['hab_walk', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 16,
    title: 'Noisy neighbor kept me up past midnight',
    content:
      'Woke up twice to bass thumping upstairs. Started Monday groggy and defensive. Every small Slack question felt like an interruption rather than normal collaboration.',
    moodScore: 2,
    energyScore: 1,
    stressScore: 4,
    emotions: ['Exhausted', 'Edgy'],
    triggersNoted: ['Poor sleep', 'Noise disruption'],
    habits: ['hab_journal'],
  },
  {
    day: 17,
    title: 'Caught up on rest and cleared inbox',
    content:
      'Went to bed at 9:45 PM with earplugs and slept deeply. Tackled the overflowing inbox in batches and regained momentum.',
    moodScore: 4,
    energyScore: 4,
    stressScore: 2,
    emotions: ['Clear-headed', 'Optimistic'],
    triggersNoted: [],
    habits: ['hab_walk', 'hab_focus', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 18,
    title: 'Unclear feedback triggered perfectionism',
    content:
      'Received vague comments ("make this feel more strategic") on my proposal without examples. Spent three hours rewriting the same two paragraphs trying to guess what was wanted instead of asking directly.',
    moodScore: 2,
    energyScore: 2,
    stressScore: 4,
    emotions: ['Self-doubting', 'Stuck'],
    triggersNoted: ['Ambiguous feedback', 'Perfectionism'],
    habits: ['hab_focus', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 19,
    title: '15-minute alignment call solved hours of guessing',
    content:
      'Scheduled a quick screen-share to clarify the proposal feedback. Turns out they only wanted a 3-bullet executive summary at the top. Huge relief and reminder to ask early.',
    moodScore: 4,
    energyScore: 4,
    stressScore: 2,
    emotions: ['Relieved', 'Confident'],
    triggersNoted: [],
    habits: ['hab_walk', 'hab_focus', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 21,
    title: 'Morning farmers market and unhurried cooking',
    content:
      'Bought apples, sourdough, and fresh rosemary. Spent the afternoon making soup while listening to a podcast. Zero urgency in my body today.',
    moodScore: 5,
    energyScore: 4,
    stressScore: 1,
    emotions: ['Peaceful', 'Grateful'],
    triggersNoted: [],
    habits: ['hab_walk', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 23,
    title: 'Tight budget review week begins',
    content:
      'Quarter-end planning kicked off with dense spreadsheet reviews. Felt mental fatigue around 4 PM and noticed myself reaching for sugar and doomscrolling between calls.',
    moodScore: 3,
    energyScore: 2,
    stressScore: 4,
    emotions: ['Fatigued', 'Restless'],
    triggersNoted: ['Spreadsheet overload', 'Afternoon energy slump'],
    habits: ['hab_focus', 'hab_sleep'],
  },
  {
    day: 24,
    title: 'Skipped walk and stayed indoors all day',
    content:
      'Cold drizzle kept me inside. Without daylight or movement, the whole day blurred together in front of one monitor. Mood dipped noticeably by 6 PM.',
    moodScore: 2,
    energyScore: 2,
    stressScore: 3,
    emotions: ['Flat', 'Cooped up'],
    triggersNoted: ['Lack of daylight & movement'],
    habits: ['hab_focus', 'hab_journal'],
  },
  {
    day: 25,
    title: 'Bundled up for a brisk 25-minute walk',
    content:
      'Forced myself outside with a scarf and warm tea. Cold air cleared the brain fog immediately. Wrapped Q4 notes calmly and shut down by 6 PM.',
    moodScore: 4,
    energyScore: 4,
    stressScore: 2,
    emotions: ['Refreshed', 'Balanced'],
    triggersNoted: [],
    habits: ['hab_walk', 'hab_focus', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 26,
    title: 'Family dinner brought warmth and a little noise',
    content:
      'Hosted dinner for four. Loved the laughter and connection, though I felt overstimulated for twenty minutes right before everyone arrived while trying to time the oven.',
    moodScore: 4,
    energyScore: 3,
    stressScore: 2,
    emotions: ['Warm', 'Briefly overstimulated'],
    triggersNoted: ['Hosting time pressure'],
    habits: ['hab_walk', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
  {
    day: 28,
    title: 'Quiet reading morning, clear head for December',
    content:
      'Reviewed my notes from the past four weeks. Seeing how strongly late-night screens and skipped morning walks drive my stress spikes makes next month feel much more manageable.',
    moodScore: 5,
    energyScore: 4,
    stressScore: 1,
    emotions: ['Reflective', 'Hopeful'],
    triggersNoted: [],
    habits: ['hab_walk', 'hab_noscreens', 'hab_sleep', 'hab_journal'],
  },
];

export function buildSampleMonthDataset(): {
  targetMonthKey: string;
  entries: Record<string, JournalEntry>;
  habitLogs: HabitCompletionMap;
} {
  const todayKey = getTodayKey();
  const currentMonthKey = getMonthKey(todayKey);
  const targetMonthKey = shiftMonth(currentMonthKey, -1);

  const entries: Record<string, JournalEntry> = {};
  const habitLogs: HabitCompletionMap = {};

  for (const tpl of SAMPLE_TEMPLATES) {
    const dateKey = `${targetMonthKey}-${String(tpl.day).padStart(2, '0')}`;
    entries[dateKey] = {
      id: `entry_${dateKey}`,
      date: dateKey,
      title: tpl.title,
      content: tpl.content,
      moodScore: tpl.moodScore,
      energyScore: tpl.energyScore,
      stressScore: tpl.stressScore,
      emotions: tpl.emotions,
      triggersNoted: tpl.triggersNoted,
      updatedAt: new Date().toISOString(),
    };
    habitLogs[dateKey] = [...tpl.habits];
  }

  return { targetMonthKey, entries, habitLogs };
}
