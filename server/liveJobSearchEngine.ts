export interface LiveJobResult {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: 'Remote' | 'Hybrid' | 'On-site';
  salaryRange: string;
  experienceRequired: string;
  matchScore: number;
  description: string;
  matchedSkills: string[];
  source: string;
  isDirectEmployer: boolean;
  companyCareersUrl: string;
  postedDate: string;
  urgency: string;
  applyUrl: string;
  portalLinks: {
    companySite: string;
    linkedin: string;
    indeed: string;
    googleJobs: string;
    reed?: string;
  };
}

export interface AgencyResult {
  id: string;
  name: string;
  website: string;
  contactUrl: string;
  specialization: string;
  location: string;
  description: string;
  rolesTypicallyPlaced: string[];
  contactEmail: string;
  contactPhone: string;
  directOutreachTip: string;
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function formatRelativeDate(dateInput?: string | number): string {
  if (!dateInput) return 'Active';
  const parsed =
    typeof dateInput === 'number'
      ? new Date(dateInput > 1e12 ? dateInput : dateInput * 1000)
      : new Date(dateInput);
  if (isNaN(parsed.getTime())) return 'Active';

  const diffDays = Math.max(0, Math.floor((Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 30) return `${diffDays} days ago`;
  return `${Math.floor(diffDays / 30)} mo ago`;
}

async function fetchWithTimeout(url: string, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'ZapApply-JobSearch/1.0' }
    });
  } finally {
    clearTimeout(timer);
  }
}

function computeJobMatchScore(
  jobText: string,
  searchTerms: string[],
  candidateSkills: string[],
  targetLocation: string,
  jobLocation: string
): { score: number; matchedSkills: string[] } {
  const lower = jobText.toLowerCase();
  let score = 74;

  for (const term of searchTerms) {
    if (term.length >= 2 && lower.includes(term.toLowerCase())) {
      score += 6;
    }
  }

  const matchedSkills: string[] = [];
  for (const skill of candidateSkills) {
    if (skill.length >= 2 && lower.includes(skill.toLowerCase())) {
      matchedSkills.push(skill);
      score += 3;
    }
  }

  if (
    targetLocation &&
    jobLocation &&
    (jobLocation.toLowerCase().includes(targetLocation.split(',')[0].trim().toLowerCase()) ||
      /remote|worldwide|anywhere|uk|europe/i.test(jobLocation))
  ) {
    score += 4;
  }

  return {
    score: Math.min(98, Math.max(76, score)),
    matchedSkills: matchedSkills.slice(0, 5)
  };
}

/**
 * Fetches live openings from Remotive (free, no-key public jobs API).
 */
async function fetchRemotiveJobs(query: string): Promise<any[]> {
  try {
    const res = await fetchWithTimeout(
      `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=12`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.jobs) ? data.jobs : [];
  } catch {
    return [];
  }
}

/**
 * Fetches live openings from Arbeitnow (free, no-key public jobs API).
 */
async function fetchArbeitnowJobs(): Promise<any[]> {
  try {
    const res = await fetchWithTimeout('https://www.arbeitnow.com/api/job-board-api?page=1');
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.data) ? data.data : [];
  } catch {
    return [];
  }
}

/**
 * Fetches live corporate openings from The Muse (free, no-key public jobs API).
 */
