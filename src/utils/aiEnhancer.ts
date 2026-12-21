import { AIConfig, Connection, MessageChannel, ResumeProfile, TemplateId } from '../types';

export const AI_PROVIDER_PRESETS: Record<
  AIConfig['provider'],
  { label: string; endpoint: string; model: string; requiresKey: boolean; note: string }
> = {
  backend: {
    label: 'Local Backend Proxy (.env — Recommended)',
    endpoint: '/api/ai/enhance',
    model: '(uses server .env)',
    requiresKey: false,
    note: 'Calls your local Express server at /api/ai/enhance. API key stays safely in server .env — zero browser CORS issues.',
  },
  ollama: {
    label: 'Local Ollama (Free & Private)',
    endpoint: 'http://localhost:11434/v1/chat/completions',
    model: 'llama3.2',
    requiresKey: false,
    note: 'Runs 100% locally on your computer. Routed through /api/ai/enhance when backend is running to avoid CORS.',
  },
  nvidia: {
    label: 'NVIDIA Integrate (Nemotron)',
    endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions',
    model: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    requiresKey: true,
    note: 'Paste a session-only API key (never saved to disk), or configure AI_PROVIDER=nvidia in server .env.',
  },
  openai: {
    label: 'OpenAI API',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
    requiresKey: true,
    note: 'Paste a session-only API key (never saved to disk), or configure AI_PROVIDER=openai in server .env.',
  },
  openrouter: {
    label: 'OpenRouter',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    model: 'meta-llama/llama-3.3-70b-instruct',
    requiresKey: true,
    note: 'Supports many models. Key stays in RAM only (or set in server .env).',
  },
  custom: {
    label: 'Custom OpenAI-Compatible Endpoint',
    endpoint: '',
    model: '',
    requiresKey: false,
    note: 'Works with any local proxy or OpenAI-compatible server.',
  },
};

export const DEFAULT_AI_CONFIG: AIConfig = {
  provider: 'backend',
  endpoint: AI_PROVIDER_PRESETS.backend.endpoint,
  model: AI_PROVIDER_PRESETS.backend.model,
  apiKey: '',
};

export function normalizeChatEndpoint(raw: string): string {
  const cleaned = String(raw || '').trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  if (/\/v1$/i.test(cleaned)) {
    return `${cleaned}/chat/completions`;
  }
  return cleaned;
}

export async function enhanceMessageWithAI(params: {
  config: AIConfig;
  conn: Connection;
  resume: ResumeProfile | null;
  templateId: TemplateId;
  channel: MessageChannel;
  backendOnline: boolean;
}): Promise<{ subject: string; body: string }> {
  const { config, conn, resume, templateId, channel, backendOnline } = params;

  // Prefer server proxy whenever backend is online (avoids CORS & hides .env key)
  if (config.provider === 'backend' || backendOnline) {
    const payload =
      config.provider === 'backend'
        ? { connection: conn, resume, templateId, channel }
        : {
            connection: conn,
            resume,
            templateId,
            channel,
            override: {
              provider: config.provider,
              endpoint: config.endpoint,
              model: config.model,
              apiKey: config.apiKey,
            },
          };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 48000);
    try {
      const res = await fetch('/api/ai/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Backend AI error (${res.status}).`);
      }
      if (!data?.body || !String(data.body).trim()) {
        throw new Error('AI returned an empty message. You can continue using smart local templates.');
      }
      return {
        subject: String(data.subject || '').trim(),
        body: String(data.body).trim(),
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('AI request timed out. You can continue using smart local templates.');
      }
      if (config.provider === 'backend' && err instanceof TypeError) {
        throw new Error(
          'Local backend server is offline. Run "npm run dev" (or "npm start") or switch to Local Ollama / smart templates.'
        );
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }

  // Direct browser fallback when backend is offline
  const normalizedEndpoint = normalizeChatEndpoint(config.endpoint);
  if (!normalizedEndpoint) {
    throw new Error('Please enter an AI endpoint URL in AI & Settings.');
  }

  const preset = AI_PROVIDER_PRESETS[config.provider];
  if (preset.requiresKey && !config.apiKey.trim()) {
    throw new Error(`Please paste a session-only API key for ${preset.label} in AI & Settings.`);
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

  const userPrompt = `Draft a personalized ${isEmail ? 'email' : 'LinkedIn DM'} (${templateId}) asking for a referral or guidance on relevant openings.

Write a warm, specific, low-pressure message that references the recipient's actual role and company. Keep it human and conversational — avoid buzzwords, hype, and overly formal language. Do not claim the recipient is hiring unless stated.

RECIPIENT:
- Name: ${conn.fullName}
- Role: ${conn.position || 'Unknown'}
- Company: ${conn.company || 'Unknown'}
- Target Job (optional): ${conn.targetJobTitle || 'General relevant openings'}
- Job Link (optional): ${conn.targetJobLink || 'None'}

CANDIDATE (ME):
- Name: ${resume?.candidateName || 'Candidate'}
- Target Role: ${resume?.targetRole || 'Not specified'}
- Years Experience: ${resume?.yearsExperience || 'Not specified'}
- Recent Company: ${resume?.recentCompany || 'Not specified'}
- Top Skills: ${resume?.skills.slice(0, 8).join(', ') || 'Not specified'}
- Brief Summary: ${resume?.summary?.slice(0, 320) || 'Not specified'}`;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.apiKey.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35000);

  try {
    const res = await fetch(normalizedEndpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model.trim() || undefined,
        temperature: 0.6,
        max_tokens: 1000,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`AI request failed (${res.status}): ${errText.slice(0, 180) || res.statusText}`);
    }

    const data = await res.json();
    const content: string = data?.choices?.[0]?.message?.content || data?.message?.content || '';
    if (!content.trim()) {
      throw new Error('AI returned an empty response. Falling back to smart templates.');
    }

    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        if (typeof parsed.body === 'string' && parsed.body.trim()) {
          return {
            subject: isEmail ? String(parsed.subject || '').trim() : '',
            body: parsed.body.trim(),
          };
        }
      } catch {
        // Fall through
      }
    }

    return {
      subject: isEmail
        ? `Referral Inquiry — ${conn.targetJobTitle || resume?.targetRole || 'Opportunity'} at ${conn.company || 'your team'}`
        : '',
      body: content.trim(),
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('AI request timed out after 35s. You can continue using local templates.');
    }
    if (err instanceof TypeError) {
      throw new Error(
        'CORS blocked this browser request. Run the local backend ("npm run dev") to proxy through /api/ai/enhance!'
      );
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
