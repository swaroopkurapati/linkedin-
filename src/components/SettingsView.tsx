import React, { useRef, useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  Download,
  Upload,
  Trash2,
  Moon,
  Sun,
  KeyRound,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { AIConfig, BackendHealth, Connection, ResumeProfile } from '../types';
import { AI_PROVIDER_PRESETS } from '../utils/aiEnhancer';
import { exportConnectionsCsv, exportJsonBackup } from '../utils/storage';

interface SettingsViewProps {
  aiConfig: AIConfig;
  onAIConfigChange: (next: AIConfig) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  connections: Connection[];
  resume: ResumeProfile | null;
  storageMode: 'backend' | 'indexeddb';
  backendHealth: BackendHealth | null;
  onRefreshBackend: () => void;
  onImportBackup: (connections: Connection[], resume: ResumeProfile | null) => void;
  onClearAll: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  aiConfig,
  onAIConfigChange,
  darkMode,
  onToggleDarkMode,
  connections,
  resume,
  storageMode,
  backendHealth,
  onRefreshBackend,
  onImportBackup,
  onClearAll,
}) => {
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const preset = AI_PROVIDER_PRESETS[aiConfig.provider];

  const handleProviderChange = (provider: AIConfig['provider']) => {
    const p = AI_PROVIDER_PRESETS[provider];
    onAIConfigChange({
      ...aiConfig,
      provider,
      endpoint: p.endpoint,
      model: p.model,
    });
  };

  const handleBackupImport = async (file?: File | null) => {
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed.connections)) {
        throw new Error('Invalid backup file format.');
      }
      onImportBackup(parsed.connections, parsed.resume || null);
      setStatusMessage(`Restored ${parsed.connections.length} connections from backup.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to import JSON backup.');
    } finally {
      if (backupInputRef.current) backupInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI &amp; Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Smart local templates work offline with zero setup. Configure optional AI enhancement or back up your data here.
        </p>
      </div>

      {statusMessage && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 p-3 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Hybrid AI Settings */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white text-base">
                Optional “Enhance with AI” (Hybrid Mode)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Leave blank to stick strictly to offline smart local templates.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200/80 dark:border-indigo-500/25 p-3 text-xs text-indigo-900 dark:text-indigo-200 space-y-1.5">
          <div className="flex gap-2">
            <KeyRound className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong>Security guarantee:</strong> Cloud API keys placed in server <code className="font-mono">.env</code> never touch the browser. Any key pasted below stays strictly in RAM (session-only) and is <strong>never saved</strong> to disk or IndexedDB.
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-indigo-200/60 dark:border-indigo-500/20 text-[11px]">
            <span>
              Backend AI Proxy:{' '}
              {backendHealth ? (
                <strong className={backendHealth.ai.configured ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}>
                  Online • {backendHealth.ai.provider} ({backendHealth.ai.model || 'unset'}) —{' '}
                  {backendHealth.ai.configured ? 'Ready' : 'Needs AI_API_KEY in .env'}
                </strong>
              ) : (
                <strong className="text-slate-600 dark:text-slate-300">Offline (browser fallback)</strong>
              )}
            </span>
            <button
              type="button"
              onClick={onRefreshBackend}
              className="underline font-semibold cursor-pointer"
            >
              Recheck
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block sm:col-span-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              AI Provider Preset
            </span>
            <select
              value={aiConfig.provider}
              onChange={(e) => handleProviderChange(e.target.value as AIConfig['provider'])}
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {(Object.keys(AI_PROVIDER_PRESETS) as AIConfig['provider'][]).map((key) => (
                <option key={key} value={key}>
                  {AI_PROVIDER_PRESETS[key].label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{preset.note}</p>
          </label>

          {aiConfig.provider === 'backend' ? (
            <div className="sm:col-span-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3 text-xs text-slate-600 dark:text-slate-300">
              Endpoint, model, and API key are managed by your local server’s <code className="font-mono">.env</code> file (copy <code className="font-mono">.env.example</code> to <code className="font-mono">.env</code> and restart <code className="font-mono">npm run dev</code>). Or switch the preset above to paste a session-only key for this browser tab.
            </div>
          ) : (
            <>
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Endpoint URL (OpenAI-compatible)
                </span>
                <input
                  type="url"
                  value={aiConfig.endpoint}
                  onChange={(e) => onAIConfigChange({ ...aiConfig, endpoint: e.target.value })}
                  placeholder="http://localhost:11434/v1/chat/completions"
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Model Name
                </span>
                <input
                  type="text"
                  value={aiConfig.model}
                  onChange={(e) => onAIConfigChange({ ...aiConfig, model: e.target.value })}
                  placeholder="e.g., llama3.2 or gpt-4o-mini"
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </label>

              <label className="block sm:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    API Key {preset.requiresKey ? '(Session-Only)' : '(Optional for local endpoints)'}
                  </span>
                  {aiConfig.apiKey && (
                    <button
                      type="button"
                      onClick={() => onAIConfigChange({ ...aiConfig, apiKey: '' })}
                      className="text-[11px] text-rose-500 hover:underline cursor-pointer"
                    >
                      Clear key
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  autoComplete="off"
                  value={aiConfig.apiKey}
                  onChange={(e) => onAIConfigChange({ ...aiConfig, apiKey: e.target.value })}
                  placeholder={preset.requiresKey ? 'Paste key for this session only' : 'Leave empty for Ollama'}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </label>
            </>
          )}
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          When you click <strong>Enhance with AI</strong>, only the selected recipient’s name/role/company and your concise profile summary/skills are sent—never your full LinkedIn CSV or email address.
        </p>
      </div>

      {/* Appearance */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base">
            Theme
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Switch between light and dark mode.
          </p>
        </div>
        <button
          onClick={onToggleDarkMode}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
          {darkMode ? 'Light Mode' : 'Dark Mode'}
        </button>
      </div>

      {/* Backup & Export */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-emerald-500" />
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-white text-base">
              Local Storage, Export &amp; Backup
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {storageMode === 'backend' && backendHealth
                ? `${connections.length} connections saved to local disk (${backendHealth.dataFile}) + browser cache.`
                : `${connections.length} connections stored in IndexedDB on this browser (${resume ? 'resume loaded' : 'no resume'}).`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            disabled={connections.length === 0}
            onClick={() =>
              exportConnectionsCsv(
                connections,
                `linkedin-connections-scored-${new Date().toISOString().slice(0, 10)}.csv`
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export All CSV
          </button>

          <button
            disabled={connections.length === 0}
            onClick={() =>
              exportConnectionsCsv(
                connections.filter((c) => c.messages.length > 0 || c.status !== 'to_contact'),
                `referral-outreach-tracker-${new Date().toISOString().slice(0, 10)}.csv`
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Tracker CSV
          </button>

          <button
            onClick={() => exportJsonBackup(connections, resume)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/10 px-3 py-2.5 text-xs font-semibold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Backup JSON
          </button>

          <button
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Restore JSON
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => handleBackupImport(e.target.files?.[0])}
          />
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Clear all locally stored connections, resume profile, and sent message history.
          </p>
          {!confirmClear ? (
            <button
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 px-3.5 py-2 text-xs font-semibold transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Local Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                  setStatusMessage('All local data has been cleared.');
                }}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                Confirm Delete
              </button>
              <button
                onClick={() => setConfirmClear(false)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