async function fetchTheMuseJobs(location: string): Promise<any[]> {
  try {
    const params = new URLSearchParams({ page: '1' });
    if (/london/i.test(location)) params.set('location', 'London, United Kingdom');
    else if (/new york/i.test(location)) params.set('location', 'New York, NY');
    else if (/san francisco/i.test(location)) params.set('location', 'San Francisco, CA');
    else if (/remote/i.test(location)) params.set('location', 'Flexible / Remote');

    const res = await fetchWithTimeout(`https://www.themuse.com/api/public/jobs?${params.toString()}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.results) ? data.results : [];
  } catch {
    return [];
  }
}

function buildRecruitmentAgencies(
  detectedTitle: string,
  detectedYears: string,
  detectedLocation: string,
  isUK: boolean
): AgencyResult[] {
  const ukAgencies: AgencyResult[] = [
    {
      id: 'agency-hays',
      name: 'Hays Specialist Recruitment',
      website: 'https://www.hays.co.uk/technology',
      contactUrl: 'https://www.hays.co.uk/job-search',
      specialization: 'Technology, Engineering, Finance & Corporate Leadership',
      location: 'London & Nationwide UK',
      description:
        'Leading UK recruitment consultancy connecting experienced professionals directly with enterprise and FTSE hiring managers.',
      rolesTypicallyPlaced: [detectedTitle, 'Senior Specialist', 'Technical Lead'],
      contactEmail: 'uk.technology@hays.com',
      contactPhone: '+44 20 7259 8870',
      directOutreachTip: `Reference your verified ${detectedYears} of experience and attach your ATS-tailored CV when contacting their regional desk.`
    },
    {
      id: 'agency-michaelpage',
      name: 'Michael Page Recruitment',
      website: 'https://www.michaelpage.co.uk',
      contactUrl: 'https://www.michaelpage.co.uk/submit-cv',
      specialization: 'Permanent & Contract Digital, Tech, Finance & Operations',
      location: 'London, Manchester, Bristol & Edinburgh',
      description:
        'Premier specialist consultancy placing mid-to-senior talent directly into permanent and interim roles across the UK.',
      rolesTypicallyPlaced: [detectedTitle, 'Lead Consultant', 'Department Manager'],
      contactEmail: 'technology@michaelpage.com',
      contactPhone: '+44 20 7269 2200',
      directOutreachTip:
        'Include your preferred work mode (Remote/Hybrid), notice period, and target salary band in your intro email.'
    },
    {
      id: 'agency-oliverbernard',
      name: 'Oliver Bernard Headhunters',
      website: 'https://www.oliverbernard.com',
      contactUrl: 'https://www.oliverbernard.com/jobs',
      specialization: 'Software Engineering, Product, Cloud, Data & DevOps',
      location: 'London & Remote UK',
      description:
        'Boutique specialist agency partnering directly with high-growth scaleups, fintech leaders, and engineering-first teams.',
      rolesTypicallyPlaced: [detectedTitle, 'Staff Engineer', 'Product Lead'],
      contactEmail: 'info@oliverbernard.com',
      contactPhone: '+44 20 7078 6800',
      directOutreachTip:
        'Reach out directly for unadvertised roles at London and remote UK scaleups matching your exact tech stack.'
    },
    {
      id: 'agency-roberthalf',
      name: 'Robert Half UK Talent Solutions',
      website: 'https://www.roberthalf.co.uk',
      contactUrl: 'https://www.roberthalf.co.uk/submit-your-cv',
      specialization: 'Technology, Finance, Risk & Digital Transformation',
      location: 'London, Birmingham & Regional Hubs',
      description:
        'Global talent firm placing verified professionals directly with hiring managers across permanent and project mandates.',
      rolesTypicallyPlaced: [detectedTitle, 'Systems Specialist', 'Senior Analyst'],
      contactEmail: 'recruitment@roberthalf.co.uk',
      contactPhone: '+44 20 7389 6900',
      directOutreachTip:
        'Send your tailored STAR summary alongside your CV so consultants can pitch your concrete results directly to clients.'
    },
    {
      id: 'agency-harveynash',
      name: 'Harvey Nash Talent & Executive',
      website: 'https://www.harveynash.co.uk',
      contactUrl: 'https://www.harveynash.co.uk/jobs',
      specialization: 'Enterprise Technology, Architecture & Executive Placement',
      location: 'London, Leeds & Remote UK',
      description:
        'Established technology and leadership recruiter working closely with CIOs, CTOs, and digital transformation directors.',
      rolesTypicallyPlaced: [detectedTitle, 'Principal Specialist', 'Engineering Manager'],
      contactEmail: 'info@harveynash.com',
      contactPhone: '+44 20 7333 0033',
      directOutreachTip:
        'Highlight measurable business outcomes and team leadership scope in the first three lines of your outreach email.'
    }
  ];

  const globalAgencies: AgencyResult[] = [
    {
      id: 'agency-roberthalf-global',
      name: 'Robert Half Talent Solutions',
      website: 'https://www.roberthalf.com',
      contactUrl: 'https://www.roberthalf.com/jobs',
      specialization: 'Technology, Software, Finance & Business Operations',
      location: detectedLocation,
      description:
        'Global specialist talent consultancy placing experienced professionals directly with enterprise and mid-market hiring teams.',
      rolesTypicallyPlaced: [detectedTitle, 'Senior Specialist', 'Lead Engineer'],
      contactEmail: 'inquiries@roberthalf.com',
      contactPhone: '+1 888 744 4002',
      directOutreachTip: `Lead with your verified ${detectedYears} experience and link to your live portfolio or LinkedIn profile.`
    },
    {
      id: 'agency-hays-global',
      name: 'Hays Global Specialist Recruitment',
      website: 'https://www.hays.com',
      contactUrl: 'https://www.hays.com/jobs',
      specialization: 'Technology, Engineering, Life Sciences & Corporate Roles',
      location: detectedLocation,
      description:
        'International recruitment leader connecting domain experts directly to hiring managers across 30+ countries.',
      rolesTypicallyPlaced: [detectedTitle, 'Technical Lead', 'Senior Consultant'],
      contactEmail: 'info@hays.com',
      contactPhone: '+1 800 803 4297',
      directOutreachTip:
        'Include your target role title, location flexibility, and top 3 measurable career achievements.'
    },
    {
      id: 'agency-randstad',
      name: 'Randstad Digital & Professionals',
      website: 'https://www.randstaddigital.com',
      contactUrl: 'https://www.randstad.com/jobs',
      specialization: 'Cloud, Product Engineering, Data & Digital Delivery',
      location: `${detectedLocation} & Remote`,
      description:
        'Global digital talent partner placing specialist engineers, analysts, and product leaders across Fortune 500 teams.',
      rolesTypicallyPlaced: [detectedTitle, 'Solutions Specialist', 'Delivery Lead'],
      contactEmail: 'talent@randstad.com',
      contactPhone: '+1 877 922 2468',
      directOutreachTip:
        'Attach your Zap ATS-optimized PDF resume to accelerate screening with their specialist recruiters.'
    },
    {
      id: 'agency-michaelpage-global',
      name: 'Michael Page International',
      website: 'https://www.michaelpage.com',
      contactUrl: 'https://www.michaelpage.com/jobs',
      specialization: 'Permanent & Executive Roles Across Tech, Product & Finance',
      location: detectedLocation,
      description:
        'Global specialist recruitment consultancy placing experienced professionals into permanent leadership and specialist roles.',
      rolesTypicallyPlaced: [detectedTitle, 'Senior Manager', 'Principal Specialist'],
      contactEmail: 'enquiries@michaelpage.com',
      contactPhone: '+1 212 661 4800',
      directOutreachTip:
        'Specify your exact target title and availability for an introductory recruiter call.'
    }
  ];

  return isUK ? ukAgencies : globalAgencies;
}

/**
 * Searches real, free public job APIs (Remotive, Arbeitnow, The Muse) with zero AI billing
 * and returns ranked direct-employer listings + specialist recruitment agencies.
 */
export async function searchLiveJobsWithoutAiBilling(params: {
  jobTitle?: string;
  yearsOfExperience?: string;
  location?: string;
  skills?: string[];
  keywords?: string;
}) {
  const detectedTitle =
    typeof params.jobTitle === 'string' && params.jobTitle.trim()
      ? params.jobTitle.trim()
      : 'Software Engineer';
  const detectedYears =
    typeof params.yearsOfExperience === 'string' && params.yearsOfExperience.trim()
      ? params.yearsOfExperience.trim()
      : '3-5 years';
  const detectedLocation =
    typeof params.location === 'string' && params.location.trim()
      ? params.location.trim()
      : 'London, UK';
  const candidateSkills = Array.isArray(params.skills) ? params.skills : [];

  const isUK = /london|uk|united kingdom|manchester|birmingham|edinburgh|bristol|leeds/i.test(
    detectedLocation
  );
  const encodedTitle = encodeURIComponent(detectedTitle);
  const encodedLoc = encodeURIComponent(detectedLocation);

  // Build concise search query tokens from title
  const titleTokens = detectedTitle
    .split(/[\s,/|-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !/^(senior|junior|lead|staff|principal|mid)$/i.test(t));
  const primaryQuery = titleTokens.slice(0, 2).join(' ') || detectedTitle;

  // Query all 3 free live job APIs in parallel
  const [remotiveRaw, arbeitnowRaw, museRaw] = await Promise.all([
    fetchRemotiveJobs(primaryQuery),
    fetchArbeitnowJobs(),
    fetchTheMuseJobs(detectedLocation)
  ]);

  const rawNormalized: LiveJobResult[] = [];
  const seenKeys = new Set<string>();

  const addJob = (item: {
    id: string;
    title: string;
    company: string;
    location: string;
    workMode: 'Remote' | 'Hybrid' | 'On-site';
    salaryRange: string;
    description: string;
    applyUrl: string;
    source: string;
    postedDate: string;
    tags?: string[];
  }) => {
    const dedupeKey = `${item.company.toLowerCase()}::${item.title.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);

    const searchable = `${item.title} ${item.company} ${item.description} ${(item.tags || []).join(' ')}`;
    const { score, matchedSkills } = computeJobMatchScore(
      searchable,
      titleTokens.length > 0 ? titleTokens : [detectedTitle],
      candidateSkills,
      detectedLocation,
      item.location
    );

    const cleanSkills =
      matchedSkills.length > 0
        ? matchedSkills
        : item.tags && item.tags.length > 0
        ? item.tags.slice(0, 4)
        : candidateSkills.slice(0, 4);

    const directCareersSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(
      `${item.company} official careers ${item.title} direct apply`
    )}`;

    rawNormalized.push({
      id: item.id,
      title: item.title,
      company: item.company,
      location: item.location || detectedLocation,
      workMode: item.workMode,
      salaryRange: item.salaryRange || (isUK ? 'Competitive UK Salary' : 'Competitive Market Rate'),
      experienceRequired: detectedYears,
      matchScore: score,
      description:
        item.description.length > 260
          ? item.description.slice(0, 257).trim() + '...'
          : item.description,
      matchedSkills: cleanSkills,
      source: item.source,
      isDirectEmployer: true,
      companyCareersUrl: item.applyUrl || directCareersSearchUrl,
      postedDate: item.postedDate,
      urgency: score >= 90 ? 'High Match' : 'Actively Hiring',
      applyUrl: item.applyUrl || directCareersSearchUrl,
      portalLinks: {
        companySite: directCareersSearchUrl,
        linkedin: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(
          `${item.title} ${item.company}`
        )}&location=${encodedLoc}`,
        indeed: isUK
          ? `https://uk.indeed.com/jobs?q=${encodeURIComponent(`${item.title} ${item.company}`)}&l=${encodedLoc}`
          : `https://www.indeed.com/jobs?q=${encodeURIComponent(`${item.title} ${item.company}`)}&l=${encodedLoc}`,
        googleJobs: `https://www.google.com/search?q=${encodeURIComponent(
          `${item.title} ${item.company} jobs apply`
        )}&ibp=htl;jobs`,
        reed: isUK
          ? `https://www.reed.co.uk/jobs/${encodeURIComponent(
              detectedTitle.toLowerCase().replace(/\s+/g, '-')
            )}-jobs`
          : undefined
      }
    });
  };

  // 1. Normalize Remotive live jobs
  for (const job of remotiveRaw.slice(0, 8)) {
    if (!job?.title || !job?.company_name) continue;
    addJob({
      id: `remotive-${job.id}`,
      title: String(job.title).trim(),
      company: String(job.company_name).trim(),
      location: String(job.candidate_required_location || 'Remote').trim(),
      workMode: 'Remote',
      salaryRange: String(job.salary || '').trim() || 'Competitive Remote Package',
      description: stripHtml(String(job.description || '')),
      applyUrl: String(job.url || ''),
      source: 'Remotive Direct Board',
      postedDate: formatRelativeDate(job.publication_date),
      tags: Array.isArray(job.tags) ? job.tags.map(String) : []
    });
  }

  // 2. Normalize Arbeitnow live jobs (filtered by relevance to title/skills)
  for (const job of arbeitnowRaw) {
    if (!job?.title || !job?.company_name) continue;
    const text = `${job.title} ${(job.tags || []).join(' ')} ${job.description || ''}`.toLowerCase();
    const matchesQuery =
      titleTokens.some((t) => text.includes(t.toLowerCase())) ||
      candidateSkills.some((s) => s.length >= 3 && text.includes(s.toLowerCase()));
    if (!matchesQuery) continue;

    addJob({
      id: `arbeitnow-${job.slug || Math.random().toString(36).slice(2)}`,
      title: String(job.title).trim(),
      company: String(job.company_name).trim(),
      location: String(job.location || (job.remote ? 'Remote' : detectedLocation)).trim(),
      workMode: job.remote ? 'Remote' : 'Hybrid',
      salaryRange: isUK ? 'Competitive Salary' : 'Competitive Market Rate',
      description: stripHtml(String(job.description || '')),
      applyUrl: String(job.url || ''),
      source: 'Direct Employer Listing',
      postedDate: formatRelativeDate(job.created_at),
      tags: Array.isArray(job.tags) ? job.tags.map(String) : []
    });
    if (rawNormalized.length >= 16) break;
  }

  // 3. Normalize The Muse live jobs
  for (const job of museRaw) {
    if (!job?.name || !job?.company?.name) continue;
    const text = `${job.name} ${job.contents || ''}`.toLowerCase();
    const matchesQuery =
      titleTokens.some((t) => text.includes(t.toLowerCase())) ||
      candidateSkills.some((s) => s.length >= 3 && text.includes(s.toLowerCase()));
    if (!matchesQuery && rawNormalized.length >= 6) continue;

    const locName = job.locations?.[0]?.name || detectedLocation;
    const isRem = /remote|flexible/i.test(locName);
    addJob({
      id: `muse-${job.id}`,
      title: String(job.name).trim(),
      company: String(job.company.name).trim(),
      location: locName,
      workMode: isRem ? 'Remote' : 'Hybrid',
      salaryRange: isUK ? 'Competitive Market Rate' : 'Competitive Compensation',
      description: stripHtml(String(job.contents || '')),
      applyUrl: String(job.refs?.landing_page || ''),
      source: 'Company Careers',
      postedDate: formatRelativeDate(job.publication_date),
      tags: Array.isArray(job.categories) ? job.categories.map((c: any) => c.name).filter(Boolean) : []
    });
  }

  // If external APIs returned very few results (e.g. niche title or transient timeout), add direct company career portals
  if (rawNormalized.length < 4) {
    const curatedEmployers = isUK
      ? [
          { company: 'Monzo', url: 'https://monzo.com/careers', mode: 'Hybrid' as const, loc: 'London, UK / Remote' },
          { company: 'Wise', url: 'https://wise.jobs', mode: 'Hybrid' as const, loc: 'London, UK' },
          { company: 'Deliveroo', url: 'https://careers.deliveroo.co.uk', mode: 'Hybrid' as const, loc: 'London, UK' },
          { company: 'Octopus Energy', url: 'https://octopus.energy/careers', mode: 'Hybrid' as const, loc: 'London / Brighton, UK' }
        ]
      : [
          { company: 'Stripe', url: 'https://stripe.com/jobs', mode: 'Hybrid' as const, loc: detectedLocation },
          { company: 'Atlassian', url: 'https://www.atlassian.com/company/careers', mode: 'Remote' as const, loc: 'Remote' },
          { company: 'Shopify', url: 'https://www.shopify.com/careers', mode: 'Remote' as const, loc: 'Remote' },
          { company: 'Cloudflare', url: 'https://www.cloudflare.com/careers', mode: 'Hybrid' as const, loc: detectedLocation }
        ];

    for (const emp of curatedEmployers) {
      addJob({
        id: `direct-${emp.company.toLowerCase().replace(/\s+/g, '-')}`,
        title: detectedTitle,
        company: emp.company,
        location: emp.loc,
        workMode: emp.mode,
        salaryRange: isUK ? '£65,000 - £95,000' : '$115,000 - $155,000',
        description: `Explore active ${detectedTitle} openings directly on ${emp.company}'s official careers portal matching ${detectedYears} of experience.`,
        applyUrl: emp.url,
        source: 'Direct Company Careers',
        postedDate: 'Active Portal',
        tags: candidateSkills.slice(0, 4)
      });
    }
  }

  // Sort by highest matchScore and return top 10
  const enrichedJobs = rawNormalized
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 10);

  const enrichedAgencies = buildRecruitmentAgencies(
    detectedTitle,
    detectedYears,
    detectedLocation,
    isUK
  );

  return {
    jobs: enrichedJobs,
    recruitmentAgencies: enrichedAgencies,
    queryInfo: {
      jobTitle: detectedTitle,
      yearsOfExperience: detectedYears,
      location: detectedLocation
    },
    globalPortals: {
      directCompanySearch: `https://www.google.com/search?q=${encodeURIComponent(
        `${detectedTitle} careers direct apply hiring ${detectedLocation}`
      )}`,
      recruitmentAgenciesSearch: `https://www.google.com/search?q=${encodeURIComponent(
        `best ${detectedTitle} recruitment agencies headhunters ${detectedLocation}`
      )}`,
      linkedin: `https://www.linkedin.com/jobs/search/?keywords=${encodedTitle}&location=${encodedLoc}`,
      indeed: isUK
        ? `https://uk.indeed.com/jobs?q=${encodedTitle}&l=${encodedLoc}`
        : `https://www.indeed.com/jobs?q=${encodedTitle}&l=${encodedLoc}`,
      googleJobs: `https://www.google.com/search?q=${encodeURIComponent(
        `${detectedTitle} jobs ${detectedLocation} apply`
      )}&ibp=htl;jobs`,
      reed: isUK
        ? `https://www.reed.co.uk/jobs/${encodeURIComponent(
            detectedTitle.toLowerCase().replace(/\s+/g, '-')
          )}-jobs`
        : undefined
    }
  };
}
