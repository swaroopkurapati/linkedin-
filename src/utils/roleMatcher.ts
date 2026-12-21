import { Connection, ResumeProfile, RoleCategory } from '../types';

interface RoleRule {
  category: RoleCategory;
  label: string;
  patterns: RegExp[];
  baseWeight: number;
}

const ROLE_RULES: RoleRule[] = [
  {
    category: 'talent_acquisition',
    label: 'Talent Acquisition',
    baseWeight: 56,
    patterns: [
      /\btalent\s+acquisition\b/i,
      /\bta\s+(lead|partner|specialist|manager|director|head|associate|executive|consultant|advisor|analyst|coordinator|recruiter|bp)\b/i,
      /\btalent\s+partner\b/i,
      /\btalent\s+scout\b/i,
      /\btalent\s+advisor\b/i,
      /\btalent\s+sourcer\b/i,
      /\btalent\s+strategist\b/i,
      /\btalent\s+lead\b/i,
      /\btalent\s+attraction\b/i,
      /\bemployer\s+brand/i,
      /\bglobal\s+talent\b/i,
      /\bhead\s+of\s+talent\b/i,
      /\bvp\s+of\s+talent\b/i,
      /\bdirector\s+of\s+talent\b/i,
    ],
  },
  {
    category: 'recruiter',
    label: 'Recruiter & Staffing',
    baseWeight: 52,
    patterns: [
      /\bsenior\s+recruit(er|ment|ing)\b/i,
      /\btechnical\s+recruit(er|ment|ing)\b/i,
      /\btech\s+recruit(er|ment|ing)\b/i,
      /\bit\s+recruit(er|ment|ing)\b/i,
      /\bexecutive\s+recruit(er|ment|ing)\b/i,
      /\bexecutive\s+search\b/i,
      /\bcampus\s+recruit(er|ment|ing)\b/i,
      /\buniversity\s+recruit(er|ment|ing)\b/i,
      /\bcorporate\s+recruit(er|ment|ing)\b/i,
      /\blead\s+recruit(er|ment|ing)\b/i,
      /\bstaff\s+recruit(er|ment|ing)\b/i,
      /\brecruit(er|ment|ing)\b/i,
      /\bheadhunter\b/i,
      /\bsourcer\b/i,
      /\bsourcing\s+(specialist|lead|manager|partner|consultant)\b/i,
      /\bstaffing\s+(specialist|manager|lead|partner|consultant|coordinator|director|agency)\b/i,
      /\bhead\s+of\s+staffing\b/i,
      /\bhiring\s+specialist\b/i,
      /\bplacement\s+(officer|coordinator|lead|manager)\b/i,
    ],
  },
  {
    category: 'hr_people',
    label: 'HR & People Ops',
    baseWeight: 42,
    patterns: [
      /\bhuman\s+resources?\b/i,
      /\bhrbp\b/i,
      /\bhr\s+(business\s+partner|manager|lead|director|head|executive|generalist|specialist|partner|coordinator|associate|analyst|officer|advisor|vp|intern)\b/i,
      /\b(senior|sr\.?|chief|head\s+of|vp\s+of|director\s+of)\s+hr\b/i,
      /\bpeople\s+(operations|ops|partner|lead|manager|director|head|experience|culture|team|strategy)\b/i,
      /\bpeople\s*&\s*culture\b/i,
      /\bchief\s+people\s+officer\b/i,
      /\bchro\b/i,
      /\bworkforce\s+(planning|management)\b/i,
      /\btalent\s+management\b/i,
      /\btalent\s*&\s*culture\b/i,
    ],
  },
  {
    category: 'hiring_manager',
    label: 'Hiring / Team Lead',
    baseWeight: 32,
    patterns: [
      /\bhiring\s+manager\b/i,
      /\bengineering\s+manager\b/i,
      /\bsenior\s+engineering\s+manager\b/i,
      /\bdirector\s+of\s+engineering\b/i,
      /\bhead\s+of\s+engineering\b/i,
      /\bvp\s+(of\s+)?engineering\b/i,
      /\bproduct\s+director\b/i,
      /\bhead\s+of\s+product\b/i,
      /\bvp\s+(of\s+)?product\b/i,
      /\bhead\s+of\s+design\b/i,
      /\bhead\s+of\s+data\b/i,
      /\bdirector\s+of\s+data\b/i,
      /\btech\s+lead\b/i,
      /\bstaff\s+engineer\b/i,
      /\bprincipal\s+engineer\b/i,
      /\bfounder\b/i,
      /\bco-?founder\b/i,
      /\bcto\b/i,
      /\bceo\b/i,
      /\bdelivery\s+manager\b/i,
      /\bprogram\s+manager\b/i,
      /\bpractice\s+lead\b/i,
    ],
  },
];

