import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import { calculateTotalYearsOfExperience } from '../src/utils/experienceCalculator.ts';

const SECTION_PATTERNS: Array<{
  key: 'summary' | 'experience' | 'education' | 'skills' | 'projects' | 'certifications';
  regex: RegExp;
}> = [
  {
    key: 'summary',
    regex: /^(?:professional\s+summary|executive\s+summary|summary|profile|about\s+me|career\s+summary|personal\s+profile|objective|overview)$/i
  },
  {
    key: 'experience',
    regex: /^(?:work\s+experience|professional\s+experience|employment\s+history|career\s+history|experience|work\s+history|relevant\s+experience)$/i
  },
  {
    key: 'education',
    regex: /^(?:education|academic\s+background|qualifications|education\s*(?:&|and)\s*qualifications|academic\s+qualifications)$/i
  },
  {
    key: 'skills',
    regex: /^(?:skills|technical\s+skills|core\s+competencies|key\s+skills|skills\s*(?:&|and)\s*technologies|competencies|technologies|tech\s+stack|areas\s+of\s+expertise)$/i
  },
  {
    key: 'projects',
    regex: /^(?:projects|selected\s+projects|key\s+projects|personal\s+projects|notable\s+projects)$/i
  },
  {
    key: 'certifications',
    regex: /^(?:certifications|licenses\s*(?:&|and)\s*certifications|credentials|courses\s*(?:&|and)\s*certifications|awards\s*(?:&|and)\s*certifications)$/i
  }
];

const TOOLS_AND_FRAMEWORKS_KEYWORDS = new Set([
  'react', 'react.js', 'next.js', 'nextjs', 'vue', 'vue.js', 'angular', 'svelte', 'redux',
  'node.js', 'nodejs', 'express', 'nestjs', 'django', 'flask', 'fastapi', 'spring', 'spring boot',
  'laravel', 'rails', 'ruby on rails', 'tailwind', 'tailwind css', 'bootstrap', 'sass', 'less',
  'docker', 'kubernetes', 'k8s', 'terraform', 'ansible', 'jenkins', 'github actions', 'gitlab ci',
  'circleci', 'aws', 'azure', 'gcp', 'google cloud', 'firebase', 'supabase', 'vercel', 'netlify',
  'webpack', 'vite', 'babel', 'jest', 'cypress', 'playwright', 'vitest', 'storybook', 'figma',
  'jira', 'confluence', 'git', 'github', 'gitlab', 'bitbucket', 'postman', 'swagger', 'kafka',
  'rabbitmq', 'redis', 'elasticsearch', 'datadog', 'grafana', 'prometheus', 'tableau', 'power bi',
  'salesforce', 'hubspot', 'sap', 'excel', 'photoshop', 'illustrator', 'flutter', 'react native',
  'swiftui', 'jetpack compose', 'prisma', 'drizzle', 'sequelize', 'typeorm', 'mongoose', 'graphql'
]);

const SOFT_SKILL_KEYWORDS = new Set([
  'leadership', 'communication', 'teamwork', 'collaboration', 'problem solving', 'problem-solving',
  'critical thinking', 'time management', 'project management', 'agile', 'scrum', 'kanban',
  'mentoring', 'mentorship', 'stakeholder management', 'strategic planning', 'adaptability',
  'conflict resolution', 'negotiation', 'decision making', 'cross-functional collaboration',
  'presentation', 'coaching', 'analytical thinking', 'attention to detail', 'customer service',
  'client relations', 'organization', 'organizational skills', 'creativity', 'emotional intelligence'
]);

