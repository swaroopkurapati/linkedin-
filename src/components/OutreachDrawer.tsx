import React, { useEffect, useState } from 'react';
import {
  X,
  Mail,
  ExternalLink,
  Copy,
  Check,
  Sparkles,
  Send,
  Save,
  Trash2,
  AlertCircle,
  Loader2,
  Clock,
} from 'lucide-react';
import {
  AIConfig,
  Connection,
  MessageChannel,
  OutreachStatus,
  ResumeProfile,
  ROLE_META,
  SentMessage,
  STATUS_META,
  STATUS_ORDER,
  TemplateId,
} from '../types';
import {
  buildMailtoHref,
  generateDraftFromTemplate,
  TEMPLATE_OPTIONS,
} from '../utils/templates';
import { enhanceMessageWithAI } from '../utils/aiEnhancer';

interface OutreachDrawerProps {
  connection: Connection;
  resume: ResumeProfile | null;
  aiConfig: AIConfig;
  backendOnline: boolean;
  onClose: () => void;
  onUpdate: (updated: Connection) => void;
  onOpenSettings: () => void;
}

export const OutreachDrawer: React.FC<OutreachDrawerProps> = ({
  connection,
  resume,
  aiConfig,
  backendOnline,
  onClose,
  onUpdate,
  onOpenSettings,
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>(
    connection.messages.length > 0
      ? 'followup'
      : connection.email
      ? 'email_referral'
      : 'linkedin_referral'
  );
  const [channel, setChannel] = useState<MessageChannel>(
    connection.draftChannel || (connection.email ? 'email' : 'linkedin')
  );
  const [subject, setSubject] = useState(connection.draftSubject || '');
  const [body, setBody] = useState(connection.draftBody || '');
  const [draftSource, setDraftSource] = useState<'template' | 'ai' | 'custom'>('template');
  const [targetJobTitle, setTargetJobTitle] = useState(connection.targetJobTitle || '');
  const [targetJobLink, setTargetJobLink] = useState(connection.targetJobLink || '');
  const [notes, setNotes] = useState(connection.notes || '');
  const [followUpDate, setFollowUpDate] = useState(connection.followUpDate || '');
  const [status, setStatus] = useState<OutreachStatus>(connection.status);

  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Sync draft when opening a new connection
  useEffect(() => {
    const defaultTpl: TemplateId =
      connection.messages.length > 0
        ? 'followup'
        : connection.email
        ? 'email_referral'
        : 'linkedin_referral';

    setSelectedTemplate(defaultTpl);
    setTargetJobTitle(connection.targetJobTitle || '');
    setTargetJobLink(connection.targetJobLink || '');
    setNotes(connection.notes || '');
    setFollowUpDate(connection.followUpDate || '');
    setStatus(connection.status);
    setAiError(null);
    setSavedNotice(null);

    if (connection.draftBody) {
      setChannel(connection.draftChannel || (connection.email ? 'email' : 'linkedin'));
      setSubject(connection.draftSubject || '');
      setBody(connection.draftBody);
      setDraftSource('custom');
    } else {
      const gen = generateDraftFromTemplate(defaultTpl, connection, resume);
      setChannel(gen.channel);
      setSubject(gen.subject);
      setBody(gen.body);
      setDraftSource('template');
    }
  }, [connection.id]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const applyTemplate = (tplId: TemplateId) => {
    setSelectedTemplate(tplId);
    setAiError(null);
    const enriched: Connection = {
      ...connection,
      targetJobTitle,
      targetJobLink,
    };
    const gen = generateDraftFromTemplate(tplId, enriched, resume);
    setChannel(gen.channel);
    setSubject(gen.subject);
    setBody(gen.body);
    setDraftSource('template');
  };

  const handleEnhanceWithAI = async () => {
    setAiBusy(true);
    setAiError(null);
    try {
      const result = await enhanceMessageWithAI({
        config: aiConfig,
        conn: { ...connection, targetJobTitle, targetJobLink },
        resume,
        templateId: selectedTemplate,
        channel,
        backendOnline,
      });
      if (channel === 'email') setSubject(result.subject);
      setBody(result.body);
      setDraftSource('ai');
      flashNotice('Enhanced with AI! Review before sending.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI enhancement failed.';
      const isEmptyResponse = /empty/i.test(message);
      if (isEmptyResponse) {
        // Fall back to the local template draft instead of blocking the user.
        const enriched: Connection = { ...connection, targetJobTitle, targetJobLink };
        const gen = generateDraftFromTemplate(selectedTemplate, enriched, resume);
        setChannel(gen.channel);
        if (channel === 'email') setSubject(gen.subject);
        setBody(gen.body);
        setDraftSource('template');
        flashNotice('AI returned empty — using local template.');
      } else {
        setAiError(message);
      }
    } finally {
      setAiBusy(false);
    }
  };

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2400);
  };

  const persistUpdates = (overrides?: Partial<Connection>) => {
    const updated: Connection = {
      ...connection,
      status,
      draftChannel: channel,
      draftSubject: subject,
      draftBody: body,
      targetJobTitle,
      targetJobLink,
      notes,
      followUpDate: followUpDate || undefined,
      ...overrides,
    };
    onUpdate(updated);
  };

  const handleSaveDraft = () => {
    const nextStatus: OutreachStatus = status === 'to_contact' ? 'drafted' : status;
    setStatus(nextStatus);
    persistUpdates({ status: nextStatus });
    flashNotice('Draft & details saved locally.');
  };

  const handleMarkSent = () => {
    if (!body.trim()) return;
    const newMsg: SentMessage = {
      id: `msg_${Date.now()}`,
      channel,
      subject: channel === 'email' ? subject.trim() || undefined : undefined,
      body: body.trim(),
      sentAt: new Date().toISOString(),
      source: draftSource,
    };
    const nextMessages = [...connection.messages, newMsg];
    const nextStatus: OutreachStatus =
      status === 'to_contact' || status === 'drafted' ? 'sent' : status;

    // Auto-suggest follow-up 5 days later if none set
    const nextFollowUp =
      followUpDate || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

    setStatus(nextStatus);
    setFollowUpDate(nextFollowUp);
    persistUpdates({
      status: nextStatus,
      messages: nextMessages,
      lastSentAt: newMsg.sentAt,
      followUpDate: nextFollowUp,
      draftBody: '',
      draftSubject: '',
    });
    flashNotice('Logged as sent! Follow-up scheduled.');
  };

  const handleDeleteMessage = (msgId: string) => {
    const remaining = connection.messages.filter((m) => m.id !== msgId);
    persistUpdates({
      messages: remaining,
      lastSentAt: remaining.length > 0 ? remaining[remaining.length - 1].sentAt : undefined,
    });
  };

  const copyText = async (text: string, type: 'msg' | 'email') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'msg') {
        setCopiedMsg(true);
        setTimeout(() => setCopiedMsg(false), 1800);
      } else {
        setCopiedEmail(true);
        setTimeout(() => setCopiedEmail(false), 1800);
      }
    } catch {
      // Ignore clipboard failure
    }
  };

  const copyPastMessage = async (msg: SentMessage) => {
    const text = msg.subject ? `Subject: ${msg.subject}\n\n${msg.body}` : msg.body;
    await copyText(text, 'msg');
    flashNotice('Copied previous message.');
  };

  const roleMeta = ROLE_META[connection.roleCategory];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] transition-opacity"
      />

      {/* Drawer / Mobile bottom sheet */}
      <div className="relative z-10 w-full max-w-2xl h-full bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
        {/* Sticky header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                {connection.fullName}
              </h2>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${roleMeta.badgeClass}`}
              >
                {roleMeta.label}
              </span>
              <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                {connection.matchScore}% match
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              {connection.position || 'No position listed'}
              {connection.company ? ` at ${connection.company}` : ''}
            </p>
            <div className="flex items-center gap-3 flex-wrap mt-2 text-xs">
              {connection.email ? (
                <button
                  onClick={() => copyText(connection.email, 'email')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200 px-2.5 py-1 font-medium cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{connection.email}</span>
                  {copiedEmail ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3 h-3 opacity-70" />}
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">No email shared in export</span>
              )}
              {connection.linkedinUrl && (
                <a
                  href={connection.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                >
                  Open LinkedIn <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
          {savedNotice && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <Check className="w-4 h-4" />
              {savedNotice}
            </div>
          )}

          {/* Optional specific job context */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Specific Role (optional)
              </span>
              <input
                type="text"
                value={targetJobTitle}
                onChange={(e) => setTargetJobTitle(e.target.value)}
                placeholder={resume?.targetRole || 'e.g., Frontend Engineer II'}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Job Posting URL (optional)
              </span>
              <input
                type="url"
                value={targetJobLink}
                onChange={(e) => setTargetJobLink(e.target.value)}
                placeholder="https://careers.company.com/..."
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </label>
          </div>

          {/* Template picker + AI enhance */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Personalized Message Composer
              </span>
              <button
                type="button"
                disabled={aiBusy}
                onClick={handleEnhanceWithAI}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white px-3 py-1.5 text-xs font-semibold shadow-xs disabled:opacity-60 transition cursor-pointer"
              >
                {aiBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {aiBusy ? 'Enhancing…' : 'Enhance with AI'}
              </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {TEMPLATE_OPTIONS.map((tpl) => {
                const active = selectedTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl.id)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold border transition cursor-pointer ${
                      active
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    {tpl.shortLabel}
                  </button>
                );
              })}
            </div>

            {aiError && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p>{aiError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSettings();
                    }}
                    className="font-semibold underline cursor-pointer"
                  >
                    Configure AI &amp; Settings →
                  </button>
                </div>
              </div>
            )}

            {/* Channel switcher */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">Channel:</span>
              {(['linkedin', 'email', 'other'] as MessageChannel[]).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition cursor-pointer ${
                    channel === ch
                      ? 'bg-indigo-100 dark:bg-indigo-500/25 text-indigo-800 dark:text-indigo-200'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {ch === 'linkedin' ? 'LinkedIn DM' : ch}
                </button>
              ))}
              <span className="ml-auto text-[10px] uppercase tracking-wide font-semibold text-slate-400">
                Source: {draftSource}
              </span>
            </div>

            {channel === 'email' && (
              <input
                type="text"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setDraftSource('custom');
                }}
                placeholder="Email subject line"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            )}

            <textarea
              rows={8}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                setDraftSource('custom');
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-sm leading-relaxed text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            {/* Primary action bar */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  copyText(
                    channel === 'email' && subject ? `Subject: ${subject}\n\n${body}` : body,
                    'msg'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                {copiedMsg ? (
                  <Check className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                {copiedMsg ? 'Copied!' : 'Copy Message'}
              </button>

              {connection.email && (
                <a
                  href={buildMailtoHref(connection.email, subject, body)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition"
                >
                  <Mail className="w-4 h-4" />
                  Open Email App
                </a>
              )}

              <button
                type="button"
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 dark:border-violet-500/40 bg-violet-50 dark:bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-800 dark:text-violet-200 hover:bg-violet-100 transition cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Save Draft
              </button>

              <button
                type="button"
                onClick={handleMarkSent}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold shadow-xs transition cursor-pointer sm:ml-auto"
              >
                <Send className="w-4 h-4" />
                Mark as Sent &amp; Log
              </button>
            </div>
          </div>

          {/* Tracking status, notes & follow-up */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Tracking Status &amp; Follow-Up
            </h3>

            <div className="flex flex-wrap gap-1.5">
              {STATUS_ORDER.map((s) => {
                const active = status === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setStatus(s);
                      persistUpdates({ status: s });
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition cursor-pointer ${
                      active
                        ? 'ring-2 ring-indigo-500 ' + STATUS_META[s].badgeClass
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${STATUS_META[s].dotClass}`} />
                    {STATUS_META[s].label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  Follow-up Reminder Date
                </span>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => {
                    setFollowUpDate(e.target.value);
                    persistUpdates({ followUpDate: e.target.value || undefined });
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Private Notes
                </span>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  onBlur={() => persistUpdates()}
                  placeholder="e.g., Replied saying send resume for Req #1234..."
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </label>
            </div>
          </div>

          {/* Sent Messages History */}
          <div className="space-y-2.5 pb-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Sent Message History ({connection.messages.length})
            </h3>
            {connection.messages.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                No messages logged yet. After you copy/send your message above, click “Mark as Sent &amp; Log” to keep an exact record here.
              </p>
            ) : (
              <div className="space-y-2.5">
                {[...connection.messages].reverse().map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold capitalize text-indigo-600 dark:text-indigo-400">
                          {m.channel === 'linkedin' ? 'LinkedIn DM' : m.channel}
                        </span>
                        <span className="text-slate-400">•</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {new Date(m.sentAt).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span className="rounded px-1.5 py-0.5 text-[10px] bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 capitalize">
                          {m.source}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => copyPastMessage(m)}
                          title="Copy message"
                          className="p-1 text-slate-400 hover:text-indigo-500 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(m.id)}
                          title="Delete log entry"
                          className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {m.subject && (
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Subject: {m.subject}
                      </p>
                    )}
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">
                      {m.body}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
