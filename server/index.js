import express from 'express';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_FILE = process.env.DATA_FILE
  ? path.resolve(ROOT_DIR, process.env.DATA_FILE)
  : path.join(__dirname, 'data', 'referral-pulse-db.json');

const PROVIDER_DEFAULTS = {
  ollama: {
    endpoint: 'http://localhost:11434/v1/chat/completions',
    model: 'llama3.2',
    requiresKey: false,
  },
  nvidia: {
    endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions',
    model: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    requiresKey: true,
  },
  openai: {
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
    requiresKey: true,
  },
  openrouter: {
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    model: 'meta-llama/llama-3.3-70b-instruct',
    requiresKey: true,
  },
  custom: {
    endpoint: '',
    model: '',
    requiresKey: false,
  },
};

const EMPTY_STATE = () => ({
  version: 1,
  connections: [],
  resume: null,
  aiPrefs: {
    provider: 'backend',
    endpoint: '',
    model: '',
  },
  darkMode: false,
  updatedAt: null,
});

function normalizeChatEndpoint(raw) {
  const cleaned = String(raw || '').trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  if (/\/v1$/i.test(cleaned)) {
    return `${cleaned}/chat/completions`;
  }
  return cleaned;
}

function getServerAIConfig() {
  const rawProvider = String(process.env.AI_PROVIDER || 'ollama').toLowerCase().trim();
  const provider = PROVIDER_DEFAULTS[rawProvider] ? rawProvider : 'custom';
  const preset = PROVIDER_DEFAULTS[provider];
  const endpoint = normalizeChatEndpoint(process.env.AI_ENDPOINT || preset.endpoint || '');
  const model = (process.env.AI_MODEL || preset.model || '').trim();
  const apiKey = (process.env.AI_API_KEY || '').trim();
  const configured = Boolean(endpoint) && (!preset.requiresKey || Boolean(apiKey));
  return { provider, endpoint, model, apiKey, requiresKey: preset.requiresKey, configured };
}

// Simple async write queue to prevent overlapping disk writes
let writeQueue = Promise.resolve();

async function ensureDataDir() {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
}

async function readStore() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      version: 1,
      connections: Array.isArray(parsed.connections) ? parsed.connections : [],
      resume: parsed.resume ?? null,
      aiPrefs: sanitizeAIPrefs(parsed.aiPrefs),
      darkMode: Boolean(parsed.darkMode),
      updatedAt: parsed.updatedAt || null,
    };
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return EMPTY_STATE();
    }
    console.error('[store] Failed to read disk DB:', err.message);
    return EMPTY_STATE();
  }
}

async function writeStore(nextState) {
  const run = async () => {
    await ensureDataDir();
    const tmpFile = `${DATA_FILE}.tmp`;
    const payload = JSON.stringify(
      {
        version: 1,
        connections: Array.isArray(nextState.connections) ? nextState.connections : [],
        resume: nextState.resume ?? null,
        aiPrefs: sanitizeAIPrefs(nextState.aiPrefs),
        darkMode: Boolean(nextState.darkMode),
        updatedAt: new Date().toISOString(),
      },
      null,
      2
    );
    await fs.writeFile(tmpFile, payload, 'utf8');
    await fs.rename(tmpFile, DATA_FILE);
    return JSON.parse(payload);
  };

  writeQueue = writeQueue.then(run, run);
  return writeQueue;
}

function sanitizeAIPrefs(prefs) {
  if (!prefs || typeof prefs !== 'object') {
    return { provider: 'backend', endpoint: '', model: '' };
  }
  // Explicitly strip apiKey so secrets are NEVER persisted to disk
  const allowed = ['backend', 'ollama', 'nvidia', 'openai', 'openrouter', 'custom'];
  const provider = allowed.includes(prefs.provider) ? prefs.provider : 'backend';
  return {
    provider,
    endpoint: typeof prefs.endpoint === 'string' ? prefs.endpoint : '',
    model: typeof prefs.model === 'string' ? prefs.model : '',
  };
}

