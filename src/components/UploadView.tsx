import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Trash2,
  Plus,
  X,
} from 'lucide-react';
import { Connection, ResumeProfile } from '../types';
import { parseLinkedInCsv } from '../utils/linkedinParser';
import { parseResumeFile } from '../utils/resumeParser';

interface UploadViewProps {
  connections: Connection[];
  resume: ResumeProfile | null;
  onConnectionsImported: (connections: Connection[], warnings: string[]) => void;
  onResumeUpdated: (resume: ResumeProfile | null) => void;
  onGoToMatches: () => void;
}

export const UploadView: React.FC<UploadViewProps> = ({
  connections,
  resume,
  onConnectionsImported,
  onResumeUpdated,
  onGoToMatches,
}) => {
  const csvInputRef = useRef<HTMLInputElement>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);

  const [csvBusy, setCsvBusy] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvSuccess, setCsvSuccess] = useState<string | null>(null);
  const [csvWarnings, setCsvWarnings] = useState<string[]>([]);

  const [resumeBusy, setResumeBusy] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [resumeSuccess, setResumeSuccess] = useState<string | null>(null);

  const [showExportGuide, setShowExportGuide] = useState(false);
  const [newSkill, setNewSkill] = useState('');
  const [newTargetCompany, setNewTargetCompany] = useState('');

  const handleCsvFile = async (file?: File | null) => {
    if (!file) return;
    setCsvBusy(true);
    setCsvError(null);
    setCsvSuccess(null);
    setCsvWarnings([]);

    try {
      // Build lookup map to preserve any existing outreach history on re-import
      const existingMap = new Map<string, Connection>();
      connections.forEach((c) => {
        const key = (c.linkedinUrl || `${c.fullName}|${c.company}|${c.position}`).toLowerCase();
        existingMap.set(key, c);
      });

      const result = await parseLinkedInCsv(file, resume, existingMap);
      onConnectionsImported(result.connections, result.warnings);
      setCsvWarnings(result.warnings);
      setCsvSuccess(
        `Imported ${result.totalRows} connections — found ${result.hiringRoleCount} Talent Acquisition / Recruiter / HR contacts (${result.withEmailCount} with shared emails).`
      );
    } catch (err) {
      setCsvError(err instanceof Error ? err.message : 'Failed to parse CSV file.');
    } finally {
      setCsvBusy(false);
      if (csvInputRef.current) csvInputRef.current.value = '';
    }
  };

  const handleResumeFile = async (file?: File | null) => {
    if (!file) return;
    setResumeBusy(true);
    setResumeError(null);
    setResumeSuccess(null);

    try {
      const parsed = await parseResumeFile(file, resume || undefined);
      onResumeUpdated(parsed);
      setResumeSuccess(
        `Parsed "${file.name}" — extracted ${parsed.skills.length} skill(s)${
          parsed.targetRole ? ` and role "${parsed.targetRole}"` : ''
        }. Review and tweak details below.`
      );
    } catch (err) {
      setResumeError(err instanceof Error ? err.message : 'Failed to read resume file.');
    } finally {
      setResumeBusy(false);
      if (resumeInputRef.current) resumeInputRef.current.value = '';
    }
  };

  const updateField = <K extends keyof ResumeProfile>(key: K, value: ResumeProfile[K]) => {
    const base: ResumeProfile = resume || {
      fileName: 'Manual Profile',
      uploadedAt: new Date().toISOString(),
      rawText: '',
      candidateName: '',
      candidateEmail: '',
      candidatePhone: '',
      candidateLinkedIn: '',
      targetRole: '',
      targetCompanies: [],
      yearsExperience: '',
      skills: [],
      summary: '',
      recentCompany: '',
    };
    onResumeUpdated({ ...base, [key]: value });
  };

  const addSkill = () => {
    const s = newSkill.trim();
    if (!s) return;
    const current = resume?.skills || [];
    if (!current.some((x) => x.toLowerCase() === s.toLowerCase())) {
      updateField('skills', [...current, s]);
    }
    setNewSkill('');
  };

  const addTargetCompany = () => {
    const c = newTargetCompany.trim();
    if (!c) return;
    const current = resume?.targetCompanies || [];
    if (!current.some((x) => x.toLowerCase() === c.toLowerCase())) {
      updateField('targetCompanies', [...current, c]);
    }
    setNewTargetCompany('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Upload Data
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Both files are parsed 100% inside your browser and saved only on this device.
        </p>
      </div>

      {/* Upload cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. LinkedIn Connections CSV */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base">
                  1. LinkedIn Connections.csv
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {connections.length > 0
                    ? `${connections.length} connections currently loaded`
                    : 'Not uploaded yet'}
                </p>
              </div>
            </div>
            {connections.length > 0 && (
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            )}
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleCsvFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => csvInputRef.current?.click()}
            className="mt-1 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-400 bg-slate-50 dark:bg-slate-800/40 p-6 text-center cursor-pointer transition"
          >
            <Upload className="w-6 h-6 mx-auto text-indigo-500 mb-2" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              {csvBusy ? 'Parsing Connections.csv…' : 'Tap to choose or drop Connections.csv'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Automatically skips LinkedIn’s intro notes &amp; preserves your sent message history on re-upload.
            </p>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => handleCsvFile(e.target.files?.[0])}
            />
          </div>

          {csvError && (
            <div className="mt-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 p-3 text-xs text-rose-700 dark:text-rose-200 flex gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{csvError}</span>
            </div>
          )}

          {csvSuccess && (
            <div className="mt-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-3 text-xs text-emerald-800 dark:text-emerald-200 space-y-2">
              <div className="flex gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{csvSuccess}</span>
              </div>
              <button
                onClick={onGoToMatches}
                className="font-semibold underline text-emerald-900 dark:text-emerald-100 cursor-pointer"
              >
                View matched hiring contacts →
              </button>
            </div>
          )}

          {csvWarnings.length > 0 && (
            <div className="mt-2 space-y-1">
              {csvWarnings.map((w, i) => (
                <p key={i} className="text-[11px] text-amber-700 dark:text-amber-300">
                  • {w}
                </p>
              ))}
            </div>
          )}

          {/* Accordion guide */}
          <button
            type="button"
            onClick={() => setShowExportGuide((v) => !v)}
            className="mt-4 flex items-center justify-between text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            <span>How do I export Connections.csv from LinkedIn?</span>
            {showExportGuide ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showExportGuide && (
            <ol className="mt-2.5 text-xs text-slate-600 dark:text-slate-400 space-y-1.5 list-decimal list-inside bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 border border-slate-200 dark:border-slate-700">
              <li>Open LinkedIn → click your profile picture (<strong>Me</strong>) → <strong>Settings &amp; Privacy</strong>.</li>
              <li>Go to <strong>Data privacy</strong> → <strong>Get a copy of your data</strong>.</li>
              <li>Choose <strong>Want something in particular?</strong> and tick <strong>Connections</strong>.</li>
              <li>Click <strong>Request archive</strong>. LinkedIn emails you a ZIP in ~10 minutes.</li>
              <li>Unzip it and upload <strong>Connections.csv</strong> here.</li>
            </ol>
          )}
        </div>

        {/* 2. Resume Upload */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base">
                  2. Your Resume (PDF / DOCX / TXT)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {resume ? `Loaded: ${resume.fileName}` : 'Optional but recommended for personalization'}
                </p>
              </div>
            </div>
            {resume && (
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                <button
                  onClick={() => onResumeUpdated(null)}
                  title="Remove resume"
                  className="text-slate-400 hover:text-rose-500 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleResumeFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => resumeInputRef.current?.click()}
            className="mt-1 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-400 bg-slate-50 dark:bg-slate-800/40 p-6 text-center cursor-pointer transition"
          >
            <Upload className="w-6 h-6 mx-auto text-emerald-500 mb-2" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              {resumeBusy ? 'Reading resume…' : 'Tap to choose or drop Resume'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Supports .pdf, .docx, .txt, and .md. Automatically extracts skills, role &amp; experience.
            </p>
            <input
              ref={resumeInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              className="hidden"
              onChange={(e) => handleResumeFile(e.target.files?.[0])}
            />
          </div>

          {resumeError && (
            <div className="mt-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 p-3 text-xs text-rose-700 dark:text-rose-200 flex gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{resumeError}</span>
            </div>
          )}

          {resumeSuccess && (
            <div className="mt-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{resumeSuccess}</span>
            </div>
          )}
        </div>
      </div>

      {/* Editable Profile Card (used for templates, AI enhancement & match scoring) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <div className="mb-4">
          <h2 className="font-semibold text-slate-900 dark:text-white text-base">
            Your Candidate Profile (for Personalization &amp; Scoring)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Auto-filled from your resume—feel free to tweak anything. Changes instantly update match scores and message drafts.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Your Name</span>
            <input
              type="text"
              value={resume?.candidateName || ''}
              onChange={(e) => updateField('candidateName', e.target.value)}
              placeholder="e.g., Alex Rivera"
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Target Role</span>
            <input
              type="text"
              value={resume?.targetRole || ''}
              onChange={(e) => updateField('targetRole', e.target.value)}
              placeholder="e.g., Senior Full-Stack Engineer"
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Years of Experience</span>
            <input
              type="text"
              value={resume?.yearsExperience || ''}
              onChange={(e) => updateField('yearsExperience', e.target.value)}
              placeholder="e.g., 4+ years"
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Current / Recent Company</span>
            <input
              type="text"
              value={resume?.recentCompany || ''}
              onChange={(e) => updateField('recentCompany', e.target.value)}
              placeholder="Boosts alumni matches"
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Your Email</span>
            <input
              type="email"
              value={resume?.candidateEmail || ''}
              onChange={(e) => updateField('candidateEmail', e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Your LinkedIn URL</span>
            <input
              type="url"
              value={resume?.candidateLinkedIn || ''}
              onChange={(e) => updateField('candidateLinkedIn', e.target.value)}
              placeholder="https://linkedin.com/in/..."
              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>
        </div>

        {/* Summary */}
        <label className="block mt-4">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Short Resume Highlight / Summary
          </span>
          <textarea
            rows={2}
            value={resume?.summary || ''}
            onChange={(e) => updateField('summary', e.target.value)}
            placeholder="1–2 lines describing your strongest impact or background..."
            className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </label>

        {/* Skills & Target Companies */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
          <div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Top Skills
            </span>
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                placeholder="Add skill (e.g., React, SQL)"
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={addSkill}
                className="rounded-xl bg-slate-900 dark:bg-slate-700 text-white px-3 py-1.5 text-sm font-medium hover:opacity-90 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {(resume?.skills || []).map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-500/30 px-2.5 py-0.5 text-xs font-medium"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        'skills',
                        (resume?.skills || []).filter((x) => x !== skill)
                      )
                    }
                    className="hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Target Companies (Boosts Match Score +22)
            </span>
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                value={newTargetCompany}
                onChange={(e) => setNewTargetCompany(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTargetCompany())}
                placeholder="Add company (e.g., Stripe, Google)"
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={addTargetCompany}
                className="rounded-xl bg-slate-900 dark:bg-slate-700 text-white px-3 py-1.5 text-sm font-medium hover:opacity-90 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {(resume?.targetCompanies || []).map((company) => (
                <span
                  key={company}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/30 px-2.5 py-0.5 text-xs font-medium"
                >
                  {company}
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        'targetCompanies',
                        (resume?.targetCompanies || []).filter((x) => x !== company)
                      )
                    }
                    className="hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
