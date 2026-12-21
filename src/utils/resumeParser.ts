import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';
import { ResumeProfile } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const SKILL_DICTIONARY = [
  'JavaScript', 'TypeScript', 'React', 'Next.js', 'Vue', 'Angular', 'Node.js', 'Express',
  'Python', 'Django', 'FastAPI', 'Flask', 'Java', 'Spring Boot', 'Kotlin', 'Swift',
  'C++', 'C#', '.NET', 'Go', 'Rust', 'PHP', 'Laravel', 'Ruby', 'Rails',
  'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Elasticsearch', 'GraphQL', 'REST API',
  'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'Git', 'Linux',
  'HTML', 'CSS', 'Tailwind CSS', 'Figma', 'UI/UX', 'Product Design', 'Accessibility',
  'Machine Learning', 'Deep Learning', 'NLP', 'LLM', 'PyTorch', 'TensorFlow', 'Data Science',
  'Data Engineering', 'Spark', 'Airflow', 'dbt', 'Snowflake', 'Tableau', 'Power BI', 'Excel',
  'Pandas', 'Analytics', 'A/B Testing', 'Product Management', 'Agile', 'Scrum', 'Jira',
  'DevOps', 'SRE', 'Cybersecurity', 'QA', 'Playwright', 'Cypress', 'Selenium', 'Testing',
  'System Design', 'Microservices', 'React Native', 'Flutter', 'iOS', 'Android',
  'Salesforce', 'SAP', 'Marketing', 'SEO', 'Sales', 'Operations', 'Finance', 'Accounting',
  'Recruitment', 'Talent Acquisition', 'HR', 'Customer Success', 'Project Management',
];

const ROLE_PATTERNS = [
  /\b(Senior|Staff|Lead|Principal|Junior)?\s*(Software|Frontend|Front-End|Backend|Back-End|Full[\s-]?Stack|Web|Mobile|iOS|Android|Cloud|DevOps|Data|ML|AI|Machine Learning|Security|QA|Test|Platform|Site Reliability|Solutions)\s+(Engineer|Developer|Architect|Analyst|Scientist|Specialist)\b/gi,
  /\b(Senior|Lead|Principal|Associate)?\s*(Product|Project|Program|Engineering|Marketing|Operations|Account|HR|Finance)\s+Manager\b/gi,
  /\b(UI\/UX|UX|UI|Product|Graphic)\s+Designer\b/gi,
  /\b(Data|Business|Financial|Systems)\s+Analyst\b/gi,
  /\b(Talent Acquisition|Technical Recruiter|HRBP)\b/gi,
];

function extractEmail(text: string): string {
  const m = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return m ? m[0] : '';
}

function extractPhone(text: string): string {
  const m = text.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}/);
  return m ? m[0].trim() : '';
}

function extractLinkedIn(text: string): string {
  const m = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
  if (!m) return '';
  return m[0].startsWith('http') ? m[0] : `https://${m[0]}`;
}

function extractYearsExp(text: string): string {
  const m = text.match(/\b(\d{1,2})\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:experience|exp)/i);
  if (m) return `${m[1]}+ years`;
  // Fallback: look for date ranges
  const years = Array.from(text.matchAll(/\b(20\d{2}|199\d)\b/g)).map((x) => Number(x[1]));
  if (years.length >= 2) {
    const minY = Math.min(...years);
    const maxY = Math.min(new Date().getFullYear(), Math.max(...years));
    const diff = maxY - minY;
    if (diff >= 1 && diff <= 30) {
      return `${diff}+ years`;
    }
  }
  return '';
}