// Explicit "we are hiring" or "open to" signals sometimes placed in job titles
const HIRING_SIGNAL_RE = /\b(hiring|recruiting|we['’]?re hiring|building team|talent)\b/i;
const SENIORITY_RE = /\b(senior|sr\.?|lead|principal|staff|head|director|vp|chief|manager|partner)\b/i;

export function classifyRole(
  position: string,
  company: string
): { category: RoleCategory; matchedKeywords: string[]; baseScore: number } {
  const combined = `${position || ''} | ${company || ''}`.trim();
  const titleText = position || '';
  const matchedKeywords = new Set<string>();

  let bestCategory: RoleCategory = 'other';
  let bestWeight = 10;

  for (const rule of ROLE_RULES) {
    let matchedInRule = false;
    for (const pattern of rule.patterns) {
      const m = titleText.match(pattern);
      if (m && m[0]) {
        matchedKeywords.add(m[0].trim());
        matchedInRule = true;
      }
    }
    if (matchedInRule && bestCategory === 'other') {
      bestCategory = rule.category;
      bestWeight = rule.baseWeight;
    }
  }

  // Fallback check on company name for staffing/recruiting agencies if title was generic
  if (bestCategory === 'other' && /\b(staffing|recruit(ment|ing)|talent|executive search|headhunt)/i.test(company || '')) {
    matchedKeywords.add('Recruiting Agency');
    bestCategory = 'recruiter';
    bestWeight = 38;
  }

  if (HIRING_SIGNAL_RE.test(combined) && bestCategory === 'other') {
    matchedKeywords.add('Hiring Signal');
    bestWeight = 26;
  }

  if (bestCategory !== 'other' && SENIORITY_RE.test(titleText)) {
    bestWeight += 8;
  }

  return {
    category: bestCategory,
    matchedKeywords: Array.from(matchedKeywords).slice(0, 5),
    baseScore: bestWeight,
  };
}

export function scoreConnectionAgainstResume(
  conn: Pick<Connection, 'position' | 'company' | 'email' | 'roleCategory' | 'matchedKeywords'>,
  resume: ResumeProfile | null,
  baseScore?: number
): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score =
    baseScore ??
    (conn.roleCategory === 'talent_acquisition'
      ? 60
      : conn.roleCategory === 'recruiter'
      ? 55
      : conn.roleCategory === 'hr_people'
      ? 45
      : conn.roleCategory === 'hiring_manager'
      ? 35
      : 10);

  if (conn.roleCategory === 'talent_acquisition') {
    reasons.push('Direct Talent Acquisition role');
  } else if (conn.roleCategory === 'recruiter') {
    reasons.push('Recruiting / staffing role');
  } else if (conn.roleCategory === 'hr_people') {
    reasons.push('HR / People Ops contact');
  } else if (conn.roleCategory === 'hiring_manager') {
    reasons.push('Potential hiring manager / lead');
  }

  if (conn.email && conn.email.trim()) {
    score += 12;
    reasons.push('Email shared in export');
  }

  if (SENIORITY_RE.test(conn.position)) {
    score += 4;
    reasons.push('Senior / decision-making title');
  }

  if (resume) {
    const companyLower = conn.company.toLowerCase();
    const posLower = conn.position.toLowerCase();

    // Target company boost
    const targetCompanyMatch = resume.targetCompanies.find(
      (tc) => tc.trim().length > 1 && companyLower.includes(tc.trim().toLowerCase())
    );
    if (targetCompanyMatch) {
      score += 22;
      reasons.push(`Target company: ${targetCompanyMatch}`);
    }

    // Recent/past company alumni match
    if (
      resume.recentCompany &&
      resume.recentCompany.trim().length > 2 &&
      companyLower.includes(resume.recentCompany.trim().toLowerCase())
    ) {
      score += 14;
      reasons.push(`Same company (${resume.recentCompany})`);
    }

    // Domain/role overlap (e.g. "tech" / "software" / "data" / "product" / "sales" / "finance")
    const targetTokens = resume.targetRole
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3 && !['senior', 'lead', 'engineer', 'manager', 'developer', 'analyst', 'the', 'and', 'for'].includes(t));

    const matchedRoleToken = targetTokens.find((tok) => posLower.includes(tok));
    if (matchedRoleToken) {
      score += 10;
      reasons.push(`Role keyword overlap: "${matchedRoleToken}"`);
    }

    // If user is tech and recruiter is technical/engineering recruiter
    const hasTechSkills = resume.skills.some((s) =>
      /react|typescript|javascript|python|java|aws|node|sql|docker|kubernetes|cloud|data|ml|ai|go|c\+\+|devops|frontend|backend/i.test(
        s
      )
    );
    if (hasTechSkills && /\b(tech(nical)?|engineering|it|software|data|ai|ml|product)\b/i.test(posLower)) {
      score += 12;
      reasons.push('Specializes in tech / product hiring');
    }
  }

  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    reasons: reasons.slice(0, 4),
  };
}

export function isHiringRelevantCategory(category: RoleCategory): boolean {
  return category === 'talent_acquisition' || category === 'recruiter' || category === 'hr_people';
}