const app = express();
app.use(express.json({ limit: '15mb' }));

// Health & server capability check (never returns API key!)
app.get('/api/health', async (_req, res) => {
  const store = await readStore();
  const ai = getServerAIConfig();
  res.json({
    ok: true,
    storage: 'disk-json',
    dataFile: path.relative(ROOT_DIR, DATA_FILE).replace(/\\/g, '/'),
    connectionsCount: store.connections.length,
    hasResume: Boolean(store.resume),
    updatedAt: store.updatedAt,
    ai: {
      configured: ai.configured,
      provider: ai.provider,
      model: ai.model,
      requiresKey: ai.requiresKey,
    },
  });
});

// Load complete state from disk
app.get('/api/state', async (_req, res) => {
  const state = await readStore();
  res.json(state);
});

// Save complete or partial state to disk
app.put('/api/state', async (req, res) => {
  try {
    const current = await readStore();
    const body = req.body || {};
    const saved = await writeStore({
      connections: Array.isArray(body.connections) ? body.connections : current.connections,
      resume: body.resume !== undefined ? body.resume : current.resume,
      aiPrefs: body.aiPrefs !== undefined ? body.aiPrefs : current.aiPrefs,
      darkMode: body.darkMode !== undefined ? Boolean(body.darkMode) : current.darkMode,
    });
    res.json({ ok: true, updatedAt: saved.updatedAt, connectionsCount: saved.connections.length });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to save state to disk.' });
  }
});

// Save connections only
app.put('/api/connections', async (req, res) => {
  try {
    if (!Array.isArray(req.body?.connections)) {
      return res.status(400).json({ error: 'connections must be an array.' });
    }
    const current = await readStore();
    const saved = await writeStore({
      ...current,
      connections: req.body.connections,
    });
    res.json({ ok: true, updatedAt: saved.updatedAt, count: saved.connections.length });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to save connections.' });
  }
});

// Save resume only
app.put('/api/resume', async (req, res) => {
  try {
    const current = await readStore();
    const saved = await writeStore({
      ...current,
      resume: req.body?.resume ?? null,
    });
    res.json({ ok: true, updatedAt: saved.updatedAt });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to save resume.' });
  }
});

// Save non-secret preferences only
app.put('/api/preferences', async (req, res) => {
  try {
    const current = await readStore();
    const saved = await writeStore({
      ...current,
      aiPrefs: req.body?.aiPrefs !== undefined ? req.body.aiPrefs : current.aiPrefs,
      darkMode: req.body?.darkMode !== undefined ? Boolean(req.body.darkMode) : current.darkMode,
    });
    res.json({ ok: true, updatedAt: saved.updatedAt });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to save preferences.' });
  }
});

// Clear all disk state
app.delete('/api/state', async (_req, res) => {
  try {
    await writeStore(EMPTY_STATE());
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to clear local store.' });
  }
});

