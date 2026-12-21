import { Connection, MessageChannel, ResumeProfile, TemplateId } from '../types';

export interface GeneratedDraft {
  channel: MessageChannel;
  subject: string;
  body: string;
}

export const TEMPLATE_OPTIONS: {
  id: TemplateId;
  label: string;
  shortLabel: string;
  channel: MessageChannel;
  description: string;
}[] = [
  {
    id: 'linkedin_short',
    label: 'LinkedIn DM — Quick Intro',
    shortLabel: 'Quick DM',
    channel: 'linkedin',
    description: 'Concise, friendly check-in asking about relevant openings.',
  },
  {
    id: 'linkedin_referral',
    label: 'LinkedIn DM — Referral Ask',
    shortLabel: 'Referral DM',
    channel: 'linkedin',
    description: 'Tailored referral request highlighting your resume fit.',
  },
  {
    id: 'email_referral',
    label: 'Email — Full Referral Request',
    shortLabel: 'Email Draft',
    channel: 'email',
    description: 'Polished email with subject line, ready for one-tap mailto.',
  },
  {
    id: 'followup',
    label: 'Follow-Up Nudge',
    shortLabel: 'Follow-up',
    channel: 'linkedin',
    description: 'Polite follow-up referencing your previous outreach.',
  },
];

function formatShortDate(iso?: string): string {
  if (!iso) return 'recently';
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return 'recently';
  }
}

export function generateDraftFromTemplate(
  templateId: TemplateId,
  conn: Connection,
  resume: ResumeProfile | null
): GeneratedDraft {
  const firstName = conn.firstName || conn.fullName.split(/\s+/)[0] || 'there';
  const company = conn.company || 'your company';
  const yourName = resume?.candidateName || '[Your Name]';
  const targetRole =
    conn.targetJobTitle?.trim() || resume?.targetRole || '[Target Role]';
  const yearsExp = resume?.yearsExperience ? `${resume.yearsExperience}` : '';
  const topSkills =
    resume && resume.skills.length > 0
      ? resume.skills.slice(0, 4).join(', ')
      : '[your top skills]';
  const recentCompany = resume?.recentCompany ? ` (currently at ${resume.recentCompany})` : '';
  const jobLinkLine = conn.targetJobLink?.trim()
    ? `\nJob link: ${conn.targetJobLink.trim()}`
    : '';
  const expPhrase = yearsExp ? ` with ${yearsExp} of experience` : '';
  const roleContext = conn.position ? ` as ${conn.position}` : '';

  switch (templateId) {
    case 'linkedin_short':
      return {
        channel: 'linkedin',
        subject: '',
        body: `Hi ${firstName}, hope you're doing well! I noticed we're connected and saw your work${roleContext} at ${company}.

I'm currently exploring ${targetRole} opportunities${expPhrase} (focused on ${topSkills})${recentCompany}. If ${company} has any relevant openings—or if you're open to pointing me to the right person / referring me—I'd really appreciate it. Happy to share my resume!${jobLinkLine}

Thanks so much,
${yourName}`,
      };

    case 'linkedin_referral':
      return {
        channel: 'linkedin',
        subject: '',
        body: `Hi ${firstName}, hope your week is going great!

I'm reaching out because I'm actively applying for ${targetRole} roles and ${company} is high on my list. I bring${expPhrase ? expPhrase : ' hands-on experience'} in ${topSkills}${recentCompany}, and I'd love to be considered if there's a fit on your team or with the hiring team.${jobLinkLine}

Would you be open to a quick referral or sharing my profile with the right hiring manager? Totally understand if you're busy—thanks either way!

Best,
${yourName}`,
      };

    case 'email_referral': {
      const subject = `Referral / Opportunity Inquiry — ${targetRole} at ${company}`;
      const contactFooter = [
        yourName,
        resume?.candidateEmail,
        resume?.candidatePhone,
        resume?.candidateLinkedIn,
      ]
        .filter(Boolean)
        .join('\n');

      const body = `Hi ${firstName},

I hope you're doing well! We're connected on LinkedIn, and I noticed your role${roleContext} at ${company}.

I'm currently exploring ${targetRole} opportunities and would really value your guidance or a referral if there is a relevant opening at ${company}. A quick snapshot of my background:
• Background: ${resume?.targetRole || targetRole}${yearsExp ? ` (${yearsExp} experience)` : ''}${recentCompany}
• Key skills: ${topSkills}${resume?.summary ? `\n• Highlight: ${resume.summary.slice(0, 180)}` : ''}${jobLinkLine}

I've attached my resume for convenience (please feel free to attach it before sending). Even a brief pointer to the right hiring team would mean a lot.

Thank you for your time and help!

Warm regards,
${contactFooter}`;

      return {
        channel: 'email',
        subject,
        body,
      };
    }

    case 'followup': {
      const lastMsg = conn.messages[conn.messages.length - 1];
      const sentDate = formatShortDate(lastMsg?.sentAt || conn.lastSentAt);
      const via = lastMsg?.channel === 'email' ? 'email' : 'message';
      return {
        channel: lastMsg?.channel || (conn.email ? 'email' : 'linkedin'),
        subject:
          lastMsg?.channel === 'email'
            ? `Following up: ${targetRole} at ${company}`
            : '',
        body: `Hi ${firstName},

Just floating my previous ${via} from ${sentDate} back to the top of your inbox in case it got buried. I'm still very interested in ${targetRole} opportunities at ${company} and would be grateful for any referral or pointer if a role opens up.${jobLinkLine}

No worries at all if the timing isn't right—appreciate your time!

Best,
${yourName}`,
      };
    }
  }
}

export function buildMailtoHref(toEmail: string, subject: string, body: string): string {
  const params = new URLSearchParams();
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  const query = params.toString().replace(/\+/g, '%20');
  return `mailto:${encodeURIComponent(toEmail)}${query ? `?${query}` : ''}`;
}
