import React, { useMemo, useState } from 'react';
import {
  Search,
  Mail,
  ExternalLink,
  Copy,
  Check,
  Send,
  Filter,
  Download,
  Clock,
  Upload,
} from 'lucide-react';
import { Connection, RoleCategory, ROLE_META, STATUS_META } from '../types';
import { isHiringRelevantCategory } from '../utils/roleMatcher';
import { exportConnectionsCsv } from '../utils/storage';

type RoleFilter = 'hiring_all' | RoleCategory | 'all';
type SortOption = 'score' | 'name' | 'company' | 'email';

interface ConnectionsViewProps {
  connections: Connection[];
  onOpenConnection: (conn: Connection) => void;
  onGoToUpload: () => void;
}

export const ConnectionsView: React.FC<ConnectionsViewProps> = ({
  connections,
  onOpenConnection,
  onGoToUpload,
}) => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('hiring_all');
  const [onlyWithEmail, setOnlyWithEmail] = useState(false);
  const [onlyNotContacted, setOnlyNotContacted] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('score');
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(40);

  const counts = useMemo(() => {
    return {
      hiring_all: connections.filter((c) => isHiringRelevantCategory(c.roleCategory)).length,
      talent_acquisition: connections.filter((c) => c.roleCategory === 'talent_acquisition').length,
      recruiter: connections.filter((c) => c.roleCategory === 'recruiter').length,
      hr_people: connections.filter((c) => c.roleCategory === 'hr_people').length,
      hiring_manager: connections.filter((c) => c.roleCategory === 'hiring_manager').length,
      all: connections.length,
    };
  }, [connections]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = connections.filter((c) => {
      if (roleFilter === 'hiring_all' && !isHiringRelevantCategory(c.roleCategory)) {
        return false;
      } else if (roleFilter !== 'hiring_all' && roleFilter !== 'all' && c.roleCategory !== roleFilter) {
        return false;
      }

      if (onlyWithEmail && !c.email) return false;
      if (onlyNotContacted && c.status !== 'to_contact') return false;

      if (q) {
        const hay = `${c.fullName} ${c.company} ${c.position} ${c.email} ${c.matchedKeywords.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.fullName.localeCompare(b.fullName);
      if (sortBy === 'company') return (a.company || 'zzz').localeCompare(b.company || 'zzz');
      if (sortBy === 'email') {
        if (Boolean(b.email) !== Boolean(a.email)) return b.email ? 1 : -1;
        return b.matchScore - a.matchScore;
      }
      return b.matchScore - a.matchScore;
    });
  }, [connections, search, roleFilter, onlyWithEmail, onlyNotContacted, sortBy]);

  const copyEmail = async (e: React.MouseEvent, c: Connection) => {
    e.stopPropagation();
    if (!c.email) return;
    try {
      await navigator.clipboard.writeText(c.email);
      setCopiedEmailId(c.id);
      setTimeout(() => setCopiedEmailId(null), 1600);
    } catch {
      // Fallback ignored
    }
  };

  if (connections.length === 0) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
        <Filter className="w-8 h-8 text-indigo-500 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          No LinkedIn connections loaded yet
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
          Upload your LinkedIn <code className="font-mono text-xs">Connections.csv</code> file to automatically discover Talent Acquisition, Recruiters, and HR contacts.
        </p>
        <button
          onClick={onGoToUpload}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2.5 transition cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          Go to Upload
        </button>
      </div>
    );
  }

  const pills: { id: RoleFilter; label: string; count: number }[] = [
    { id: 'hiring_all', label: 'Hiring / HR (All)', count: counts.hiring_all },
    { id: 'talent_acquisition', label: 'Talent Acquisition', count: counts.talent_acquisition },
    { id: 'recruiter', label: 'Recruiters', count: counts.recruiter },
    { id: 'hr_people', label: 'HR & People', count: counts.hr_people },
    { id: 'hiring_manager', label: 'Managers / Leads', count: counts.hiring_manager },
    { id: 'all', label: 'All Connections', count: counts.all },
  ];

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Hiring Connections
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Showing {filtered.length} contact{filtered.length === 1 ? '' : 's'} — tap any card to draft a personalized referral message &amp; track outreach.
          </p>
        </div>
        <button
          disabled={filtered.length === 0}
          onClick={() =>
            exportConnectionsCsv(
              filtered,
              `linkedin-hiring-matches-${new Date().toISOString().slice(0, 10)}.csv`
            )
          }
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export Filtered CSV
        </button>
      </div>

      {/* Role filter pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {pills.map((p) => {
          const active = roleFilter === p.id;
          return (
            <button
              key={p.id}
              onClick={() => {
                setRoleFilter(p.id);
                setVisibleLimit(40);
              }}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
              }`}
            >
              <span>{p.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                {p.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + quick filters */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 flex flex-col md:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, company, title, or email…"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setOnlyWithEmail((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              onlyWithEmail
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-500/20 dark:border-emerald-500/40 dark:text-emerald-200'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            Has Email
          </button>

          <button
            onClick={() => setOnlyNotContacted((v) => !v)}
            className={`rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
              onlyNotContacted
                ? 'bg-indigo-50 border-indigo-300 text-indigo-800 dark:bg-indigo-500/20 dark:border-indigo-500/40 dark:text-indigo-200'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            Not Contacted
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="score">Sort: Best Match</option>
            <option value="email">Sort: Has Email First</option>
            <option value="company">Sort: Company A–Z</option>
            <option value="name">Sort: Name A–Z</option>
          </select>
        </div>
      </div>

      {/* Results list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No connections match your current filters.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setOnlyWithEmail(false);
              setOnlyNotContacted(false);
              setRoleFilter('all');
            }}
            className="mt-3 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            Reset filters &amp; show all connections
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {filtered.slice(0, visibleLimit).map((c) => {
            const roleMeta = ROLE_META[c.roleCategory];
            const statusMeta = STATUS_META[c.status];
            const isOverdue =
              c.followUpDate &&
              c.followUpDate <= today &&
              !['referral_received', 'interview', 'ignored'].includes(c.status);

            return (
              <div
                key={c.id}
                onClick={() => onOpenConnection(c)}
                className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/60 p-4 shadow-xs hover:shadow-md transition cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-slate-900 dark:text-white text-base truncate">
                          {c.fullName}
                        </h3>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${roleMeta.badgeClass}`}
                        >
                          {roleMeta.shortLabel}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 mt-0.5 line-clamp-2">
                        {c.position || 'No title listed'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {c.company || 'Company not listed'}
                        {c.connectedOn ? ` • Connected ${c.connectedOn}` : ''}
                      </p>
                    </div>

                    <div className="shrink-0 flex flex-col items-end gap-1.5">
                      <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 px-2 py-0.5 rounded-lg">
                        {c.matchScore}%
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                  </div>

                  {/* Email availability */}
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    {c.email ? (
                      <button
                        type="button"
                        onClick={(e) => copyEmail(e, c)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200 px-2 py-1 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition cursor-pointer max-w-full"
                      >
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate font-medium">{c.email}</span>
                        {copiedEmailId === c.id ? (
                          <Check className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3 shrink-0 opacity-70" />
                        )}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500">
                        <Mail className="w-3 h-3" />
                        Email not shared in export (use LinkedIn DM)
                      </span>
                    )}

                    {isOverdue && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-2 py-0.5 rounded-full">
                        <Clock className="w-3 h-3" />
                        Follow-up due
                      </span>
                    )}
                  </div>

                  {/* Match reasons */}
                  {c.matchReasons.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {c.matchReasons.slice(0, 3).map((r) => (
                        <span
                          key={r}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer actions */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    {c.messages.length > 0 ? (
                      <span className="font-medium text-blue-600 dark:text-blue-400">
                        {c.messages.length} sent
                      </span>
                    ) : (
                      <span>Not sent yet</span>
                    )}
                    {c.linkedinUrl && (
                      <a
                        href={c.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                      >
                        LinkedIn
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 group-hover:bg-indigo-700 text-white text-xs font-semibold px-3 py-1.5 transition">
                    <Send className="w-3.5 h-3.5" />
                    {c.messages.length > 0 ? 'Track / Follow Up' : 'Ask Referral'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filtered.length > visibleLimit && (
        <div className="text-center pt-2">
          <button
            onClick={() => setVisibleLimit((v) => v + 40)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            Load more ({filtered.length - visibleLimit} remaining)
          </button>
        </div>
      )}
    </div>
  );
};