// Server-side AI Proxy (avoids CORS and keeps .env API key out of the browser)
app.post('/api/ai/enhance', async (req, res) => {
  const { connection, resume, templateId, channel, override } = req.body || {};

  if (!connection || !connection.fullName) {
    return res.status(400).json({ error: 'Missing recipient connection details.' });
  }

  const serverCfg = getServerAIConfig();
  const useOverride = override && typeof override === 'object' && (override.endpoint || override.apiKey);

  const provider = useOverride && override.provider ? String(override.provider) : serverCfg.provider;
  const endpoint = normalizeChatEndpoint((useOverride && override.endpoint) || serverCfg.endpoint || '');
  const model = String((useOverride && override.model) || serverCfg.model || '').trim();
  const apiKey = String((useOverride && override.apiKey) || serverCfg.apiKey || '').trim();

  if (!endpoint) {
    return res.status(400).json({
      error: 'AI endpoint is not configured. Set AI_PROVIDER / AI_API_KEY in .env or configure a session endpoint in AI & Settings.',
    });
  }

  const preset = PROVIDER_DEFAULTS[provider];
  if (preset && preset.requiresKey && !apiKey) {
    return res.status(400).json({
      error: `Missing API key for "${provider}". Set AI_API_KEY in .env and restart the server (or paste a session-only key in AI & Settings).`,
    });
  }

  const isEmail = channel === 'email' || templateId === 'email_referral';
  const lengthHint =
    templateId === 'linkedin_short'
      ? 'Keep it under 80 words, crisp and conversational.'
      : isEmail
      ? 'Keep it under 160 words with a clear, compelling subject line.'
      : 'Keep it under 110 words, warm, respectful, and specific.';

  const systemPrompt = `You write genuine, concise, non-salesy job referral outreach messages.
Return ONLY valid JSON with keys: "subject" (string, empty for LinkedIn DM) and "body" (string).
The JSON must be complete and valid — do not truncate or cut off mid-sentence.
Do NOT invent fake shared experiences, fake job IDs, or fake claims about the recipient actively hiring.
If a detail is missing, write naturally without it rather than fabricating.
${lengthHint}`;

  const userPrompt = `Draft a personalized ${isEmail ? 'email' : 'LinkedIn DM'} (${templateId || 'linkedin_referral'}) asking for a referral or guidance on relevant openings.

Write a warm, specific, low-pressure message that references the recipient's actual role and company. Keep it human and conversational — avoid buzzwords, hype, and overly formal language. Do not claim the recipient is hiring unless stated.

RECIPIENT:
- Name: ${connection.fullName}
- Role: ${connection.position || 'Unknown'}
- Company: ${connection.company || 'Unknown'}
- Target Job (optional): ${connection.targetJobTitle || 'General relevant openings'}
- Job Link (optional): ${connection.targetJobLink || 'None'}

CANDIDATE (ME):
- Name: ${resume?.candidateName || 'Candidate'}
- Target Role: ${resume?.targetRole || 'Not specified'}
- Years Experience: ${resume?.yearsExperience || 'Not specified'}
- Recent Company: ${resume?.recentCompany || 'Not specified'}
- Top Skills: ${Array.isArray(resume?.skills) ? resume.skills.slice(0, 8).join(', ') : 'Not specified'}
- Brief Summary: ${resume?.summary ? String(resume.summary).slice(0, 320) : 'Not specified'}`;

  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: model || undefined,
        temperature: 0.6,
        max_tokens: 1200,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => '');
      return res.status(502).json({
        error: `Upstream AI error (${upstream.status}): ${errText.slice(0, 220) || upstream.statusText}`,
      });
    }

    const data = await upstream.json();
    const content = data?.choices?.[0]?.message?.content || data?.message?.content || '';

    if (!String(content).trim()) {
      return res.status(502).json({ error: 'AI returned an empty response.' });
    }

    const jsonMatch = String(content).match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        if (typeof parsed.body === 'string' && parsed.body.trim()) {
          return res.json({
            subject: isEmail ? String(parsed.subject || '').trim() : '',
            body: parsed.body.trim(),
            provider,
            model,
          });
        }
      } catch {
        // Fall through to plain text response
      }
    }

    return res.json({
      subject: isEmail
        ? `Referral Inquiry — ${connection.targetJobTitle || resume?.targetRole || 'Opportunity'} at ${connection.company || 'your team'}`
        : '',
      body: String(content).trim(),
      provider,
      model,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return res.status(504).json({ error: 'Upstream AI request timed out after 45s.' });
    }
    return res.status(502).json({
      error: `Could not reach AI endpoint (${endpoint}): ${err.message}`,
    });
  } finally {
    clearTimeout(timeout);
  }
});

// Serve production frontend build when dist/ exists
if (fsSync.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, HOST, () => {
  const ai = getServerAIConfig();
  console.log(`\n[ReferralPulse Server] Running at http://${HOST}:${PORT}`);
  console.log(`[Storage] Local disk DB: ${DATA_FILE}`);
  console.log(
    `[AI Proxy] Provider: ${ai.provider} | Model: ${ai.model || '(unset)'} | Configured: ${ai.configured ? 'YES' : 'NO (set .env or use local templates)'}\n`
  );
});
