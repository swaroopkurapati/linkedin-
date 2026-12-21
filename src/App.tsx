import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  CheckSquare,
  Upload,
  Settings,
  ShieldCheck,
  Sparkles,
  Moon,
  Sun,
} from 'lucide-react';
import {
  ActiveTab,
  AIConfig,
  BackendHealth,
  Connection,
  OutreachStatus,
  ResumeProfile,
} from './types';
import {
  checkBackendHealth,
  clearAllLocalData,
  clearBackendState,
  hydrateAppState,
  saveAIPrefs,
  saveConnections,
  saveDarkMode,
  saveResume,
  syncConnectionsToBackend,
  syncPreferencesToBackend,
  syncResumeToBackend,
} from './utils/storage';
import { DEFAULT_AI_CONFIG } from './utils/aiEnhancer';
import { classifyRole, isHiringRelevantCategory, scoreConnectionAgainstResume } from './utils/roleMatcher';
import { OverviewView } from './components/OverviewView';
import { ConnectionsView } from './components/ConnectionsView';
import { TrackerView } from './components/TrackerView';
import { UploadView } from './components/UploadView';
import { SettingsView } from './components/SettingsView';
import { OutreachDrawer } from './components/OutreachDrawer';

export function App() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [connections, setConnections] = useState<Connection[]>([]);
  const [resume, setResume] = useState<ResumeProfile | null>(null);
  const [aiConfig, setAIConfig] = useState<AIConfig>(DEFAULT_AI_CONFIG);
  const [darkMode, setDarkMode] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<'backend' | 'indexeddb'>('indexeddb');
  const [backendHealth, setBackendHealth] = useState<BackendHealth | null>(null);

  // Hydrate from local Express disk DB first (auto-migrating IndexedDB if needed), else IndexedDB fallback
  useEffect(() => {
    (async () => {
      try {
        const state = await hydrateAppState();
        setConnections(state.connections);
        setResume(state.resume);
        setAIConfig({ ...state.aiPrefs, apiKey: '' });
        setDarkMode(state.darkMode);
        setBackendHealth(state.backendHealth);
        setStorageMode(state.storageMode);
      } finally {
        setHydrated(true);
      }
    })();
  }, []);

  const refreshBackendStatus = async () => {
    const health = await checkBackendHealth();
    setBackendHealth(health);
    setStorageMode(health ? 'backend' : 'indexeddb');
  };

  // Apply dark class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    if (hydrated) {
      saveDarkMode(darkMode).catch(() => {});
      if (storageMode === 'backend') {
        syncPreferencesToBackend(aiConfig, darkMode).catch(() => {});
      }
    }
  }, [darkMode, hydrated]);

  // Persist connections & resume to local disk DB (when online) + IndexedDB cache
  useEffect(() => {
    if (!hydrated) return;
    saveConnections(connections).catch(() => {});
    if (storageMode === 'backend') {
      syncConnectionsToBackend(connections).catch(() => {});
    }
  }, [connections, hydrated, storageMode]);

  useEffect(() => {
    if (!hydrated) return;
    saveResume(resume).catch(() => {});
    if (storageMode === 'backend') {
      syncResumeToBackend(resume).catch(() => {});
    }
  }, [resume, hydrated, storageMode]);

  useEffect(() => {
    if (!hydrated) return;
    saveAIPrefs(aiConfig).catch(() => {});
    if (storageMode === 'backend') {
      syncPreferencesToBackend(aiConfig, darkMode).catch(() => {});
    }
  }, [aiConfig.provider, aiConfig.endpoint, aiConfig.model, hydrated, storageMode]);

  const selectedConnection = useMemo(
    () => connections.find((c) => c.id === selectedId) || null,
    [connections, selectedId]
  );

  const hiringCount = useMemo(
    () => connections.filter((c) => isHiringRelevantCategory(c.roleCategory)).length,
    [connections]
  );

  const trackedCount = useMemo(
    () => connections.filter((c) => c.status !== 'to_contact' || c.messages.length > 0).length,
    [connections]
  );

  const handleConnectionsImported = (next: Connection[]) => {
    setConnections(next);
  };

  const handleResumeUpdated = (nextResume: ResumeProfile | null) => {
    setResume(nextResume);
    // Re-score all connections against updated resume profile
    setConnections((prev) =>
      prev
        .map((c) => {
          const { category, matchedKeywords, baseScore } = classifyRole(c.position, c.company);
          const { score, reasons } = scoreConnectionAgainstResume(
            {
              position: c.position,
              company: c.company,
              email: c.email,
              roleCategory: category,
              matchedKeywords,
            },
            nextResume,
            baseScore
          );
          return {
            ...c,
            roleCategory: category,
            matchedKeywords,
            matchScore: score,
            matchReasons: reasons,
          };
        })
        .sort((a, b) => b.matchScore - a.matchScore)
    );
  };

  const handleUpdateConnection = (updated: Connection) => {
    setConnections((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleStatusChange = (connId: string, status: OutreachStatus) => {
    setConnections((prev) => prev.map((c) => (c.id === connId ? { ...c, status } : c)));
  };

  const handleImportBackup = (nextConns: Connection[], nextResume: ResumeProfile | null) => {
    setConnections(nextConns);
    setResume(nextResume);
  };

  const handleClearAll = async () => {
    await clearAllLocalData();
    if (storageMode === 'backend') {
      await clearBackendState();
    }
    setConnections([]);
    setResume(null);
    setSelectedId(null);
    setAIConfig(DEFAULT_AI_CONFIG);
  };

  const navItems: {
    id: ActiveTab;
    label: string;
    shortLabel: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'overview', label: 'Overview', shortLabel: 'Home', icon: LayoutDashboard },
    {
      id: 'connections',
      label: 'Connections',
      shortLabel: 'Matches',
      icon: Users,
      badge: hiringCount > 0 ? hiringCount : undefined,
    },
    {
      id: 'tracker',
      label: 'Tracker',
      shortLabel: 'Tracker',
      icon: CheckSquare,
      badge: trackedCount > 0 ? trackedCount : undefined,
    },
    { id: 'upload', label: 'Upload Data', shortLabel: 'Upload', icon: Upload },
    { id: 'settings', label: 'AI & Settings', shortLabel: 'Settings', icon: Settings },
  ];

  if (!hydrated) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-sm">
        Loading local workspace…
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-68 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shrink-0 sticky top-0 h-dvh">
        <div className="px-5 py-5 flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-white leading-tight">ReferralPulse</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Local Referral CRM</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 rounded-xl px-3 py-2 border border-emerald-200/70 dark:border-emerald-500/20">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {storageMode === 'backend'
                ? 'Saved to local disk DB (API active)'
                : 'Saved in browser (IndexedDB)'}
            </span>
          </div>
          <button
            onClick={() => setDarkMode((v) => !v)}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
            {darkMode ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top header */}
        <header className="md:hidden sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="font-bold text-slate-900 dark:text-white text-sm">
              ReferralPulse
            </span>
          </div>
          <button
            onClick={() => setDarkMode((v) => !v)}
            aria-label="Toggle theme"
            className="rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 md:pb-8">
          {activeTab === 'overview' && (
            <OverviewView
              connections={connections}
              resume={resume}
              onNavigate={setActiveTab}
              onOpenConnection={(c) => setSelectedId(c.id)}
            />
          )}

          {activeTab === 'connections' && (
            <ConnectionsView
              connections={connections}
              onOpenConnection={(c) => setSelectedId(c.id)}
              onGoToUpload={() => setActiveTab('upload')}
            />
          )}

          {activeTab === 'tracker' && (
            <TrackerView
              connections={connections}
              onOpenConnection={(c) => setSelectedId(c.id)}
              onStatusChange={handleStatusChange}
            />
          )}

          {activeTab === 'upload' && (
            <UploadView
              connections={connections}
              resume={resume}
              onConnectionsImported={handleConnectionsImported}
              onResumeUpdated={handleResumeUpdated}
              onGoToMatches={() => setActiveTab('connections')}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              aiConfig={aiConfig}
              onAIConfigChange={setAIConfig}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((v) => !v)}
              connections={connections}
              resume={resume}
              storageMode={storageMode}
              backendHealth={backendHealth}
              onRefreshBackend={refreshBackendStatus}
              onImportBackup={handleImportBackup}
              onClearAll={handleClearAll}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 pt-2 pb-safe">
        <div className="grid grid-cols-5 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-semibold transition cursor-pointer ${
                  active
                    ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-500/10'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.shortLabel}</span>
                {item.badge !== undefined && (
                  <span className="absolute top-0.5 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Outreach Composer & Tracking Drawer */}
      {selectedConnection && (
        <OutreachDrawer
          connection={selectedConnection}
          resume={resume}
          aiConfig={aiConfig}
          backendOnline={storageMode === 'backend'}
          onClose={() => setSelectedId(null)}
          onUpdate={handleUpdateConnection}
          onOpenSettings={() => setActiveTab('settings')}
        />
      )}
    </div>
  );
}

export default App;
