import { get, set, del } from 'idb-keyval';
import {
  AIConfig,
  BackendHealth,
  Connection,
  ResumeProfile,
  ROLE_META,
  STATUS_META,
} from '../types';
import { DEFAULT_AI_CONFIG } from './aiEnhancer';

const KEYS = {
  connections: 'rp_connections_v1',
  resume: 'rp_resume_v1',
  aiPrefs: 'rp_ai_prefs_v1', // Never stores apiKey!
  darkMode: 'rp_dark_mode_v1',
};

export interface PersistedAIPrefs {
  provider: AIConfig['provider'];
  endpoint: string;
  model: string;
}

export interface HydratedState {
  connections: Connection[];
  resume: ResumeProfile | null;
  aiPrefs: PersistedAIPrefs;
  darkMode: boolean;
  backendHealth: BackendHealth | null;
  storageMode: 'backend' | 'indexeddb';
}

export async function checkBackendHealth(): Promise<BackendHealth | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch('/api/health', { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as BackendHealth;
    return data && data.ok ? data : null;
  } catch {
    return null;
  }
}

export async function hydrateAppState(): Promise<HydratedState> {
  const [idbConns, idbResume, idbAIPrefs, idbDark, health] = await Promise.all([
    loadConnections(),
    loadResume(),
    loadAIPrefs(),
    loadDarkMode(),
    checkBackendHealth(),
  ]);

  if (health) {
    try {
      const res = await fetch('/api/state');
      if (res.ok) {
        const disk = await res.json();
        const diskConns: Connection[] = Array.isArray(disk.connections) ? disk.connections : [];
        const diskResume: ResumeProfile | null = disk.resume ?? null;

        return {
          connections: diskConns,
          resume: diskResume,
          aiPrefs: disk.aiPrefs || idbAIPrefs,
          darkMode: typeof disk.darkMode === 'boolean' ? disk.darkMode : idbDark,
          backendHealth: health,
          storageMode: 'backend',
        };
      }
    } catch {
      // Fallback to IndexedDB below
    }
  }

  return {
    connections: idbConns,
    resume: idbResume,
    aiPrefs: idbAIPrefs,
    darkMode: idbDark,
    backendHealth: null,
    storageMode: 'indexeddb',
  };
}

export async function saveFullStateToBackend(payload: {
  connections: Connection[];
  resume: ResumeProfile | null;
  aiPrefs: PersistedAIPrefs;
  darkMode: boolean;
}): Promise<boolean> {
  try {
    const res = await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncConnectionsToBackend(connections: Connection[]): Promise<boolean> {
  try {
    const res = await fetch('/api/connections', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connections }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncResumeToBackend(resume: ResumeProfile | null): Promise<boolean> {
  try {
    const res = await fetch('/api/resume', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resume }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncPreferencesToBackend(
  config: AIConfig,
  darkMode: boolean
): Promise<boolean> {
  try {
    const res = await fetch('/api/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        aiPrefs: {
          provider: config.provider,
          endpoint: config.endpoint,
          model: config.model,
        },
        darkMode,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function clearBackendState(): Promise<boolean> {
  try {
    const res = await fetch('/api/state', { method: 'DELETE' });
    return res.ok;
  } catch {
    return false;
  }
}

export async function loadConnections(): Promise<Connection[]> {
  return (await get<Connection[]>(KEYS.connections)) || [];
}

export async function saveConnections(connections: Connection[]): Promise<void> {
  await set(KEYS.connections, connections);
}

export async function loadResume(): Promise<ResumeProfile | null> {
  return (await get<ResumeProfile | null>(KEYS.resume)) || null;
}

export async function saveResume(resume: ResumeProfile | null): Promise<void> {
  if (resume) {
    await set(KEYS.resume, resume);
  } else {
    await del(KEYS.resume);
  }
}

export async function loadAIPrefs(): Promise<PersistedAIPrefs> {
  const saved = await get<PersistedAIPrefs>(KEYS.aiPrefs);
  return (
    saved || {
      provider: DEFAULT_AI_CONFIG.provider,
      endpoint: DEFAULT_AI_CONFIG.endpoint,
      model: DEFAULT_AI_CONFIG.model,
    }
  );
}

export async function saveAIPrefs(config: AIConfig): Promise<void> {
  // Explicitly strip apiKey so it is NEVER written to IndexedDB
  await set(KEYS.aiPrefs, {
    provider: config.provider,
    endpoint: config.endpoint,
    model: config.model,
  });
}

export async function loadDarkMode(): Promise<boolean> {
  const saved = await get<boolean>(KEYS.darkMode);
  return Boolean(saved);
}

export async function saveDarkMode(enabled: boolean): Promise<void> {
  await set(KEYS.darkMode, enabled);
}

export async function clearAllLocalData(): Promise<void> {
  await Promise.all([del(KEYS.connections), del(KEYS.resume), del(KEYS.aiPrefs)]);
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportConnectionsCsv(connections: Connection[], filename: string): void {
  const headers = [
    'Name',
    'Company',
    'Position',
    'Role Category',
    'Match Score',
    'Email',
    'LinkedIn URL',
    'Connected On',
    'Status',
    'Messages Sent Count',
    'Last Sent At',
    'Last Channel',
    'Last Message Sent',
    'Follow-Up Date',
    'Notes',
  ];

  const rows = connections.map((c) => {
    const lastMsg = c.messages[c.messages.length - 1];
    return [
      c.fullName,
      c.company,
      c.position,
      ROLE_META[c.roleCategory].label,
      c.matchScore,
      c.email,
      c.linkedinUrl,
      c.connectedOn,
      STATUS_META[c.status].label,
      c.messages.length,
      c.lastSentAt || '',
      lastMsg?.channel || '',
      lastMsg ? `${lastMsg.subject ? `[${lastMsg.subject}] ` : ''}${lastMsg.body}` : c.draftBody,
      c.followUpDate || '',
      c.notes,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  downloadTextFile(filename, csv, 'text/csv;charset=utf-8;');
}

export function exportJsonBackup(connections: Connection[], resume: ResumeProfile | null): void {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    resume,
    connections,
  };
  downloadTextFile(
    `referral-pulse-backup-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    'application/json'
  );
}
