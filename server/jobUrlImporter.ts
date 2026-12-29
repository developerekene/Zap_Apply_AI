import dns from 'dns/promises';
import net from 'net';

export interface ImportedJobPayload {
  jobTitle: string;
  companyName: string;
  jobLocation: string;
  jobDescription: string;
  sourceUrl: string;
}

const MAX_RESPONSE_BYTES = 1_500_000; // 1.5 MB cap
const FETCH_TIMEOUT_MS = 7_500;
const MAX_REDIRECTS = 3;

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (net.isIPv4(normalized)) {
    return isPrivateOrReservedIpv4(normalized);
  }
  if (net.isIPv6(normalized)) {
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80') ||
      normalized.startsWith('ff')
    ) {
      return true;
    }
    // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1
    const v4Match = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (v4Match) {
      return isPrivateOrReservedIpv4(v4Match[1]);
    }
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Please enter a valid web address starting with https:// or http://.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only standard web URLs (https:// or http://) are supported.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Local or internal network addresses cannot be imported.');
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error('Private or reserved network addresses cannot be imported.');
    }
    return parsed;
  }

  let addresses: { address: string; family: number }[];
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw new Error('Could not resolve that website address. Please verify the URL and try again.');
  }

  if (!addresses || addresses.length === 0) {
    throw new Error('Could not reach that website address.');
  }

  for (const entry of addresses) {
    if (isPrivateOrReservedIp(entry.address)) {
      throw new Error('That address points to a restricted network and cannot be imported.');
    }
  }

  return parsed;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code >= 32 && code <= 126 ? String.fromCharCode(code) : ' ';
    });
}

function htmlToPlainText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6]|\/tr)[^>]*>/gi, '\n')
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function extractMetaContent(html: string, key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patternA = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const patternB = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i'
  );
  const match = html.match(patternA) || html.match(patternB);
  return match?.[1] ? decodeHtmlEntities(match[1]).trim() : '';
}

function findJobPostingJsonLd(html: string): Record<string, any> | null {
  const scriptRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = scriptRegex.exec(html)) !== null) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      const candidates = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.['@graph'])
        ? parsed['@graph']
        : [parsed];
      for (const item of candidates) {
        const typeVal = item?.['@type'];
        const isJob =
          typeVal === 'JobPosting' ||
          (Array.isArray(typeVal) && typeVal.includes('JobPosting'));
        if (isJob) {
          return item;
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return null;
}

async function fetchPublicHtmlSafely(initialUrl: string): Promise<{ html: string; finalUrl: string }> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUrl = await assertSafePublicUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(safeUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; ZapApplyJobImporter/1.0; +https://ekenedilichukwu.com)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
          'Accept-Language': 'en-GB,en-US;q=0.9,en;q=0.8'
        }
      });

      if (response.status >= 300 && response.status < 400) {
        const locationHeader = response.headers.get('location');
        if (!locationHeader || hop === MAX_REDIRECTS) {
          throw new Error('Too many redirects while loading that job page.');
        }
        currentUrl = new URL(locationHeader, safeUrl).toString();
        continue;
      }

      if (!response.ok) {
        throw new Error(
          `That site returned status ${response.status}. Some job portals block automated fetching — copy and paste the job text directly instead.`
        );
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (
        contentType &&
        !contentType.includes('text/html') &&
        !contentType.includes('application/xhtml') &&
        !contentType.includes('text/plain')
      ) {
        throw new Error('That URL does not point to a readable job webpage.');
      }

      const reader = response.body?.getReader();
      if (!reader) {
        const text = await response.text();
        return { html: text.slice(0, MAX_RESPONSE_BYTES), finalUrl: safeUrl.toString() };
      }

      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > MAX_RESPONSE_BYTES) {
            chunks.push(value.slice(0, Math.max(0, value.byteLength - (totalBytes - MAX_RESPONSE_BYTES))));
            break;
          }
          chunks.push(value);
        }
      }

      const merged = Buffer.concat(chunks.map((c) => Buffer.from(c)));
      return { html: merged.toString('utf8'), finalUrl: safeUrl.toString() };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw new Error('The job posting page took too long to respond. Try pasting the job text directly.');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('Could not follow redirects for that job URL.');
}

