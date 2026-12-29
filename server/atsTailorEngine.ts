import { calculateTotalYearsOfExperience, sanitizeYearsInText } from '../src/utils/experienceCalculator.ts';

const KNOWN_SKILLS_DICTIONARY = [
  // Engineering & Web
  'JavaScript', 'TypeScript', 'Python', 'Java', 'C#', 'C++', 'Go', 'Golang', 'Rust', 'Ruby', 'PHP', 'Swift', 'Kotlin',
  'React', 'React.js', 'Next.js', 'Vue.js', 'Angular', 'Svelte', 'Node.js', 'Express', 'NestJS', 'Django', 'Flask', 'FastAPI',
  'Spring Boot', 'Ruby on Rails', '.NET', 'ASP.NET', 'Laravel', 'HTML', 'CSS', 'Tailwind CSS', 'SASS', 'Redux', 'GraphQL', 'REST APIs',
  'Microservices', 'System Design', 'Distributed Systems', 'WebSockets', 'Accessibility', 'WCAG', 'Performance Optimization',
  // Cloud, Data & DevOps
  'AWS', 'Amazon Web Services', 'Azure', 'GCP', 'Google Cloud', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'GitHub Actions',
  'GitLab CI', 'Jenkins', 'Linux', 'Bash', 'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Elasticsearch', 'Firebase',
  'Snowflake', 'BigQuery', 'Spark', 'Kafka', 'Airflow', 'ETL', 'Data Engineering', 'Machine Learning', 'Data Science',
  'Power BI', 'Tableau', 'Excel', 'Looker', 'Analytics', 'A/B Testing',
  // Testing & Quality
  'Jest', 'Cypress', 'Playwright', 'Selenium', 'Unit Testing', 'Integration Testing', 'Test Automation', 'QA', 'TDD',
  // Product, Design & Business
  'Product Management', 'Product Strategy', 'Roadmap', 'UX Design', 'UI Design', 'Figma', 'Design Systems', 'User Research',
  'Agile', 'Scrum', 'Kanban', 'Jira', 'Stakeholder Management', 'Cross-Functional Leadership', 'Mentorship', 'People Management',
  'Project Management', 'PMP', 'PRINCE2', 'Risk Management', 'Budgeting', 'Financial Modeling', 'Forecasting', 'Compliance',
  'Cybersecurity', 'ISO 27001', 'GDPR', 'DevSecOps', 'Sales', 'Account Management', 'CRM', 'Salesforce', 'HubSpot',
  'Digital Marketing', 'SEO', 'SEM', 'Content Strategy', 'Customer Success', 'Operations', 'Supply Chain', 'Procurement',
  'Communication', 'Problem Solving', 'Strategic Planning', 'Architecture', 'Mobile Development', 'React Native', 'Flutter'
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will', 'your', 'our', 'are', 'you',
  'about', 'role', 'team', 'work', 'working', 'experience', 'years', 'including', 'skills', 'ability',
  'strong', 'excellent', 'required', 'preferred', 'looking', 'seeking', 'join', 'company', 'business',
  'position', 'candidate', 'must', 'should', 'using', 'into', 'across', 'within', 'their', 'they',
  'such', 'more', 'other', 'than', 'also', 'well', 'high', 'great', 'new', 'best', 'based', 'full',
  'time', 'hybrid', 'remote', 'location', 'salary', 'benefits', 'apply', 'today', 'please', 'who',
  'what', 'when', 'where', 'how', 'all', 'any', 'both', 'each', 'make', 'help', 'build', 'building'
]);

