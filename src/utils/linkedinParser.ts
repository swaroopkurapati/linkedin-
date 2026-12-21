import Papa from 'papaparse';
import { Connection } from '../types';
import { classifyRole, scoreConnectionAgainstResume } from './roleMatcher';
import { ResumeProfile } from '../types';

export interface ParseResult {
  connections: Connection[];
  totalRows: number;
  withEmailCount: number;
  hiringRoleCount: number;
  warnings: string[];
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function pickField(row: Record<string, string>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const target = normalizeHeader(cand);
    const matchKey = keys.find((k) => normalizeHeader(k) === target);
    if (matchKey && row[matchKey]) {
      return String(row[matchKey]).trim();
    }
  }
  return '';
}

function findHeaderLineIndex(rawCsv: string): number {
  const lines = rawCsv.split(/\r?\n/);
  for (let i = 0; i < Math.min(lines.length, 20); i++) {
    const line = lines[i].toLowerCase();
    // LinkedIn Connections.csv header always contains "first name" and "last name" (or "company"/"position")
    if (line.includes('first name') && line.includes('last name')) {
      return i;
    }
    if (line.includes('firstname') && line.includes('company')) {
      return i;
    }
    if (line.includes('name') && line.includes('position') && line.includes('company')) {
      return i;
    }
  }
  return 0;
}

function generateId(fullName: string, company: string, linkedinUrl: string, idx: number): string {
  const basis = (linkedinUrl || `${fullName}|${company}`).toLowerCase().trim();
  let hash = 0;
  for (let i = 0; i < basis.length; i++) {
    hash = (hash << 5) - hash + basis.charCodeAt(i);
    hash |= 0;
  }
  return `conn_${Math.abs(hash).toString(36)}_${idx}`;
}

export async function parseLinkedInCsv(
  file: File,
  resume: ResumeProfile | null,
  existingMap?: Map<string, Connection>
): Promise<ParseResult> {
  const rawText = await file.text();
  return parseLinkedInCsvText(rawText, resume, existingMap);
}

export function parseLinkedInCsvText(
  rawText: string,
  resume: ResumeProfile | null,
  existingMap?: Map<string, Connection>
): ParseResult {
  const warnings: string[] = [];

  if (!rawText || !rawText.trim()) {
    throw new Error('The CSV file appears to be empty.');
  }

  // Strip UTF-8 BOM if present
  const cleaned = rawText.replace(/^\uFEFF/, '');
  const headerIdx = findHeaderLineIndex(cleaned);
  if (headerIdx > 0) {
    warnings.push(`Skipped LinkedIn preamble notes (${headerIdx} lines before header).`);
  }

  const lines = cleaned.split(/\r?\n/);
  const csvBody = lines.slice(headerIdx).join('\n');

  const parsed = Papa.parse<Record<string, string>>(csvBody, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(`CSV parse error: ${parsed.errors[0].message}`);
  }

  if (parsed.data.length === 0) {
    throw new Error('No connection rows found. Make sure you uploaded LinkedIn Connections.csv.');
  }

  const seenKeys = new Set<string>();
  const connections: Connection[] = [];
  let withEmailCount = 0;
  let hiringRoleCount = 0;

  parsed.data.forEach((row, index) => {
    let firstName = pickField(row, ['First Name', 'FirstName', 'First']);
    let lastName = pickField(row, ['Last Name', 'LastName', 'Last']);
    let fullName = `${firstName} ${lastName}`.trim();

    if (!fullName) {
      const combined = pickField(row, ['Full Name', 'Name', 'Contact Name']);
      if (combined) {
        fullName = combined;
        const parts = combined.split(/\s+/);
        firstName = parts[0] || '';
        lastName = parts.slice(1).join(' ');
      }
    }

    const linkedinUrl = pickField(row, ['URL', 'LinkedIn URL', 'Profile URL', 'Linkedin']);
    const email = pickField(row, ['Email Address', 'Email', 'E-mail', 'Work Email']);
    const company = pickField(row, ['Company', 'Organization', 'Current Company']);
    const position = pickField(row, ['Position', 'Title', 'Job Title', 'Role', 'Headline']);
    const connectedOn = pickField(row, ['Connected On', 'Connected Date', 'Date']);

    if (!fullName && !linkedinUrl && !email) {
      return; // skip blank/malformed row
    }

    const dedupeKey = (linkedinUrl || `${fullName}|${company}|${position}`).toLowerCase();
    if (seenKeys.has(dedupeKey)) {
      return;
    }
    seenKeys.add(dedupeKey);

    if (email) withEmailCount++;

    const { category, matchedKeywords, baseScore } = classifyRole(position, company);
    if (
      category === 'talent_acquisition' ||
      category === 'recruiter' ||
      category === 'hr_people'
    ) {
      hiringRoleCount++;
    }

    const { score, reasons } = scoreConnectionAgainstResume(
      { position, company, email, roleCategory: category, matchedKeywords },
      resume,
      baseScore
    );

    // Preserve outreach history if re-uploading an updated Connections.csv
    const prev = existingMap?.get(dedupeKey);

    connections.push({
      id: prev?.id || generateId(fullName, company, linkedinUrl, index),
      firstName: firstName || fullName.split(/\s+/)[0] || 'there',
      lastName,
      fullName: fullName || 'LinkedIn Connection',
      linkedinUrl,
      email,
      company,
      position,
      connectedOn,
      roleCategory: category,
      matchedKeywords,
      matchScore: score,
      matchReasons: reasons,
      status: prev?.status || 'to_contact',
      draftChannel: prev?.draftChannel || (email ? 'email' : 'linkedin'),
      draftSubject: prev?.draftSubject || '',
      draftBody: prev?.draftBody || '',
      messages: prev?.messages || [],
      lastSentAt: prev?.lastSentAt,
      repliedAt: prev?.repliedAt,
      followUpDate: prev?.followUpDate,
      notes: prev?.notes || '',
      targetJobTitle: prev?.targetJobTitle,
      targetJobLink: prev?.targetJobLink,
    });
  });

  // Sort by matchScore descending, then email availability, then name
  connections.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    if (Boolean(b.email) !== Boolean(a.email)) return b.email ? 1 : -1;
    return a.fullName.localeCompare(b.fullName);
  });

  if (withEmailCount === 0) {
    warnings.push(
      'No email addresses were found in this export. LinkedIn only includes emails for connections who allow sharing them.'
    );
  }

  return {
    connections,
    totalRows: connections.length,
    withEmailCount,
    hiringRoleCount,
    warnings,
  };
}