/**
 * Fetches a public job posting URL with strict network safeguards and parses JobPosting
 * structured data (JSON-LD), OpenGraph metadata, and readable description text.
 */
export async function importJobFromPublicUrl(rawUrl: string): Promise<ImportedJobPayload> {
  const { html, finalUrl } = await fetchPublicHtmlSafely(rawUrl);

  const jsonLd = findJobPostingJsonLd(html);

  // 1. Extract Job Title
  let jobTitle = '';
  if (typeof jsonLd?.title === 'string') {
    jobTitle = decodeHtmlEntities(jsonLd.title).trim();
  }
  if (!jobTitle) {
    const ogTitle = extractMetaContent(html, 'og:title');
    const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const candidate =
      (h1Match?.[1] ? htmlToPlainText(h1Match[1]) : '') ||
      ogTitle ||
      (titleTagMatch?.[1] ? decodeHtmlEntities(titleTagMatch[1]).trim() : '');
    jobTitle = candidate.split(/\s+[\|\-–—]\s+/)[0]?.trim() || '';
  }

  // 2. Extract Company Name
  let companyName = '';
  if (jsonLd?.hiringOrganization) {
    const org = jsonLd.hiringOrganization;
    companyName = typeof org === 'string' ? org : typeof org.name === 'string' ? org.name : '';
    companyName = decodeHtmlEntities(companyName).trim();
  }
  if (!companyName) {
    const ogSite = extractMetaContent(html, 'og:site_name');
    if (ogSite && !/linkedin|indeed|glassdoor|reed|greenhouse|lever|workday/i.test(ogSite)) {
      companyName = ogSite;
    } else {
      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const fullTitle = titleMatch?.[1] ? decodeHtmlEntities(titleMatch[1]).trim() : '';
      const atCompany = fullTitle.match(/\bat\s+([A-Z][A-Za-z0-9&.'\s]{1,40})(?:\s*[\|\-–—]|$)/);
      if (atCompany?.[1]) {
        companyName = atCompany[1].trim();
      }
    }
  }

  // 3. Extract Location
  let jobLocation = '';
  if (jsonLd?.jobLocation) {
    const loc = Array.isArray(jsonLd.jobLocation) ? jsonLd.jobLocation[0] : jsonLd.jobLocation;
    const addr = loc?.address;
    if (typeof addr === 'string') {
      jobLocation = addr;
    } else if (addr && typeof addr === 'object') {
      jobLocation = [addr.addressLocality, addr.addressRegion, addr.addressCountry]
        .filter((x) => typeof x === 'string' && x.trim())
        .join(', ');
    }
  }
  if (!jobLocation && jsonLd?.jobLocationType === 'TELECOMMUTE') {
    jobLocation = 'Remote';
  }

  // 4. Extract Job Description
  let jobDescription = '';
  if (typeof jsonLd?.description === 'string' && jsonLd.description.trim().length > 80) {
    jobDescription = htmlToPlainText(jsonLd.description);
  }

  if (jobDescription.length < 120) {
    // Prefer <main> or <article> block if available
    const mainMatch =
      html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ||
      html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
    const extractedBody = htmlToPlainText(mainMatch ? mainMatch[1] : html);
    const metaDesc = extractMetaContent(html, 'description') || extractMetaContent(html, 'og:description');
    jobDescription = extractedBody.length >= 120 ? extractedBody : [metaDesc, extractedBody].filter(Boolean).join('\n\n');
  }

  // Trim excessive boilerplate while retaining rich requirements
  const cleanedDescription = jobDescription.slice(0, 12000).trim();

  if (cleanedDescription.length < 60) {
    throw new Error(
      'This job page requires login or loads dynamically. Please copy and paste the job description directly.'
    );
  }

  return {
    jobTitle: jobTitle.slice(0, 120),
    companyName: companyName.slice(0, 80),
    jobLocation: jobLocation.slice(0, 80) || (/remote/i.test(cleanedDescription) ? 'Remote / Hybrid' : ''),
    jobDescription: cleanedDescription,
    sourceUrl: finalUrl
  };
}
