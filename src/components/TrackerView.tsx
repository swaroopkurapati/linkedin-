import React, { useMemo, useState } from 'react';
import {
  Download,
  Mail,
  MessageSquare,
  Clock,
  Send,
  ExternalLink,
} from 'lucide-react';
import {
  Connection,
  OutreachStatus,
  ROLE_META,
  STATUS_META,
  STATUS_ORDER,
} from '../types';
import { exportConnectionsCsv } from '../utils/storage';

interface TrackerViewProps {
  connections: Connection[];
  onOpenConnection: (conn: Connection) => void;
  onStatusChange: (connId: string, status: OutreachStatus) => void;
}

export const TrackerView: React.FC<TrackerViewProps> = ({
  connections,
  onOpenConnection,
  onStatusChange,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all_tracked' | OutreachStatus>('all_tracked');

  const trackedConnections = useMemo(
    () =>
      connections.filter(
        (c) => c.status !== 'to_contact' || c.messages.length > 0 || Boolean(c.draftBody) || Boolean(c.notes)
      ),
    [connections]
  );

  const counts = useMemo(() => {
    const map: Record<string, number> = { all_tracked: trackedConnections.length };
    for (const s of STATUS_ORDER) {
      map[s] = connections.filter((c) => c.status === s).length;
    }
    return map;
  }, [connections, trackedConnections]);

  const list = useMemo(() => {
    const base =
      statusFilter === 'all_tracked'
        ? trackedConnections
        : connections.filter((c) => c.status === statusFilter);

    return [...base].sort((a, b) => {
      const aTime = a.lastSentAt || a.followUpDate || '';
      const bTime = b.lastSentAt || b.followUpDate || '';
      return bTime.localeCompare(aTime);
    });
  }, [connections, trackedConnections, statusFilter]);

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Outreach Tracker
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Track every referral message you’ve drafted or sent, exact text, timestamps, replies, and follow-ups.
          </p>
        </div>

        <button
          disabled={trackedConnections.length === 0}
          onClick={() =>
            exportConnectionsCsv(
              trackedConnections,
              `referral-tracker-log-${new Date().toISOString().slice(0, 10)}.csv`
            )
          }
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs sm:text-sm font-semibold disabled:opacity-40 transition cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Export Tracker CSV
        </button>
      </div>

      {/* Status tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        <button
          onClick={() => setStatusFilter('all_tracked')}
          className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
            statusFilter === 'all_tracked'
              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
          }`}
        >
          <span>All Tracked</span>
          <span className="text-[10px] opacity-75">{counts.all_tracked}</span>
        </button>

        {STATUS_ORDER.filter((s) => s !== 'to_contact').map((s) => {
          const active = statusFilter === s;
          return (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${active ? 'bg-white' : STATUS_META[s].dotClass}`} />
              <span>{STATUS_META[s].label}</span>
              <span className="text-[10px] opacity-75">{counts[s]}</span>
            </button>
          );
        })}
      </div>

      {/* Tracker cards */}
      {list.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
          <Send className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Nothing tracked in this stage yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            Open any connection from Hiring Connections, personalize a referral message, and click <strong>Mark as Sent &amp; Log</strong> to keep a full history here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((c) => {
            const lastMsg = c.messages[c.messages.length - 1];
            const overdue =
              c.followUpDate &&
              c.followUpDate < today &&
              !['referral_received', 'interview', 'ignored'].includes(c.status);
            const dueToday =
              c.followUpDate === today &&
              !['referral_received', 'interview', 'ignored'].includes(c.status);

            return (
              <div
                key={c.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={() => onOpenConnection(c)}
                        className="font-bold text-base text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer"
                      >
                        {c.fullName}
                      </button>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${ROLE_META[c.roleCategory].badgeClass}`}
                      >
                        {ROLE_META[c.roleCategory].shortLabel}
                      </span>
                      {(overdue || dueToday) && (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            overdue
                              ? 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-500/30'
                              : 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/30'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          {overdue ? 'Overdue' : 'Due Today'} ({c.followUpDate})
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                      {c.position} {c.company ? `• ${c.company}` : ''}
                    </p>
                    <div className="flex items-center gap-3 flex-wrap mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {c.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3 h-3 text-emerald-500" />
                          {c.email}
                        </span>
                      )}
                      {c.linkedinUrl && (
                        <a
                          href={c.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          LinkedIn <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={c.status}
                      onChange={(e) => onStatusChange(c.id, e.target.value as OutreachStatus)}
                      className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${STATUS_META[c.status].badgeClass}`}
                    >
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_META[s].label}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => onOpenConnection(c)}
                      className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                    >
                      Open
                    </button>
                  </div>
                </div>

                {/* Exact sent message preview */}
                {lastMsg ? (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 capitalize">
                        <MessageSquare className="w-3 h-3 text-indigo-500" />
                        Last sent via {lastMsg.channel} ({lastMsg.source})
                      </span>
                      <span>
                        {new Date(lastMsg.sentAt).toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {c.messages.length > 1 ? ` • ${c.messages.length} total` : ''}
                      </span>
                    </div>
                    {lastMsg.subject && (
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                        Subject: {lastMsg.subject}
                      </p>
                    )}
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-3">
                      {lastMsg.body}
                    </p>
                  </div>
                ) : c.draftBody ? (
                  <div className="rounded-xl bg-violet-50/70 dark:bg-violet-500/10 border border-violet-200 dark:border-violet-500/25 p-3">
                    <p className="text-[11px] font-semibold text-violet-700 dark:text-violet-300 mb-1">
                      Saved Draft (not sent yet)
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-2">
                      {c.draftBody}
                    </p>
                  </div>
                ) : null}

                {c.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    <strong className="text-slate-700 dark:text-slate-300">Note:</strong> {c.notes}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