const DATE_RANGE_REGEX =
  /((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|\d{1,2}\/\d{4}|\b(?:19|20)\d{2}\b)\s*(?:-|–|—|to)\s*((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|\d{1,2}\/\d{4}|\b(?:19|20)\d{2}\b|Present|Current|Now)/i;

const DEGREE_REGEX =
  /\b(B\.?Sc\.?|M\.?Sc\.?|B\.?A\.?|M\.?A\.?|B\.?Eng\.?|M\.?Eng\.?|M\.?B\.?A\.?|Ph\.?D\.?|Bachelor(?:'s)?|Master(?:'s)?|Doctorate|Associate(?:'s)?|Diploma|HND|BTEC|Certificate|Postgraduate)\b/i;

/**
 * Extracts raw plain text from a PDF buffer, DOCX buffer, or direct text payload.
 */
export async function extractTextFromUploadedResume(payload: {
  rawText?: string;
  fileBase64?: string;
  fileMimeType?: string;
  fileName?: string;
}): Promise<string> {
  if (payload.rawText && payload.rawText.trim()) {
    return payload.rawText.trim();
  }

  if (!payload.fileBase64) {
    throw new Error('Please upload a CV file or paste your resume text.');
  }

  const buffer = Buffer.from(payload.fileBase64, 'base64');
  const mime = (payload.fileMimeType || '').toLowerCase();
  const name = (payload.fileName || '').toLowerCase();

  // PDF extraction using pdf-parse v2
  if (mime.includes('pdf') || name.endsWith('.pdf')) {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      const extracted = (result?.text || '').trim();
      if (!extracted) {
        throw new Error(
          'No selectable text was found in this PDF (it may be a scanned image). Please upload a text-based PDF, DOCX, or paste your CV text.'
        );
      }
      return extracted;
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  // DOCX extraction using mammoth
  if (
    mime.includes('wordprocessingml') ||
    mime.includes('msword') ||
    name.endsWith('.docx')
  ) {
    const result = await mammoth.extractRawText({ buffer });
    const extracted = (result?.value || '').trim();
    if (!extracted) {
      throw new Error('Could not read text from this Word document. Please paste your resume text instead.');
    }
    return extracted;
  }

  // Plain text fallback
  const utf8Text = buffer.toString('utf8').trim();
  if (!utf8Text) {
    throw new Error('The uploaded file appears empty. Please try another file or paste your resume text.');
  }
  return utf8Text;
}

function cleanLine(line: string): string {
  return line.replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeSectionHeading(line: string): string {
  return line
    .replace(/^[\-\–\—•●▪︎\*\#\d\.\)\s]+/, '')
    .replace(/[:\-–—\s]+$/, '')
    .trim();
}

function detectSectionKey(
  line: string
): 'summary' | 'experience' | 'education' | 'skills' | 'projects' | 'certifications' | null {
  const cleaned = normalizeSectionHeading(line);
  if (!cleaned || cleaned.length > 48) return null;
  for (const item of SECTION_PATTERNS) {
    if (item.regex.test(cleaned)) {
      return item.key;
    }
  }
  return null;
}

function extractContactInfo(headerLines: string[], fullText: string) {
  const emailMatch = fullText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneMatch = fullText.match(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}(?:[\s.-]?\d{1,4})?/
  );
  const linkedinMatch = fullText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i);
  const githubMatch = fullText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+/i);

  // Portfolio URL (exclude linkedin, github, email domains)
  const urls = fullText.match(/https?:\/\/[^\s,;|)]+/gi) || [];
  const portfolioUrl =
    urls.find(
      (u) => !/linkedin\.com|github\.com|mailto:/i.test(u)
    ) || '';

  // UK Postcode or US ZIP
  const ukPostCode = fullText.match(/\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/i)?.[0] || '';
  const usZip = !ukPostCode ? fullText.match(/\b\d{5}(?:-\d{4})?\b/)?.[0] || '' : '';
  const postCode = ukPostCode || usZip;

  // Country detection
  const countryMatch = fullText.match(
    /\b(United Kingdom|UK|United States|USA|Canada|Australia|Germany|France|Ireland|Netherlands|Nigeria|India|Singapore)\b/i
  );
  const country = countryMatch
    ? countryMatch[1].toUpperCase() === 'UK'
      ? 'United Kingdom'
      : countryMatch[1].toUpperCase() === 'USA'
      ? 'United States'
      : countryMatch[1]
    : '';

  // Full name heuristic: first clean line in header without email/phone/url/heading keywords
  let fullName = '';
  for (const line of headerLines.slice(0, 6)) {
    if (
      line.length >= 3 &&
      line.length <= 55 &&
      !line.includes('@') &&
      !/https?:\/\/|linkedin|github|curriculum vitae|resume|\d{4}/i.test(line) &&
      /^[A-Za-z][A-Za-z\s.'-]+$/.test(line) &&
      line.split(/\s+/).length >= 2 &&
      line.split(/\s+/).length <= 5
    ) {
      fullName = line;
      break;
    }
  }

  // Location heuristic from header lines
  let location = '';
  const locationLine = headerLines.slice(0, 8).find((l) => {
    if (l === fullName) return false;
    return /\b(London|Manchester|Birmingham|Edinburgh|Bristol|Leeds|New York|San Francisco|Austin|Seattle|Toronto|Dublin|Berlin|Remote|UK|USA|CA|NY|TX|England|Scotland)\b/i.test(
      l
    );
  });
  if (locationLine) {
    // Extract segment containing the city/location if pipe-separated
    const segments = locationLine.split(/[|•·]/).map((s) => s.trim());
    const locSeg = segments.find(
      (s) =>
        !s.includes('@') &&
        !/https?:\/\/|linkedin|github/i.test(s) &&
        !/^\+?\d[\d\s()-]{6,}$/.test(s) &&
        s.length <= 50
    );
    location = locSeg || '';
  }

  return {
    fullName,
    email: emailMatch ? emailMatch[0].trim() : '',
    phone: phoneMatch && phoneMatch[0].replace(/\D/g, '').length >= 7 ? phoneMatch[0].trim() : '',
    location,
    address: '',
    postCode,
    country,
    linkedin: linkedinMatch ? linkedinMatch[0].trim() : '',
    github: githubMatch ? githubMatch[0].trim() : '',
    portfolio: portfolioUrl.trim()
  };
}

function parseExperienceSection(lines: string[]) {
  const experiences: Array<{
    id: string;
    company: string;
    role: string;
    location: string;
    startDate: string;
    endDate: string;
    current: boolean;
    achievements: string[];
  }> = [];

  let currentExp: (typeof experiences)[number] | null = null;

  const pushCurrent = () => {
    if (currentExp) {
      if (currentExp.achievements.length === 0) {
        currentExp.achievements.push(
          `Delivered core objectives and measurable improvements as ${currentExp.role}.`
        );
      }
      experiences.push(currentExp);
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    const dateMatch = line.match(DATE_RANGE_REGEX);
    const isBullet = /^[•●▪︎◦\-\*]\s+/.test(line);

    if (dateMatch && !isBullet) {
      pushCurrent();

      const startDate = dateMatch[1].trim();
      const endDate = dateMatch[2].trim();
      const isCurrent = /present|current|now/i.test(endDate);

      // Remove date portion from line to inspect remaining role/company text
      const withoutDate = line
        .replace(dateMatch[0], '')
        .replace(/[|•·,()\s]+$/g, '')
        .replace(/^[|•·,()\s]+/g, '')
        .trim();

      let role = '';
      let company = '';
      let location = '';

      if (withoutDate) {
        const parts = withoutDate.split(/\s*(?:\||—|–| - | at | @ )\s*/i).filter(Boolean);
        role = parts[0] || '';
        company = parts[1] || '';
        location = parts[2] || '';
      }

      // If previous non-bullet line looks like the header for this date line
      if (!role && i > 0) {
        const prev = lines[i - 1];
        if (prev && !/^[•●▪︎◦\-\*]/.test(prev) && !DATE_RANGE_REGEX.test(prev) && prev.length < 90) {
          const prevParts = prev.split(/\s*(?:\||—|–| - | at | @ )\s*/i).filter(Boolean);
          role = prevParts[0] || prev;
          company = prevParts[1] || company;
          // Remove accidentally captured header line from previous role's achievements
          if (experiences.length > 0) {
            const last = experiences[experiences.length - 1];
            if (last.achievements[last.achievements.length - 1] === prev) {
              last.achievements.pop();
            }
          }
        }
      }

      // If next line looks like company/role subtitle (short, not bullet, not date)
      if ((!company || !role) && i + 1 < lines.length) {
        const next = lines[i + 1];
        if (
          next &&
          !/^[•●▪︎◦\-\*]/.test(next) &&
          !DATE_RANGE_REGEX.test(next) &&
          next.length < 85
        ) {
          const nextParts = next.split(/\s*(?:\||—|–| - |,)\s*/).filter(Boolean);
          if (!role) {
            role = nextParts[0] || 'Professional Role';
            company = nextParts[1] || company;
          } else if (!company) {
            company = nextParts[0] || 'Organization';
            location = nextParts[1] || location;
          }
          i++;
        }
      }

      currentExp = {
        id: `exp-${experiences.length + 1}-${Date.now()}`,
        company: company || 'Organization',
        role: role || 'Professional Role',
        location,
        startDate,
        endDate: isCurrent ? 'Present' : endDate,
        current: isCurrent,
        achievements: []
      };
    } else if (currentExp) {
      const cleanedBullet = line.replace(/^[•●▪︎◦\-\*]\s*/, '').trim();
      if (cleanedBullet.length > 8) {
        currentExp.achievements.push(cleanedBullet);
      }
    }
  }

  pushCurrent();
  return experiences;
}

function parseEducationSection(lines: string[]) {
  const education: Array<{
    id: string;
    institution: string;
    degree: string;
    fieldOfStudy: string;
    startDate: string;
    endDate: string;
    location: string;
    gpa: string;
  }> = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    const hasDegree = DEGREE_REGEX.test(line);
    const hasInstitution = /\b(University|College|Institute|School|Academy|Polytechnic)\b/i.test(line);

    if (hasDegree || hasInstitution) {
      const dateMatch = line.match(DATE_RANGE_REGEX);
      const singleYear = !dateMatch ? line.match(/\b(19|20)\d{2}\b/) : null;
      const cleaned = line
        .replace(DATE_RANGE_REGEX, '')
        .replace(/\b(19|20)\d{2}\b/, '')
        .replace(/[|•·\s]+$/g, '')
        .trim();

      let degree = '';
      let fieldOfStudy = '';
      let institution = '';

      if (hasDegree && hasInstitution) {
        const parts = cleaned.split(/\s*(?:\||—|–| - |,| at )\s*/i).filter(Boolean);
        degree = parts.find((p) => DEGREE_REGEX.test(p)) || parts[0] || '';
        institution =
          parts.find((p) => /\b(University|College|Institute|School|Academy|Polytechnic)\b/i.test(p)) ||
          parts[1] ||
          '';
      } else if (hasDegree) {
        degree = cleaned;
        if (i + 1 < lines.length && /\b(University|College|Institute|School|Academy)\b/i.test(lines[i + 1])) {
          institution = lines[i + 1].replace(DATE_RANGE_REGEX, '').trim();
          i++;
        }
      } else {
        institution = cleaned;
        if (i + 1 < lines.length && DEGREE_REGEX.test(lines[i + 1])) {
          degree = lines[i + 1].replace(DATE_RANGE_REGEX, '').trim();
          i++;
        }
      }

      const inMatch = degree.match(/\bin\s+(.+)$/i);
      if (inMatch) {
        fieldOfStudy = inMatch[1].trim();
        degree = degree.replace(/\bin\s+.+$/i, '').trim();
      }

      education.push({
        id: `edu-${education.length + 1}-${Date.now()}`,
        institution: institution || 'University / Institution',
        degree: degree || 'Degree',
        fieldOfStudy,
        startDate: dateMatch ? dateMatch[1].trim() : '',
        endDate: dateMatch ? dateMatch[2].trim() : singleYear ? singleYear[0] : '',
        location: '',
        gpa: ''
      });
    }
  }

  return education;
}

function parseSkillsSection(skillLines: string[], certLines: string[], fullText: string) {
  const technical: string[] = [];
  const toolsAndFrameworks: string[] = [];
  const soft: string[] = [];
  const certifications: string[] = [];

  const seen = new Set<string>();
  const addSkill = (raw: string) => {
    const cleaned = raw
      .replace(/^[•●▪︎◦\-\*]\s*/, '')
      .replace(/^(?:technical\s+skills|skills|languages|frameworks|tools|soft\s+skills|cloud|databases)\s*:\s*/i, '')
      .trim();
    if (!cleaned || cleaned.length < 2 || cleaned.length > 48) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);

    if (SOFT_SKILL_KEYWORDS.has(key)) {
      soft.push(cleaned);
    } else if (TOOLS_AND_FRAMEWORKS_KEYWORDS.has(key)) {
      toolsAndFrameworks.push(cleaned);
    } else {
      technical.push(cleaned);
    }
  };

  for (const line of skillLines) {
    const withoutLabel = line.replace(/^[A-Za-z\s&/]+:\s*/, '');
    const tokens = withoutLabel.split(/[,|•·;/]+/);
    for (const token of tokens) {
      addSkill(token);
    }
  }

  for (const line of certLines) {
    const cleaned = line.replace(/^[•●▪︎◦\-\*]\s*/, '').trim();
    if (cleaned.length >= 3) {
      certifications.push(cleaned);
    }
  }

  // If skills section was sparse, scan full text for well-known skills
  if (technical.length + toolsAndFrameworks.length < 4) {
    const commonScan = [
      'JavaScript', 'TypeScript', 'Python', 'Java', 'C#', 'Go', 'SQL', 'PostgreSQL', 'MySQL',
      'MongoDB', 'React', 'Next.js', 'Node.js', 'Express', 'Angular', 'Vue.js', 'Tailwind CSS',
      'Docker', 'Kubernetes', 'AWS', 'Azure', 'Google Cloud', 'Firebase', 'GraphQL', 'REST APIs',
      'Git', 'CI/CD', 'Agile', 'Scrum', 'Leadership', 'Project Management', 'Data Analysis',
      'Excel', 'Power BI', 'Tableau', 'Figma', 'Product Strategy', 'Stakeholder Management'
    ];
    for (const skill of commonScan) {
      const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(?:^|[\\s,;/|(])${escaped}(?:$|[\\s,;/|).])`, 'i');
      if (regex.test(fullText)) {
        addSkill(skill);
      }
    }
  }

  return {
    technical: technical.slice(0, 20),
    toolsAndFrameworks: toolsAndFrameworks.slice(0, 20),
    soft: soft.slice(0, 12),
    certifications: certifications.slice(0, 10)
  };
}

/**
 * Deterministic, zero-billing CV parser that extracts Contact, Summary, Experience,
 * Education, Skills, Projects, Strengths, and Verified Years of Experience.
 */
export function parseResumeLocally(rawText: string) {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(cleanLine)
    .filter(Boolean);

  const sections: Record<
    'header' | 'summary' | 'experience' | 'education' | 'skills' | 'projects' | 'certifications',
    string[]
  > = {
    header: [],
    summary: [],
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: []
  };

  let currentSection: keyof typeof sections = 'header';
  for (const line of lines) {
    const detected = detectSectionKey(line);
    if (detected) {
      currentSection = detected;
      continue;
    }
    sections[currentSection].push(line);
  }

  const contact = extractContactInfo(sections.header, rawText);
  const experience = parseExperienceSection(
    sections.experience.length > 0 ? sections.experience : lines
  );
  const education = parseEducationSection(
    sections.education.length > 0 ? sections.education : lines
  );
  const skills = parseSkillsSection(sections.skills, sections.certifications, rawText);

  const expAudit = calculateTotalYearsOfExperience(experience);

  // Build summary from Summary section or infer concisely from top experience/skills
  let summary = sections.summary.join(' ').trim();
  if (!summary && experience.length > 0) {
    const primaryRole = experience[0].role;
    const topSkills = [...skills.technical, ...skills.toolsAndFrameworks].slice(0, 4).join(', ');
    summary = `${primaryRole} with ${expAudit.text} of verified professional experience${
      topSkills ? ` specializing in ${topSkills}` : ''
    }. Proven track record delivering measurable business and technical outcomes.`;
  }

  // Extract projects if present
  const projects = sections.projects
    .filter((l) => l.length > 6)
    .slice(0, 5)
    .map((line, idx) => {
      const [name, ...rest] = line.replace(/^[•●▪︎◦\-\*]\s*/, '').split(/[:\-–—]/);
      return {
        id: `proj-${idx + 1}-${Date.now()}`,
        name: (name || `Project ${idx + 1}`).trim(),
        description: rest.join(' - ').trim() || line,
        technologies: skills.toolsAndFrameworks.slice(0, 3),
        link: ''
      };
    });

  // Synthesize core candidate strengths
  const strengths: string[] = [];
  if (expAudit.yearsNum > 0) {
    strengths.push(`${expAudit.text} of verified industry experience across ${experience.length} role${experience.length === 1 ? '' : 's'}`);
  }
  if (skills.technical.length > 0) {
    strengths.push(`Core technical expertise in ${skills.technical.slice(0, 4).join(', ')}`);
  }
  if (skills.toolsAndFrameworks.length > 0) {
    strengths.push(`Hands-on proficiency with ${skills.toolsAndFrameworks.slice(0, 4).join(', ')}`);
  }
  const metricBullet = experience
    .flatMap((e) => e.achievements)
    .find((a) => /\d+%|\$\d+|£\d+|\d+\+/.test(a));
  if (metricBullet) {
    strengths.push(metricBullet.length > 110 ? metricBullet.slice(0, 107) + '...' : metricBullet);
  } else if (skills.soft.length > 0) {
    strengths.push(`Strong interpersonal strengths in ${skills.soft.slice(0, 3).join(', ')}`);
  }

  return {
    contact,
    summary,
    experience,
    education,
    skills,
    projects,
    strengths: strengths.slice(0, 4),
    totalYearsOfExperience: expAudit.text,
    calculatedYears: expAudit.yearsNum
  };
}