function extractName(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2 && l.length < 48);

  for (const line of lines.slice(0, 6)) {
    // Skip lines that look like emails, links, phone numbers, or section headers
    if (/@|http|linkedin|github|resume|curriculum|summary|profile|\d{4}/i.test(line)) {
      continue;
    }
    const words = line.split(/\s+/);
    if (words.length >= 2 && words.length <= 4 && words.every((w) => /^[A-Za-z.'-]+$/.test(w))) {
      return line;
    }
  }
  return '';
}

function extractSkills(text: string): string[] {
  const found: string[] = [];
  for (const skill of SKILL_DICTIONARY) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^a-zA-Z0-9])${escaped}(?:$|[^a-zA-Z0-9])`, 'i');
    if (regex.test(text)) {
      found.push(skill);
    }
  }
  return found.slice(0, 14);
}

function extractTargetRole(text: string): string {
  const topChunk = text.slice(0, 1000);
  for (const pattern of ROLE_PATTERNS) {
    const matches = topChunk.match(pattern);
    if (matches && matches[0]) {
      return matches[0].replace(/\s+/g, ' ').trim();
    }
  }
  for (const pattern of ROLE_PATTERNS) {
    const matches = text.match(pattern);
    if (matches && matches[0]) {
      return matches[0].replace(/\s+/g, ' ').trim();
    }
  }
  return '';
}

function buildSummary(rawText: string, skills: string[], yearsExp: string, targetRole: string): string {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  const summaryMatch = clean.match(/(?:summary|objective|about me|profile)\s*[:\-]?\s*(.{40,280}?)(?:\bexperience\b|\beducation\b|\bskills\b|\bprojects\b|$)/i);
  if (summaryMatch && summaryMatch[1]) {
    return summaryMatch[1].trim().slice(0, 260);
  }
  const parts: string[] = [];
  if (targetRole) parts.push(targetRole);
  if (yearsExp) parts.push(`with ${yearsExp} of experience`);
  if (skills.length > 0) parts.push(`skilled in ${skills.slice(0, 5).join(', ')}`);
  return parts.length > 0 ? `${parts.join(' ')}.` : clean.slice(0, 220);
}

async function extractPdfText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: buffer }).promise;
  const pageTexts: string[] = [];
  const maxPages = Math.min(doc.numPages, 8);
  for (let i = 1; i <= maxPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    pageTexts.push(strings.join(' '));
  }
  return pageTexts.join('\n');
}

async function extractDocxText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  return result.value || '';
}

export async function parseResumeFile(
  file: File,
  existing?: Partial<ResumeProfile>
): Promise<ResumeProfile> {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  let rawText = '';

  if (ext === 'pdf' || file.type === 'application/pdf') {
    rawText = await extractPdfText(file);
  } else if (
    ext === 'docx' ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    rawText = await extractDocxText(file);
  } else if (ext === 'txt' || ext === 'md' || file.type.startsWith('text/')) {
    rawText = await file.text();
  } else {
    throw new Error('Unsupported resume format. Please upload a PDF, DOCX, or TXT file.');
  }

  return buildResumeProfileFromText(file.name, rawText, existing);
}

export function buildResumeProfileFromText(
  fileName: string,
  rawText: string,
  existing?: Partial<ResumeProfile>
): ResumeProfile {
  const skills = extractSkills(rawText);
  const targetRole = extractTargetRole(rawText) || existing?.targetRole || '';
  const yearsExperience = extractYearsExp(rawText) || existing?.yearsExperience || '';
  const summary = buildSummary(rawText, skills, yearsExperience, targetRole);

  return {
    fileName,
    uploadedAt: new Date().toISOString(),
    rawText: rawText.slice(0, 15000),
    candidateName: extractName(rawText) || existing?.candidateName || '',
    candidateEmail: extractEmail(rawText) || existing?.candidateEmail || '',
    candidatePhone: extractPhone(rawText) || existing?.candidatePhone || '',
    candidateLinkedIn: extractLinkedIn(rawText) || existing?.candidateLinkedIn || '',
    targetRole,
    targetCompanies: existing?.targetCompanies || [],
    yearsExperience,
    skills,
    summary,
    recentCompany: existing?.recentCompany || '',
  };
}
