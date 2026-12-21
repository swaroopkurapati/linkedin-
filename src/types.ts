export type RoleCategory =
  | 'talent_acquisition'
  | 'recruiter'
  | 'hr_people'
  | 'hiring_manager'
  | 'other';

export type OutreachStatus =
  | 'to_contact'
  | 'drafted'
  | 'sent'
  | 'replied'
  | 'referral_received'
  | 'interview'
  | 'ignored';

export type MessageChannel = 'linkedin' | 'email' | 'other';

export type TemplateId =
  | 'linkedin_short'
  | 'linkedin_referral'
  | 'email_referral'
  | 'followup';

export interface SentMessage {
  id: string;
  channel: MessageChannel;
  subject?: string;
  body: string;
  sentAt: string; // ISO string
  source: 'template' | 'ai' | 'custom';
}

export interface Connection {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  linkedinUrl: string;
  email: string;
  company: string;
  position: string;
  connectedOn: string;
  roleCategory: RoleCategory;
  matchedKeywords: string[];
  matchScore: number; // 0-100
  matchReasons: string[];
  status: OutreachStatus;
  draftChannel: MessageChannel;
  draftSubject: string;
  draftBody: string;
  messages: SentMessage[];
  lastSentAt?: string;
  repliedAt?: string;
  followUpDate?: string; // YYYY-MM-DD
  notes: string;
  targetJobTitle?: string;
  targetJobLink?: string;
}

export interface ResumeProfile {
  fileName: string;
  uploadedAt: string;
  rawText: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string;
  candidateLinkedIn: string;
  targetRole: string;
  targetCompanies: string[];
  yearsExperience: string;
  skills: string[];
  summary: string;
  recentCompany: string;
}

export interface AIConfig {
  provider: 'backend' | 'ollama' | 'openai' | 'nvidia' | 'openrouter' | 'custom';
  endpoint: string;
  model: string;
  // Session-only API key: NEVER written to IndexedDB, localStorage, or disk DB
  apiKey: string;
}

export interface BackendHealth {
  ok: boolean;
  storage: string;
  dataFile: string;
  connectionsCount: number;
  hasResume: boolean;
  updatedAt: string | null;
  ai: {
    configured: boolean;
    provider: string;
    model: string;
    requiresKey: boolean;
  };
}

export type ActiveTab = 'overview' | 'connections' | 'tracker' | 'upload' | 'settings';

export const ROLE_META: Record<
  RoleCategory,
  { label: string; shortLabel: string; description: string; badgeClass: string; priority: number }
> = {
  talent_acquisition: {
    label: 'Talent Acquisition',
    shortLabel: 'TA',
    description: 'Talent Acquisition Partners, Specialists, Leads & Managers',
    badgeClass:
      'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-500/30',
    priority: 1,
  },
  recruiter: {
    label: 'Recruiter & Staffing',
    shortLabel: 'Recruiter',
    description: 'Technical, Senior, Corporate, Agency Recruiters & Sourcers',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/30',
    priority: 2,
  },
  hr_people: {
    label: 'HR & People Ops',
    shortLabel: 'HR / People',
    description: 'Human Resources, HRBP, People Operations & Culture roles',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/30',
    priority: 3,
  },
  hiring_manager: {
    label: 'Hiring / Team Lead',
    shortLabel: 'Manager / Lead',
    description: 'Engineering/Product Managers, Heads & Directors who may hire',
    badgeClass:
      'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-500/30',
    priority: 4,
  },
  other: {
    label: 'Other Role',
    shortLabel: 'Other',
    description: 'Non-recruiting connection (can still be asked for referrals)',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700/60 dark:text-slate-300 dark:border-slate-600',
    priority: 5,
  },
};

export const STATUS_META: Record<
  OutreachStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  to_contact: {
    label: 'To Contact',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700/60 dark:text-slate-200 dark:border-slate-600',
    dotClass: 'bg-slate-400',
  },
  drafted: {
    label: 'Drafted',
    badgeClass:
      'bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-500/20 dark:text-violet-200 dark:border-violet-500/30',
    dotClass: 'bg-violet-500',
  },
  sent: {
    label: 'Sent',
    badgeClass:
      'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-500/30',
    dotClass: 'bg-blue-500',
  },
  replied: {
    label: 'Replied',
    badgeClass:
      'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-500/20 dark:text-cyan-200 dark:border-cyan-500/30',
    dotClass: 'bg-cyan-500',
  },
  referral_received: {
    label: 'Referral Received',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/30',
    dotClass: 'bg-emerald-500',
  },
  interview: {
    label: 'Interview',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/30',
    dotClass: 'bg-amber-500',
  },
  ignored: {
    label: 'Ignored',
    badgeClass:
      'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-500/30',
    dotClass: 'bg-rose-400',
  },
};

export const STATUS_ORDER: OutreachStatus[] = [
  'to_contact',
  'drafted',
  'sent',
  'replied',
  'referral_received',
  'interview',
  'ignored',
];