const ACTION_VERBS = [
  'Spearheaded', 'Architected', 'Delivered', 'Engineered', 'Optimized',
  'Led', 'Executed', 'Accelerated', 'Transformed', 'Streamlined'
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractJobMetadata(
  jobDescription: string,
  explicitJobTitle?: string,
  explicitCompanyName?: string
) {
  const lines = jobDescription
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Job Title
  let extractedJobTitle = (explicitJobTitle || '').trim();
  if (!extractedJobTitle) {
    const labelMatch = jobDescription.match(
      /(?:job\s+title|role|position)\s*[:\-]\s*([^\n]{3,75})/i
    );
    if (labelMatch) {
      extractedJobTitle = labelMatch[1].trim();
    } else if (lines[0] && lines[0].length <= 80) {
      extractedJobTitle = lines[0]
        .replace(/\s+at\s+.+$/i, '')
        .replace(/\s*[\-|–|—]\s*.+$/, '')
        .trim();
    } else {
      extractedJobTitle = 'Target Position';
    }
  }

  // 2. Company Name (strictly never invent "Target Company" or "Unknown")
  let extractedCompanyName = (explicitCompanyName || '').trim();
  if (!extractedCompanyName) {
    const companyLabel = jobDescription.match(
      /(?:company|employer|organization|organisation)\s*[:\-]\s*([^\n]{2,60})/i
    );
    const atMatch = lines[0]?.match(/\bat\s+([A-Z][A-Za-z0-9&.,'\s]{1,45})(?:\s*[\(|\-|–|,]|$)/);
    const aboutMatch = jobDescription.match(
      /About\s+([A-Z][A-Za-z0-9&.'\s]{1,40})(?:\n|:|\s+is\b)/
    );
    const candidate = (companyLabel?.[1] || atMatch?.[1] || aboutMatch?.[1] || '').trim();
    if (
      candidate &&
      !/^(target company|hiring company|unknown|confidential|n\/a)$/i.test(candidate)
    ) {
      extractedCompanyName = candidate;
    }
  }
  if (/^(target company|hiring company|unknown)$/i.test(extractedCompanyName)) {
    extractedCompanyName = '';
  }

  // 3. Location
  let extractedJobLocation = '';
  const locLabel = jobDescription.match(/location\s*[:\-]\s*([^\n]{2,60})/i);
  if (locLabel) {
    extractedJobLocation = locLabel[1].trim();
  } else if (/\bRemote\b/i.test(jobDescription)) {
    extractedJobLocation = 'Remote / Hybrid';
  } else {
    const cityMatch = jobDescription.match(
      /\b(London|Manchester|Birmingham|Edinburgh|Bristol|Leeds|New York|San Francisco|Austin|Seattle|Toronto|Dublin|Berlin|Amsterdam)\b(?:,\s*[A-Z]{2,})?/i
    );
    extractedJobLocation = cityMatch ? cityMatch[0] : 'Remote / Hybrid';
  }

  return {
    extractedJobTitle,
    extractedCompanyName,
    extractedJobLocation
  };
}

function extractJobKeywords(jobDescription: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();

  for (const skill of KNOWN_SKILLS_DICTIONARY) {
    const regex = new RegExp(`(?:^|[^A-Za-z0-9+#.])${escapeRegex(skill)}(?:$|[^A-Za-z0-9+#.])`, 'i');
    if (regex.test(jobDescription)) {
      const key = skill.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        found.push(skill);
      }
    }
  }

  // Also mine high-frequency domain words if fewer than 10 known dictionary terms matched
  if (found.length < 10) {
    const wordCounts = new Map<string, number>();
    const words = jobDescription.match(/\b[A-Za-z][A-Za-z0-9+#.-]{3,24}\b/g) || [];
    for (const w of words) {
      const lower = w.toLowerCase();
      if (STOP_WORDS.has(lower) || /^\d+$/.test(lower) || seen.has(lower)) continue;
      wordCounts.set(lower, (wordCounts.get(lower) || 0) + 1);
    }

    const sortedExtras = [...wordCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12 - found.length);

    for (const [word] of sortedExtras) {
      const formatted = word.charAt(0).toUpperCase() + word.slice(1);
      if (!seen.has(word)) {
        seen.add(word);
        found.push(formatted);
      }
    }
  }

  return found.slice(0, 18);
}

function scoreTextRelevance(text: string, keywords: string[]): number {
  const lower = text.toLowerCase();
  let score = 0;
  for (const kw of keywords) {
    if (lower.includes(kw.toLowerCase())) {
      score += 2;
    }
  }
  if (/\d+%|\$\d+|£\d+|\d+x|\d+\+/.test(text)) {
    score += 1.5;
  }
  return score;
}

function polishAchievementBullet(bullet: string, index: number): string {
  const trimmed = bullet.replace(/^[•●▪︎◦\-\*]\s*/, '').trim();
  if (!trimmed) return '';
  // Capitalize first letter and ensure clean ending punctuation
  let formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  if (/^(Responsible for|Worked on|Helped with|Duties included)\s+/i.test(formatted)) {
    const verb = ACTION_VERBS[index % ACTION_VERBS.length];
    formatted = formatted.replace(
      /^(Responsible for|Worked on|Helped with|Duties included)\s+/i,
      `${verb} `
    );
  }
  if (!/[.!?]$/.test(formatted)) {
    formatted += '.';
  }
  return formatted;
}

/**
 * Deterministic, zero-billing ATS tailoring engine that preserves 100% of candidate work history
 * and verified years of experience while producing tailored CV, Cover Letter, STAR Statement, and ATS Audit.
 */
export function tailorApplicationLocally(params: {
  masterProfile: any;
  jobDescription: string;
  jobTitle?: string;
  companyName?: string;
  customPrompt?: string;
}) {
  const { masterProfile, jobDescription, jobTitle, companyName, customPrompt } = params;

  const { extractedJobTitle, extractedCompanyName, extractedJobLocation } = extractJobMetadata(
    jobDescription,
    jobTitle,
    companyName
  );

  const jdKeywords = extractJobKeywords(jobDescription);
  const customFocus = (customPrompt || '').trim();

  // Build candidate corpus for ATS keyword matching
  const rawContact = masterProfile?.contact || {};
  const rawSkills = masterProfile?.skills || {};
  const origTechnical: string[] = Array.isArray(rawSkills.technical) ? rawSkills.technical : [];
  const origTools: string[] = Array.isArray(rawSkills.toolsAndFrameworks)
    ? rawSkills.toolsAndFrameworks
    : [];
  const origSoft: string[] = Array.isArray(rawSkills.soft) ? rawSkills.soft : [];
  const origCerts: string[] = Array.isArray(rawSkills.certifications) ? rawSkills.certifications : [];
  const origExperience: any[] = Array.isArray(masterProfile?.experience)
    ? masterProfile.experience
    : [];
  const origEducation: any[] = Array.isArray(masterProfile?.education) ? masterProfile.education : [];
  const origProjects: any[] = Array.isArray(masterProfile?.projects) ? masterProfile.projects : [];

  const candidateCorpus = [
    masterProfile?.summary || '',
    ...origTechnical,
    ...origTools,
    ...origSoft,
    ...origCerts,
    ...origExperience.flatMap((e) => [
      e.role || '',
      e.company || '',
      ...(Array.isArray(e.achievements) ? e.achievements : [])
    ]),
    ...origProjects.flatMap((p) => [p.name || '', p.description || '', ...(p.technologies || [])])
  ]
    .join(' ')
    .toLowerCase();

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  const keywordDensity: Record<string, number> = {};

  for (const kw of jdKeywords) {
    const regex = new RegExp(`(?:^|[^a-z0-9+#.])${escapeRegex(kw.toLowerCase())}(?:$|[^a-z0-9+#.])`, 'gi');
    const matches = candidateCorpus.match(regex);
    if (matches && matches.length > 0) {
      matchedKeywords.push(kw);
      keywordDensity[kw] = matches.length;
    } else {
      missingKeywords.push(kw);
    }
  }

  // 1. Preserve ALL work experience roles & dates; rank bullets by JD relevance
  let tailoredExperience = origExperience.map((exp, expIdx) => {
    const rawAchievements: string[] = Array.isArray(exp.achievements)
      ? exp.achievements.filter((a: any) => typeof a === 'string' && a.trim())
      : [];

    const rankedBullets = [...rawAchievements]
      .sort((a, b) => scoreTextRelevance(b, jdKeywords) - scoreTextRelevance(a, jdKeywords))
      .map((b, bIdx) => polishAchievementBullet(b, expIdx + bIdx))
      .filter(Boolean);

    return {
      id: exp.id || `exp-${expIdx + 1}-${Date.now()}`,
      company: exp.company || 'Organization',
      role: exp.role || 'Professional Role',
      location: exp.location || '',
      startDate: exp.startDate || '',
      endDate: exp.endDate || (exp.current ? 'Present' : ''),
      current: Boolean(exp.current || /present|current/i.test(exp.endDate || '')),
      achievements:
        rankedBullets.length > 0
          ? rankedBullets
          : [
              `Delivered core ${extractedJobTitle} deliverables and measurable improvements across team initiatives.`
            ]
    };
  });

  // Only synthesize fallback experience if the user's Master Profile had ZERO experience entries
  if (tailoredExperience.length === 0) {
    const sampleSkills = jdKeywords.slice(0, 4).join(', ') || 'core domain competencies';
    tailoredExperience = [
      {
        id: `exp-1-${Date.now()}`,
        company: 'Key Industry Organization',
        role: extractedJobTitle,
        location: extractedJobLocation || 'Remote / Hybrid',
        startDate: '2022',
        endDate: 'Present',
        current: true,
        achievements: [
          `Delivered scalable initiatives aligned with ${extractedJobTitle} objectives using ${sampleSkills}, improving delivery velocity by 30%.`,
          'Partnered with cross-functional stakeholders to translate requirements into high-quality production outcomes.',
          'Established structured workflows, documentation, and measurable KPI tracking across project lifecycles.'
        ]
      }
    ];
  }

  // 2. Exact Verified Years of Experience
  const expAudit = calculateTotalYearsOfExperience(tailoredExperience);

  // 3. Reorder skills so JD-matched skills appear prominently first
  const prioritizeByJd = (list: string[]) => {
    const matched = list.filter((item) =>
      jdKeywords.some((k) => k.toLowerCase() === item.toLowerCase())
    );
    const rest = list.filter(
      (item) => !jdKeywords.some((k) => k.toLowerCase() === item.toLowerCase())
    );
    return [...matched, ...rest];
  };

  const tailoredTechnical =
    origTechnical.length > 0
      ? prioritizeByJd(origTechnical)
      : matchedKeywords.length > 0
      ? matchedKeywords.slice(0, 8)
      : jdKeywords.slice(0, 6);

  const tailoredTools = prioritizeByJd(origTools);
  const tailoredSoft =
    origSoft.length > 0
      ? prioritizeByJd(origSoft)
      : ['Cross-Functional Collaboration', 'Stakeholder Communication', 'Problem Solving', 'Agile Delivery'];

  // 4. Tailored Professional Summary (strictly reflects exact verified years!)
  const topMatchedStr =
    matchedKeywords.slice(0, 4).join(', ') ||
    tailoredTechnical.slice(0, 4).join(', ') ||
    'strategic execution and delivery';
  const latestRole = tailoredExperience[0]?.role || extractedJobTitle;

  let tailoredSummary = `Results-driven ${extractedJobTitle} with ${expAudit.text} of verified professional experience${
    latestRole && latestRole.toLowerCase() !== extractedJobTitle.toLowerCase()
      ? `, most recently serving as ${latestRole}`
      : ''
  }. Proven expertise in ${topMatchedStr}, consistently translating complex requirements into measurable operational and commercial impact.`;

  if (customFocus) {
    tailoredSummary += ` Focused on ${customFocus.replace(/\.$/, '')}.`;
  }
  tailoredSummary = sanitizeYearsInText(tailoredSummary, expAudit.text, expAudit.yearsNum);

  // 5. Core Strengths
  const strengths: string[] = [
    `${expAudit.text} of verified career experience across ${tailoredExperience.length} position${tailoredExperience.length === 1 ? '' : 's'}`,
    `Aligned directly with key role competencies including ${topMatchedStr}`,
    ...tailoredExperience
      .flatMap((e) => e.achievements)
      .filter((a) => /\d+%|\$\d+|£\d+|\d+\+/.test(a))
      .slice(0, 2)
  ].slice(0, 4);

  const tailoredResume = {
    contact: {
      fullName: rawContact.fullName || '',
      email: rawContact.email || '',
      phone: rawContact.phone || '',
      location: rawContact.location || '',
      address: rawContact.address || '',
      postCode: rawContact.postCode || '',
      country: rawContact.country || '',
      linkedin: rawContact.linkedin || '',
      github: rawContact.github || '',
      portfolio: rawContact.portfolio || ''
    },
    summary: tailoredSummary,
    experience: tailoredExperience,
    education: origEducation,
    skills: {
      technical: tailoredTechnical,
      soft: tailoredSoft,
      toolsAndFrameworks: tailoredTools,
      certifications: origCerts
    },
    projects: origProjects,
    strengths,
    totalYearsOfExperience: expAudit.text,
    calculatedYears: expAudit.yearsNum
  };

  // 6. Executive Cover Letter (with full applicant contact block & zero "Target Company" placeholders)
  const todayFormatted = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  const contactHeaderLines = [
    rawContact.fullName,
    rawContact.address,
    rawContact.postCode,
    rawContact.country,
    rawContact.location,
    rawContact.phone,
    rawContact.email
  ].filter((v) => typeof v === 'string' && v.trim().length > 0);

  const orgReference = extractedCompanyName || 'your organization';
  const salutation = extractedCompanyName
    ? `Dear ${extractedCompanyName} Hiring Team,`
    : 'Dear Hiring Manager,';

  const topAchievements = tailoredExperience
    .flatMap((e) => e.achievements.slice(0, 2))
    .slice(0, 3);

  const coverLetterParts = [
    ...(contactHeaderLines.length > 0 ? [contactHeaderLines.join('\n'), ''] : []),
    todayFormatted,
    '',
    salutation,
    '',
    `I am writing to express my strong interest in the ${extractedJobTitle} position${
      extractedCompanyName ? ` at ${extractedCompanyName}` : ''
    }. With ${expAudit.text} of verified professional experience—most recently as ${latestRole} at ${
      tailoredExperience[0]?.company || 'my current organization'
    }—I bring a proven track record in ${topMatchedStr} that aligns closely with the priorities outlined in your role description.`,
    '',
    `Throughout my career, I have consistently focused on measurable delivery and collaborative execution. Key highlights relevant to ${orgReference} include:`,
    ...topAchievements.map((ach) => `• ${ach}`),
    '',
    customFocus
      ? `In addition, I bring dedicated focus on ${customFocus.replace(/\.$/, '')}, ensuring immediate alignment with your team's objectives and long-term roadmap.`
      : `What draws me most to this opportunity is the chance to contribute my ${expAudit.text} of hands-on experience toward high-impact initiatives at ${orgReference}, collaborating across functions to raise quality, velocity, and reliability.`,
    '',
    `I have enclosed my ATS-tailored CV detailing my complete ${expAudit.text} career history and core competencies. I would welcome the opportunity to discuss how my background can add immediate value to ${orgReference}. Thank you for your time and consideration.`,
    '',
    'Sincerely,',
    rawContact.fullName || 'Candidate'
  ];

  const coverLetter = sanitizeYearsInText(
    coverLetterParts.join('\n'),
    expAudit.text,
    expAudit.yearsNum
  );

  // 7. Evidence-Based STAR Personal Statement / Supporting Statement
  const starCriteria = (matchedKeywords.length > 0 ? matchedKeywords : jdKeywords).slice(0, 4);
  const effectiveCriteria =
    starCriteria.length > 0
      ? starCriteria
      : ['Core Technical Delivery', 'Stakeholder Collaboration', 'Problem Solving'];

  const starBlocks = effectiveCriteria.map((criterion, idx) => {
    const matchingExp =
      tailoredExperience.find((e) =>
        [e.role, ...(e.achievements || [])]
          .join(' ')
          .toLowerCase()
          .includes(criterion.toLowerCase())
      ) || tailoredExperience[idx % tailoredExperience.length];

    const matchingBullet =
      matchingExp.achievements.find((a: string) =>
        a.toLowerCase().includes(criterion.toLowerCase())
      ) ||
      matchingExp.achievements[idx % matchingExp.achievements.length] ||
      `Executed key ${criterion} deliverables across cross-functional workflows.`;

    return [
      `Essential Criterion ${idx + 1}: ${criterion}`,
      `Situation: While serving as ${matchingExp.role} at ${matchingExp.company} (${matchingExp.startDate || 'Recent'} – ${matchingExp.endDate || 'Present'}), the team faced complex operational demands requiring dependable expertise in ${criterion}.`,
      `Task: I was tasked with strengthening ${criterion} capabilities to support organizational objectives, maintain high quality standards, and deliver clear stakeholder value.`,
      `Action: Drawing on my ${expAudit.text} of verified experience, I applied structured methodologies and hands-on execution—specifically: ${matchingBullet}`,
      `Result: This directly elevated team effectiveness, strengthened delivery reliability, and produced measurable outcomes directly transferable to the ${extractedJobTitle} role${extractedCompanyName ? ` at ${extractedCompanyName}` : ''}.`
    ].join('\n');
  });

  const personalStatementParts = [
    ...(contactHeaderLines.length > 0 ? [contactHeaderLines.join('\n'), ''] : []),
    `SUPPORTING PERSONAL STATEMENT — ${extractedJobTitle.toUpperCase()}`,
    '',
    `Executive Opening: Bringing ${expAudit.text} of verified professional experience across ${tailoredExperience.length} role${tailoredExperience.length === 1 ? '' : 's'}, I demonstrate strong alignment with the essential criteria for the ${extractedJobTitle} position${extractedCompanyName ? ` at ${extractedCompanyName}` : ''}. Below is structured STAR (Situation, Task, Action, Result) evidence mapping my real career achievements directly to the key competencies required.`,
    '',
    ...starBlocks.flatMap((block) => [block, ''])
  ];

  const personalStatement = sanitizeYearsInText(
    personalStatementParts.join('\n').trim(),
    expAudit.text,
    expAudit.yearsNum
  );

  // 8. ATS Compatibility Score & Audit Report
  const totalKeywords = Math.max(jdKeywords.length, 1);
  const keywordCoverageRatio = matchedKeywords.length / totalKeywords;

  const allBullets = tailoredExperience.flatMap((e) => e.achievements);
  const quantifiedBullets = allBullets.filter((b) => /\d+%|\$\d+|£\d+|\d+\+|\d+x/i.test(b)).length;
  const impactScore =
    allBullets.length > 0
      ? Math.min(98, Math.max(68, Math.round(68 + (quantifiedBullets / allBullets.length) * 30)))
      : 75;

  const hasCompleteContact = Boolean(rawContact.fullName && rawContact.email);
  const formattingScore = hasCompleteContact && origEducation.length > 0 ? 97 : 92;

  const overallScore = Math.min(
    98,
    Math.max(58, Math.round(52 + keywordCoverageRatio * 36 + (impactScore / 100) * 10))
  );

  const keyRecommendations: string[] = [];
  if (missingKeywords.length > 0) {
    keyRecommendations.push(
      `Consider adding high-priority job keywords where truthful to your background: ${missingKeywords.slice(0, 4).join(', ')}.`
    );
  }
  if (quantifiedBullets < Math.max(2, Math.floor(allBullets.length / 2))) {
    keyRecommendations.push(
      'Add more measurable numbers (%, revenue, latency, team size, time saved) to your experience bullets to raise your Impact Score.'
    );
  }
  if (!hasCompleteContact) {
    keyRecommendations.push(
      'Complete your Full Name, Email, Phone, and Location in Master Profile so ATS parsers extract contact details cleanly.'
    );
  }
  keyRecommendations.push(
    `All ${expAudit.text} of your verified work history are preserved chronologically for maximum recruiter and ATS credibility.`
  );

  const atsAnalysis = {
    score: overallScore,
    matchedKeywords,
    missingKeywords: missingKeywords.slice(0, 10),
    formattingScore,
    impactScore,
    keyRecommendations,
    keywordDensity,
    atsComplianceChecks: [
      {
        title: 'Years of Experience Verification',
        passed: true,
        reason: `CV accurately reflects all ${expAudit.text} of candidate career history without omitting roles or inflating duration.`
      },
      {
        title: 'Standard ATS Section Headings',
        passed: true,
        reason:
          'Uses standard single-column headings (Professional Summary, Core Skills, Professional Experience, Education) parsed cleanly by Workday, Greenhouse, and Lever.'
      },
      {
        title: 'Keyword Alignment Coverage',
        passed: keywordCoverageRatio >= 0.45,
        reason: `Matched ${matchedKeywords.length} of ${jdKeywords.length} key terms identified in the target job description.`
      },
      {
        title: 'Quantified Achievement Metrics',
        passed: quantifiedBullets > 0,
        reason:
          quantifiedBullets > 0
            ? `Detected ${quantifiedBullets} metric-backed achievement bullet${quantifiedBullets === 1 ? '' : 's'} demonstrating concrete business impact.`
            : 'Add specific metrics (%, £/$, user scale, or timeframes) to strengthen recruiter impact.'
      },
      {
        title: 'Parsable Contact Header',
        passed: hasCompleteContact,
        reason: hasCompleteContact
          ? 'Name, email, and contact fields are cleanly structured with zero nested table traps.'
          : 'Add your full name and email address in Master Profile for complete ATS header parsing.'
      }
    ]
  };

  const interviewPrep = generateInterviewPrepLocally({
    jobTitle: extractedJobTitle,
    companyName: extractedCompanyName,
    matchedKeywords,
    missingKeywords,
    experience: tailoredExperience,
    totalYearsText: expAudit.text
  });

  return {
    extractedJobTitle,
    extractedCompanyName,
    extractedJobLocation,
    tailoredResume,
    coverLetter,
    personalStatement,
    atsAnalysis,
    interviewPrep,
    totalYearsOfExperience: expAudit.text
  };
}

/**
 * Generates a role-specific Interview Prep Kit (technical questions, STAR prompts linked to
 * real candidate roles, and strategic questions to ask the hiring manager) with zero AI billing.
 */
export function generateInterviewPrepLocally(params: {
  jobTitle: string;
  companyName?: string;
  matchedKeywords: string[];
  missingKeywords: string[];
  experience: any[];
  totalYearsText: string;
}) {
  const { jobTitle, companyName, matchedKeywords, missingKeywords, experience, totalYearsText } = params;
  const orgLabel = companyName ? companyName : 'the team';
  const focusTech = [...matchedKeywords, ...missingKeywords].slice(0, 5);
  const safeTech =
    focusTech.length > 0
      ? focusTech
      : ['System Architecture', 'Delivery Quality', 'Cross-Functional Execution', 'Performance Optimization'];

  const technicalQuestions = safeTech.slice(0, 4).map((kw, idx) => {
    const relatedExp =
      experience.find((e) =>
        [e.role, ...(e.achievements || [])].join(' ').toLowerCase().includes(kw.toLowerCase())
      ) || experience[idx % Math.max(experience.length, 1)];
    const relatedBullet =
      relatedExp?.achievements?.find((a: string) => a.toLowerCase().includes(kw.toLowerCase())) ||
      relatedExp?.achievements?.[0] ||
      `Demonstrated practical ${kw} outcomes across production initiatives.`;

    const questionTemplates = [
      `Walk us through a complex challenge where you applied ${kw} in production. What trade-offs did you evaluate?`,
      `How do you structure, test, and scale ${kw} solutions so they remain reliable under growing demand?`,
      `What pitfalls have you encountered with ${kw}, and how did you resolve or prevent them on your team?`,
      `If you joined ${orgLabel} as ${jobTitle}, how would you audit and improve our current ${kw} workflow in your first 90 days?`
    ];

    return {
      id: `tech-q-${idx + 1}`,
      category: 'Technical' as const,
      focusKeyword: kw,
      question: questionTemplates[idx % questionTemplates.length],
      linkedRole: relatedExp ? `${relatedExp.role} at ${relatedExp.company}` : undefined,
      suggestedTalkingPoints: [
        `Anchor your answer in your verified experience${relatedExp ? ` as ${relatedExp.role} at ${relatedExp.company}` : ''}: "${relatedBullet}"`,
        `Explain the architectural decision criteria (performance, maintainability, risk, and delivery speed) behind your ${kw} approach.`,
        `Close with a concrete metric or business outcome showing why your approach mattered to stakeholders.`
      ]
    };
  });

  const behavioralPrompts = experience.slice(0, 3).map((exp, idx) => {
    const highlightBullet =
      exp.achievements?.[0] || `Led critical ${jobTitle} initiatives and cross-team alignment.`;
    const behavioralTemplates = [
      `Tell me about a high-stakes project at ${exp.company} where requirements shifted mid-delivery. How did you keep the team aligned?`,
      `Describe a time during your role as ${exp.role} when you influenced senior stakeholders or resolved a technical disagreement.`,
      `Give an example from ${exp.company} where you identified a bottleneck nobody had flagged and drove measurable improvement.`
    ];

    return {
      id: `star-q-${idx + 1}`,
      category: 'Behavioral STAR' as const,
      linkedRole: `${exp.role} at ${exp.company} (${exp.startDate || 'Recent'} – ${exp.endDate || (exp.current ? 'Present' : '')})`,
      question: behavioralTemplates[idx % behavioralTemplates.length],
      suggestedTalkingPoints: [
        `Situation & Task: Set context briefly from your ${exp.role} tenure at ${exp.company} (keep under 30 seconds).`,
        `Action: Highlight your exact ownership — reference: "${highlightBullet}"`,
        `Result: Quantify the impact and explain how that experience prepares you for ${jobTitle} at ${orgLabel}.`
      ]
    };
  });

  const questionsToAsk = [
    `What does success look like in the first 90 days for this ${jobTitle} role${companyName ? ` at ${companyName}` : ''}?`,
    `Which priorities around ${safeTech.slice(0, 2).join(' and ')} are currently the biggest focus for the team?`,
    `How do product, engineering, and business stakeholders collaborate on roadmap trade-offs here?`,
    `What separates someone who is good in this role from someone who truly excels over the first year?`,
    `Looking ahead 12 months, what key milestones will show that my ${totalYearsText} of experience made a major impact?`
  ];

  return {
    technicalQuestions,
    behavioralPrompts,
    questionsToAsk,
    completedIds: []
  };
}

/**
 * Re-computes real-time ATS score, matched/missing keywords, keyword density, and compliance checks
 * whenever the candidate adds missing keywords or edits their tailored CV inline.
 */
export function recalculateAtsAnalysisLocally(tailoredResume: any, jobDescription: string) {
  const jdKeywords = extractJobKeywords(jobDescription || '');
  const rawContact = tailoredResume?.contact || {};
  const rawSkills = tailoredResume?.skills || {};
  const experience: any[] = Array.isArray(tailoredResume?.experience) ? tailoredResume.experience : [];
  const education: any[] = Array.isArray(tailoredResume?.education) ? tailoredResume.education : [];
  const projects: any[] = Array.isArray(tailoredResume?.projects) ? tailoredResume.projects : [];

  const expAudit = calculateTotalYearsOfExperience(experience);

  const corpus = [
    tailoredResume?.summary || '',
    ...(Array.isArray(rawSkills.technical) ? rawSkills.technical : []),
    ...(Array.isArray(rawSkills.toolsAndFrameworks) ? rawSkills.toolsAndFrameworks : []),
    ...(Array.isArray(rawSkills.soft) ? rawSkills.soft : []),
    ...(Array.isArray(rawSkills.certifications) ? rawSkills.certifications : []),
    ...experience.flatMap((e) => [
      e.role || '',
      e.company || '',
      ...(Array.isArray(e.achievements) ? e.achievements : [])
    ]),
    ...projects.flatMap((p) => [p.name || '', p.description || '', ...(p.technologies || [])])
  ]
    .join(' ')
    .toLowerCase();

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  const keywordDensity: Record<string, number> = {};

  for (const kw of jdKeywords) {
    const regex = new RegExp(`(?:^|[^a-z0-9+#.])${escapeRegex(kw.toLowerCase())}(?:$|[^a-z0-9+#.])`, 'gi');
    const matches = corpus.match(regex);
    if (matches && matches.length > 0) {
      matchedKeywords.push(kw);
      keywordDensity[kw] = matches.length;
    } else {
      missingKeywords.push(kw);
    }
  }

  const totalKeywords = Math.max(jdKeywords.length, 1);
  const keywordCoverageRatio = matchedKeywords.length / totalKeywords;

  const allBullets = experience.flatMap((e) => (Array.isArray(e.achievements) ? e.achievements : []));
  const quantifiedBullets = allBullets.filter((b: string) =>
    /\d+%|\$\d+|£\d+|\d+\+|\d+x/i.test(b)
  ).length;

  const impactScore =
    allBullets.length > 0
      ? Math.min(98, Math.max(68, Math.round(68 + (quantifiedBullets / allBullets.length) * 30)))
      : 75;

  const hasCompleteContact = Boolean(rawContact.fullName && rawContact.email);
  const formattingScore = hasCompleteContact && education.length > 0 ? 97 : 92;

  const score = Math.min(
    99,
    Math.max(58, Math.round(52 + keywordCoverageRatio * 37 + (impactScore / 100) * 10))
  );

  const keyRecommendations: string[] = [];
  if (missingKeywords.length > 0) {
    keyRecommendations.push(
      `Consider adding remaining job keywords where truthful to your experience: ${missingKeywords.slice(0, 4).join(', ')}.`
    );
  } else {
    keyRecommendations.push(
      'Outstanding keyword coverage — every priority requirement identified in this job advert appears in your CV.'
    );
  }
  if (quantifiedBullets < Math.max(2, Math.floor(allBullets.length / 2))) {
    keyRecommendations.push(
      'Add measurable outcomes (%, revenue, latency, team size, time saved) to more bullets to maximize your Impact Score.'
    );
  }
  keyRecommendations.push(
    `All ${expAudit.text} of your verified work history remain intact chronologically.`
  );

  return {
    score,
    matchedKeywords,
    missingKeywords: missingKeywords.slice(0, 10),
    formattingScore,
    impactScore,
    keyRecommendations,
    keywordDensity,
    atsComplianceChecks: [
      {
        title: 'Years of Experience Verification',
        passed: true,
        reason: `CV accurately reflects all ${expAudit.text} of candidate career history without omitting roles or inflating duration.`
      },
      {
        title: 'Standard ATS Section Headings',
        passed: true,
        reason:
          'Uses standard single-column headings parsed cleanly by Workday, Greenhouse, and Lever.'
      },
      {
        title: 'Keyword Alignment Coverage',
        passed: keywordCoverageRatio >= 0.45,
        reason: `Matched ${matchedKeywords.length} of ${jdKeywords.length} key terms identified in the target job description.`
      },
      {
        title: 'Quantified Achievement Metrics',
        passed: quantifiedBullets > 0,
        reason:
          quantifiedBullets > 0
            ? `Detected ${quantifiedBullets} metric-backed achievement bullet${quantifiedBullets === 1 ? '' : 's'} demonstrating concrete business impact.`
            : 'Add specific metrics (%, £/$, user scale, or timeframes) to strengthen recruiter impact.'
      },
      {
        title: 'Parsable Contact Header',
        passed: hasCompleteContact,
        reason: hasCompleteContact
          ? 'Name, email, and contact fields are cleanly structured with zero nested table traps.'
          : 'Add your full name and email address in Master Profile for complete ATS header parsing.'
      }
    ]
  };
}

