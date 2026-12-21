import React from 'react';
import {
  Users,
  Briefcase,
  Mail,
  Send,
  MessageSquare,
  Award,
  Upload,
  ArrowRight,
  Clock,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { ActiveTab, Connection, ResumeProfile, ROLE_META, STATUS_META } from '../types';
import { isHiringRelevantCategory } from '../utils/roleMatcher';

interface OverviewViewProps {
  connections: Connection[];
  resume: ResumeProfile | null;
  onNavigate: (tab: ActiveTab) => void;
  onOpenConnection: (conn: Connection) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  connections,
  resume,
  onNavigate,
  onOpenConnection,
}) => {
  const hiringConnections = connections.filter((c) => isHiringRelevantCategory(c.roleCategory));
  const taCount = connections.filter((c) => c.roleCategory === 'talent_acquisition').length;
  const recruiterCount = connections.filter((c) => c.roleCategory === 'recruiter').length;
  const hrCount = connections.filter((c) => c.roleCategory === 'hr_people').length;
  const withEmailCount = hiringConnections.filter((c) => Boolean(c.email)).length;

  const sentCount = connections.filter((c) =>
    ['sent', 'replied', 'referral_received', 'interview'].includes(c.status)
  ).length;
  const repliedCount = connections.filter((c) =>
    ['replied', 'referral_received', 'interview'].includes(c.status)
  ).length;
  const referralCount = connections.filter((c) =>
    ['referral_received', 'interview'].includes(c.status)
  ).length;

  const today = new Date().toISOString().slice(0, 10);
  const dueFollowUps = connections
    .filter(
      (c) =>
        c.followUpDate &&
        c.followUpDate <= today &&
        !['referral_received', 'interview', 'ignored'].includes(c.status)
    )
    .sort((a, b) => (a.followUpDate || '').localeCompare(b.followUpDate || ''));

  const topMatches = hiringConnections
    .filter((c) => c.status === 'to_contact' || c.status === 'drafted')
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 5);

  if (connections.length === 0) {
    return (
      <div className="space-y-5">
        <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 p-6 sm:p-8 text-white shadow-xl shadow-indigo-900/15">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur-sm mb-4">
            <ShieldCheck className="w-3.5 h-3.5" />
            100% Local &amp; Private • No Login Required
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Find the right hiring contacts inside your LinkedIn network
          </h1>
          <p className="mt-3 text-indigo-100 text-sm sm:text-base max-w-2xl leading-relaxed">
            Upload your LinkedIn <code className="bg-white/15 px-1.5 py-0.5 rounded text-xs">Connections.csv</code> and resume. ReferralPulse highlights Talent Acquisition, Recruiters, and HR roles, surfaces any shared emails, drafts personalized referral messages, and tracks every message you send—right in your browser.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white text-indigo-700 font-semibold px-5 py-3 text-sm hover:bg-indigo-50 transition active:scale-[0.99] shadow-sm cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Upload LinkedIn CSV &amp; Resume
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              step: '1',
              title: 'Upload CSV & Resume',
              desc: 'Drop your LinkedIn Connections.csv export plus your PDF, DOCX, or TXT resume. Parsed entirely in your browser.',
            },
            {
              step: '2',
              title: 'Spot TA, Recruiter & HR',
              desc: 'Automatically classifies Talent Acquisition, Senior/Tech Recruiters, HRBP, People Ops, and optional Hiring Managers.',
            },
            {
              step: '3',
              title: 'Personalize & Track',
              desc: 'Use smart local templates (or optional AI) to draft LinkedIn DMs & emails, then log exact sent messages and follow-ups.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs"
            >
              <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-bold text-sm flex items-center justify-center mb-3">
                {item.step}
              </div>
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 p-4 flex gap-3">
          <Info className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-200 space-y-1">
            <p className="font-semibold">Good to know about LinkedIn data exports</p>
            <p className="text-amber-800/90 dark:text-amber-200/85">
              LinkedIn’s <code className="font-mono text-xs">Connections.csv</code> shows each connection’s job title and company—not live job postings—and only includes an email address if that person chose to share it. Outreach is sent manually via copy, <code className="font-mono text-xs">mailto:</code>, and LinkedIn links to keep your account safe.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dashboard
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            {resume
              ? `Matching for ${resume.targetRole || 'your profile'} (${resume.candidateName || resume.fileName})`
              : 'Tip: Upload your resume to unlock personalized messages & better match scores.'}
          </p>
        </div>
        <div className="flex gap-2">
          {!resume && (
            <button
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 transition cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Add Resume
            </button>
          )}
          <button
            onClick={() => onNavigate('connections')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 transition cursor-pointer"
          >
            Browse Matches
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Hiring / HR Roles</span>
            <Briefcase className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {hiringConnections.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            of {connections.length} total connections
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Shared Emails</span>
            <Mail className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {withEmailCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            among TA / Recruiter / HR
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Messages Sent</span>
            <Send className="w-4 h-4 text-blue-500" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {sentCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <MessageSquare className="w-3 h-3" /> {repliedCount} replied
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Referrals / Int.</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {referralCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            active pipeline wins
          </p>
        </div>
      </div>

      {/* Role breakdown pills */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
          <Users className="w-4 h-4 text-indigo-500" />
          Hiring Role Breakdown
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'Talent Acquisition', count: taCount, cls: 'bg-indigo-50 border-indigo-200 text-indigo-900 dark:bg-indigo-500/10 dark:border-indigo-500/25 dark:text-indigo-200', desc: 'TA Partners, Specialists, Leads' },
            { label: 'Recruiters & Staffing', count: recruiterCount, cls: 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-500/10 dark:border-emerald-500/25 dark:text-emerald-200', desc: 'Senior, Tech, IT, Agency & Sourcers' },
            { label: 'HR & People Ops', count: hrCount, cls: 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/25 dark:text-amber-200', desc: 'HRBP, HR Managers, People Culture' },
          ].map((b) => (
            <button
              key={b.label}
              onClick={() => onNavigate('connections')}
              className={`text-left rounded-xl border p-3.5 transition hover:shadow-xs cursor-pointer ${b.cls}`}
            >
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide opacity-80">
                  {b.label}
                </span>
                <span className="text-xl font-bold">{b.count}</span>
              </div>
              <p className="text-xs opacity-75 mt-1">{b.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Two-column lower section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Priority Matches */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Top Connections to Ask Next
            </h2>
            <button
              onClick={() => onNavigate('connections')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          {topMatches.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              All hiring connections have already been contacted or processed!
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {topMatches.map((c) => (
                <button
                  key={c.id}
                  onClick={() => onOpenConnection(c)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 -mx-2 px-2 rounded-xl transition cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                        {c.fullName}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${ROLE_META[c.roleCategory].badgeClass}`}
                      >
                        {ROLE_META[c.roleCategory].shortLabel}
                      </span>
                      {c.email && (
                        <Mail className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
                      {c.position} {c.company ? `• ${c.company}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15 px-2 py-1 rounded-lg">
                      {c.matchScore}%
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Due Follow-Ups */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-rose-500" />
              Follow-Ups Due ({dueFollowUps.length})
            </h2>
            <button
              onClick={() => onNavigate('tracker')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Open tracker
            </button>
          </div>

          {dueFollowUps.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No overdue follow-ups today. Set follow-up dates when logging outreach to stay on top of replies!
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {dueFollowUps.slice(0, 5).map((c) => {
                const overdue = c.followUpDate && c.followUpDate < today;
                return (
                  <button
                    key={c.id}
                    onClick={() => onOpenConnection(c)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 -mx-2 px-2 rounded-xl transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                        {c.fullName}{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          • {c.company}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {c.notes || `${c.messages.length} message(s) logged`}
                      </p>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                          overdue
                            ? 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-500/30'
                            : 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/30'
                        }`}
                      >
                        {overdue ? 'Overdue' : 'Due Today'} ({c.followUpDate})
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded border ${STATUS_META[c.status].badgeClass}`}
                      >
                        {STATUS_META[c.status].label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
