import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface EntryPayload {
  date: string;
  moodScore: number;
  energyScore: number;
  stressScore: number;
  emotions: string[];
  triggersNoted: string[];
  title: string;
  content: string;
  completedHabits: string[];
  missedHabits: string[];
}

interface HabitSummaryPayload {
  name: string;
  category: string;
  completionRate: number;
}

interface AnalyzeMonthRequest {
  monthKey: string;
  monthLabel: string;
  entries: EntryPayload[];
  habits: HabitSummaryPayload[];
}

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: {
      type: 'string',
      description: 'A grounded 2-3 sentence synthesis of the emotional arc and behavioral themes across the month.',
    },
    dominantEmotion: {
      type: 'string',
      description: 'A nuanced 1-3 word emotional tone summarizing the month (e.g., Quietly Stretched, Steadily Grounded).',
    },
    emotionalTrajectory: {
      type: 'string',
      enum: ['Improving', 'Declining', 'Volatile', 'Steady'],
      description: 'Overall direction of mood and stress stability across the month.',
    },
    triggers: {
      type: 'array',
      description: 'Up to 6 distinct emotional or behavioral triggers identified across the month.',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Short specific name of the trigger.' },
          category: {
            type: 'string',
            enum: ['Work', 'Relationships', 'Health & Sleep', 'Routine', 'Environment', 'Internal'],
          },
          severity: {
            type: 'string',
            enum: ['High', 'Moderate', 'Low'],
          },
          frequencyCount: { type: 'integer', description: 'Number of entries where this trigger appeared.' },
          description: { type: 'string', description: 'How this trigger manifests and builds up.' },
          emotionalResponse: { type: 'string', description: 'Typical emotions or behaviors triggered.' },
          evidenceDates: {
            type: 'array',
            items: { type: 'string' },
            description: 'Dates (YYYY-MM-DD) where this trigger is evidenced.',
          },
          quoteSnippet: {
            type: 'string',
            description: 'A brief verbatim phrase or paraphrase grounded in the user entries.',
          },
        },
        required: [
          'name',
          'category',
          'severity',
          'frequencyCount',
          'description',
          'emotionalResponse',
          'evidenceDates',
          'quoteSnippet',
        ],
      },
    },
    emotionalPatterns: {
      type: 'array',
      description: '3 to 5 recurring emotional cycles, cognitive loops, or weekday/weekend rhythms.',
      items: {
        type: 'object',
        properties: {
          patternTitle: { type: 'string' },
          cycleType: {
            type: 'string',
            enum: ['Weekday vs Weekend', 'Habit Loop', 'Escalation', 'Recovery', 'Cognitive'],
          },
          summary: { type: 'string', description: 'Clear explanation of the recurring emotional pattern.' },
          affectedDates: {
            type: 'array',
            items: { type: 'string' },
          },
          actionableShift: { type: 'string', description: 'Concrete behavioral or mindset shift to interrupt or support this cycle.' },
        },
        required: ['patternTitle', 'cycleType', 'summary', 'affectedDates', 'actionableShift'],
      },
    },
    habitImpactInsights: {
      type: 'array',
      description: 'How specific tracked habits correlate with mood, energy, or stress resilience.',
      items: {
        type: 'object',
        properties: {
          habitName: { type: 'string' },
          impactDirection: {
            type: 'string',
            enum: ['Protective', 'Neutral', 'Draining when missed'],
          },
          correlationNarrative: { type: 'string' },
          recommendedCadence: { type: 'string' },
        },
        required: ['habitName', 'impactDirection', 'correlationNarrative', 'recommendedCadence'],
      },
    },
    peakDay: {
      type: 'object',
      properties: {
        date: { type: 'string' },
        reason: { type: 'string' },
      },
      required: ['date', 'reason'],
    },
    hardestDay: {
      type: 'object',
      properties: {
        date: { type: 'string' },
        reason: { type: 'string' },
      },
      required: ['date', 'reason'],
    },
    nextMonthExperiments: {
      type: 'array',
      description: '3 focused, realistic experiments for the upcoming month.',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          rationale: { type: 'string' },
          microStep: { type: 'string' },
        },
        required: ['title', 'rationale', 'microStep'],
      },
    },
  },
  required: [
    'executiveSummary',
    'dominantEmotion',
    'emotionalTrajectory',
    'triggers',
    'emotionalPatterns',
    'habitImpactInsights',
    'peakDay',
    'hardestDay',
    'nextMonthExperiments',
  ],
};

async function retryOnTransient<T>(fn: () => Promise<T>): Promise<T> {
  const maxAttempts = 3;
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('ETIMEDOUT');
      if (!isTransient || attempt === maxAttempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze-month', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.status(500).json({
          error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to run monthly analysis.',
        });
        return;
      }

      const body = req.body as Partial<AnalyzeMonthRequest>;
      if (!body || !body.monthKey || !Array.isArray(body.entries) || body.entries.length === 0) {
        res.status(400).json({
          error: 'At least one journal entry for the selected month is required to run an analysis.',
        });
        return;
      }

      const sortedEntries = [...body.entries].sort((a, b) => a.date.localeCompare(b.date));
      const trimmedEntries = sortedEntries.slice(0, 31).map((entry) => ({
        date: String(entry.date).slice(0, 10),
        mood: Number(entry.moodScore),
        energy: Number(entry.energyScore),
        stress: Number(entry.stressScore),
        emotions: Array.isArray(entry.emotions) ? entry.emotions.slice(0, 8) : [],
        triggersNoted: Array.isArray(entry.triggersNoted) ? entry.triggersNoted.slice(0, 8) : [],
        title: String(entry.title || '').slice(0, 140),
        content: String(entry.content || '').slice(0, 1800),
        completedHabits: Array.isArray(entry.completedHabits) ? entry.completedHabits.slice(0, 15) : [],
        missedHabits: Array.isArray(entry.missedHabits) ? entry.missedHabits.slice(0, 15) : [],
      }));

      const habitSummary = Array.isArray(body.habits)
        ? body.habits.slice(0, 20).map((h) => ({
            name: String(h.name).slice(0, 80),
            category: String(h.category).slice(0, 40),
            completionRatePercent: Math.round(Number(h.completionRate) || 0),
          }))
        : [];

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        `Analyze the user's journal entries and habit logs for ${body.monthLabel || body.monthKey}.`,
        `Total entries logged: ${trimmedEntries.length}.`,
        `Habit completion overview: ${JSON.stringify(habitSummary)}`,
        `Daily records (chronological):`,
        JSON.stringify(trimmedEntries),
      ].join('\n\n');

      const interaction = await retryOnTransient(() =>
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: prompt,
          system_instruction:
            'You are an insightful, grounded behavioral analyst and reflective journaling coach. ' +
            'Identify concrete emotional triggers, recurring emotional cycles, and habit-to-mood patterns from the user data. ' +
            'Cite exact dates (YYYY-MM-DD) and brief authentic phrases from the entries. ' +
            'Be warm, non-clinical, specific, and never invent dates or events not present in the provided records.',
          store: false,
          stream: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: ANALYSIS_SCHEMA,
          },
        })
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Analysis returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        monthKey: body.monthKey,
        generatedAt: new Date().toISOString(),
        entryCountAnalyzed: trimmedEntries.length,
        analysis: parsed,
      });
    } catch (error: unknown) {
      console.error('Monthly analysis error:', error);
      const message = error instanceof Error ? error.message : 'Failed to analyze monthly entries.';
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error: 'Gemini API key permission denied or invalid. Please check GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Rate limit or quota reached for Gemini API. Please wait a moment and try again.',
        });
        return;
      }
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Stillnote server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
