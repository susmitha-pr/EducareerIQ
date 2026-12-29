import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  jobMarketCache,
  type JobMarketListing,
  type JobMarketPayload,
} from '../db/schema.ts';
import {
  computeTfIdfCosineSimilarity,
  countAliasOccurrences,
  type CatalogSkill,
  type DomainRequirementRow,
} from './analyzer.ts';

const MARKET_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours (6-24h requirement)
export const SUPPORTED_LOCATIONS = [
  'India',
  'Chennai',
  'Bengaluru',
  'Hyderabad',
  'Pune',
  'Remote',
] as const;

interface FallbackDomainMarket {
  totalOpeningsBase: number;
  salaryBandInr: { minLpa: number; medianLpa: number; maxLpa: number };
  companies: string[];
  titles: string[];
  trendingSlugs: string[];
}

const FALLBACK_DOMAIN_MARKETS: Record<string, FallbackDomainMarket> = {
  'data-analyst': {
    totalOpeningsBase: 1840,
    salaryBandInr: { minLpa: 4.2, medianLpa: 6.8, maxLpa: 10.5 },
    companies: ['Flipkart', 'Zoho', 'Deloitte India', 'Swiggy', 'Freshworks'],
    titles: ['Junior Data Analyst', 'Business Intelligence Analyst', 'Product Analyst', 'SQL Data Analyst'],
    trendingSlugs: ['sql', 'power-bi', 'python', 'pandas'],
  },
  'python-developer': {
    totalOpeningsBase: 1620,
    salaryBandInr: { minLpa: 4.8, medianLpa: 7.5, maxLpa: 12.0 },
    companies: ['Zoho', 'Razorpay', 'TCS Digital', 'Infosys', 'BrowserStack'],
    titles: ['Python Backend Developer', 'Junior Python Engineer', 'API Developer (FastAPI/Django)', 'Automation Engineer'],
    trendingSlugs: ['python', 'fastapi', 'postgresql', 'docker'],
  },
  'web-developer': {
    totalOpeningsBase: 2150,
    salaryBandInr: { minLpa: 4.0, medianLpa: 6.5, maxLpa: 10.8 },
    companies: ['Freshworks', 'Zoho', 'Swiggy', 'Postman', 'Chargebee'],
    titles: ['Frontend Web Developer', 'React Developer', 'Full-Stack Web Developer', 'UI Engineer'],
    trendingSlugs: ['react', 'typescript', 'javascript', 'rest-apis'],
  },
  'software-developer': {
    totalOpeningsBase: 2490,
    salaryBandInr: { minLpa: 5.5, medianLpa: 8.5, maxLpa: 14.5 },
    companies: ['Microsoft India', 'Amazon India', 'Atlassian', 'Flipkart', 'Paytm'],
    titles: ['Software Development Engineer I', 'Associate Software Engineer', 'Backend Engineer', 'Graduate Trainee Engineer'],
    trendingSlugs: ['dsa', 'system-design', 'java', 'sql'],
  },
  'business-analyst': {
    totalOpeningsBase: 1380,
    salaryBandInr: { minLpa: 4.5, medianLpa: 7.2, maxLpa: 11.0 },
    companies: ['Accenture', 'Mu Sigma', 'Deloitte India', 'Capgemini', 'KPMG'],
    titles: ['Junior Business Analyst', 'Product Business Analyst', 'Operations Analyst', 'BI Consultant'],
    trendingSlugs: ['sql', 'excel', 'power-bi', 'requirements-analysis'],
  },
  'data-science-ai-ml': {
    totalOpeningsBase: 1120,
    salaryBandInr: { minLpa: 6.5, medianLpa: 10.0, maxLpa: 16.5 },
    companies: ['Fractal Analytics', 'Tiger Analytics', 'Flipkart', 'Ola Krutrim', 'NVIDIA India'],
    titles: ['Junior Data Scientist', 'ML Engineer', 'Applied AI Engineer', 'NLP Analyst'],
    trendingSlugs: ['python', 'scikit-learn', 'nlp', 'tensorflow-pytorch'],
  },
  'cloud-devops': {
    totalOpeningsBase: 1290,
    salaryBandInr: { minLpa: 5.5, medianLpa: 8.8, maxLpa: 14.2 },
    companies: ['Cognizant', 'Wipro', 'Freshworks', 'Hasura', 'Red Hat India'],
    titles: ['Junior DevOps Engineer', 'Cloud Support Associate', 'Site Reliability Trainee', 'Platform Engineer'],
    trendingSlugs: ['docker', 'cloud-basics', 'linux-networking', 'git'],
  },
  'cybersecurity-analyst': {
    totalOpeningsBase: 940,
    salaryBandInr: { minLpa: 5.0, medianLpa: 8.0, maxLpa: 13.0 },
    companies: ['Paladion', 'TCS Cyber', 'PwC India', 'Palo Alto Networks', 'EY India'],
    titles: ['SOC Analyst L1', 'Junior Security Analyst', 'Application Security Engineer', 'Vulnerability Analyst'],
    trendingSlugs: ['security-owasp', 'linux-networking', 'python', 'rest-apis'],
  },
};

function sanitizeLocation(location: string): string {
  const match = SUPPORTED_LOCATIONS.find(
    (loc) => loc.toLowerCase() === location.trim().toLowerCase()
  );
  return match ?? 'India';
}

function parseListingsFromAdzuna(
  rawResults: Array<{
    id?: string | number;
    title?: string;
    company?: { display_name?: string };
    location?: { display_name?: string };
    salary_min?: number;
    salary_max?: number;
    created?: string;
    redirect_url?: string;
    description?: string;
  }>,
  catalogSkills: CatalogSkill[]
): JobMarketListing[] {
  return rawResults.slice(0, 15).map((item, idx) => {
    const desc = item.description ?? '';
    const title = item.title ?? 'Graduate Role';
    const combinedLower = `${title} ${desc}`.toLowerCase();
    const matchedSkills = catalogSkills
      .filter((sk) =>
        sk.aliases.some((alias) => countAliasOccurrences(combinedLower, alias) > 0)
      )
      .map((sk) => sk.name);

    const minLpa = item.salary_min ? (item.salary_min / 100000).toFixed(1) : null;
    const maxLpa = item.salary_max ? (item.salary_max / 100000).toFixed(1) : null;
    const salaryText =
      minLpa && maxLpa ? `₹${minLpa} – ₹${maxLpa} LPA` : 'Competitive Entry-Level Pay';

    return {
      id: String(item.id ?? `adzuna-${idx}`),
      title,
      company: item.company?.display_name ?? 'Hiring Partner',
      location: item.location?.display_name ?? 'India',
      salaryText,
      postedAt: item.created
        ? new Date(item.created).toLocaleDateString()
        : 'Recent',
      applyUrl: item.redirect_url ?? 'https://www.adzuna.in/',
      descriptionSnippet: desc.slice(0, 220),
      extractedSkills: matchedSkills,
    };
  });
}

async function fetchLiveJobsFromApi(
  domainName: string,
  location: string,
  catalogSkills: CatalogSkill[]
): Promise<{
  provider: string;
  totalOpenings: number;
  listings: JobMarketListing[];
} | null> {
  const adzunaId = process.env.ADZUNA_APP_ID?.trim();
  const adzunaKey = process.env.ADZUNA_APP_KEY?.trim();

  if (adzunaId && adzunaKey) {
    const whereParam = location === 'India' ? '' : `&where=${encodeURIComponent(location)}`;
    const url = `https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${encodeURIComponent(
      adzunaId
    )}&app_key=${encodeURIComponent(adzunaKey)}&results_per_page=15&what=${encodeURIComponent(
      domainName
    )}${whereParam}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
    if (!res.ok) {
      throw new Error(`Adzuna API returned ${res.status}`);
    }
    const data = (await res.json()) as {
      count?: number;
      results?: Array<Record<string, unknown>>;
    };
    const listings = parseListingsFromAdzuna(
      (data.results ?? []) as never[],
      catalogSkills
    );
    if (listings.length > 0) {
      return {
        provider: 'Adzuna India API',
        totalOpenings: data.count ?? listings.length,
        listings,
      };
    }
  }

  const rapidApiKey = process.env.RAPIDAPI_KEY?.trim();
  if (rapidApiKey) {
    const query =
      location === 'India'
        ? `${domainName} fresher India`
        : `${domainName} ${location} India`;
    const url = `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(
      query
    )}&page=1&num_pages=1`;
    const res = await fetch(url, {
      headers: {
        'X-RapidAPI-Key': rapidApiKey,
        'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
      },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) {
      throw new Error(`JSearch API returned ${res.status}`);
    }
    const json = (await res.json()) as {
      data?: Array<{
        job_id?: string;
        job_title?: string;
        employer_name?: string;
        job_city?: string;
        job_country?: string;
        job_apply_link?: string;
        job_description?: string;
        job_posted_at_datetime_utc?: string;
      }>;
    };
    const items = json.data ?? [];
    if (items.length > 0) {
      const listings: JobMarketListing[] = items.slice(0, 15).map((item, idx) => {
        const desc = item.job_description ?? '';
        const title = item.job_title ?? domainName;
        const lower = `${title} ${desc}`.toLowerCase();
        const extracted = catalogSkills
          .filter((sk) =>
            sk.aliases.some((alias) => countAliasOccurrences(lower, alias) > 0)
          )
          .map((sk) => sk.name);

        return {
          id: item.job_id ?? `jsearch-${idx}`,
          title,
          company: item.employer_name ?? 'Employer',
          location: item.job_city || location,
          salaryText: 'Entry-Level Market Rate',
          postedAt: item.job_posted_at_datetime_utc
            ? new Date(item.job_posted_at_datetime_utc).toLocaleDateString()
            : 'Recent',
          applyUrl: item.job_apply_link ?? 'https://www.linkedin.com/jobs/',
          descriptionSnippet: desc.slice(0, 220),
          extractedSkills: extracted,
        };
      });
      return {
        provider: 'JSearch (RapidAPI)',
        totalOpenings: items.length * 45,
        listings,
      };
    }
  }

  return null;
}

function buildFallbackPayload(params: {
  domainId: number;
  domainSlug: string;
  domainName: string;
  location: string;
  requirements: DomainRequirementRow[];
  reason: string;
}): JobMarketPayload {
  const { domainId, domainSlug, domainName, location, requirements, reason } = params;
  const meta =
    FALLBACK_DOMAIN_MARKETS[domainSlug] ?? FALLBACK_DOMAIN_MARKETS['data-analyst'];

  const cityMultiplier =
    location === 'India'
      ? 1
      : location === 'Bengaluru'
        ? 0.38
        : location === 'Hyderabad'
          ? 0.22
          : location === 'Pune'
            ? 0.18
            : location === 'Chennai'
              ? 0.16
              : 0.14;

  const totalOpenings = Math.round(meta.totalOpeningsBase * cityMultiplier);

  const topInDemandSkills = requirements.slice(0, 10).map((req, idx) => {
    const isTrending =
      meta.trendingSlugs.includes(req.skillSlug) || idx < 3;
    const demandPercent = Math.max(
      34,
      Math.min(94, 88 - idx * 5 + (isTrending ? 6 : 0))
    );
    return {
      skillName: req.skillName,
      skillSlug: req.skillSlug,
      demandPercent,
      listingCount: Math.max(12, Math.round((totalOpenings * demandPercent) / 100)),
      isTrending,
    };
  });

  const listings: JobMarketListing[] = meta.titles.map((title, idx) => {
    const company = meta.companies[idx % meta.companies.length];
    const city =
      location === 'India'
        ? ['Bengaluru', 'Chennai', 'Hyderabad', 'Pune'][idx % 4]
        : location;
    const reqSubset = requirements
      .slice(idx, idx + 5)
      .map((r) => r.skillName);

    return {
      id: `curated-${domainSlug}-${idx}`,
      title,
      company,
      location: city,
      salaryText: `₹${(meta.salaryBandInr.minLpa + idx * 0.4).toFixed(1)} – ₹${(
        meta.salaryBandInr.medianLpa +
        idx * 0.7
      ).toFixed(1)} LPA`,
      postedAt: 'Curated Benchmark',
      applyUrl: `https://www.naukri.com/${domainSlug}-jobs-in-${city.toLowerCase()}`,
      descriptionSnippet: `Entry-level ${domainName} opening focused on ${reqSubset.join(
        ', '
      )} for BCA / B.Tech graduates.`,
      extractedSkills: reqSubset,
    };
  });

  // Add a 5th listing
  listings.push({
    id: `curated-${domainSlug}-4`,
    title: `Trainee ${domainName}`,
    company: meta.companies[4 % meta.companies.length],
    location: location === 'India' ? 'Bengaluru' : location,
    salaryText: `₹${meta.salaryBandInr.minLpa.toFixed(1)} – ₹${meta.salaryBandInr.medianLpa.toFixed(1)} LPA`,
    postedAt: 'Curated Benchmark',
    applyUrl: `https://www.naukri.com/${domainSlug}-jobs`,
    descriptionSnippet: `Graduate cohort hiring for ${domainName} with training on ${requirements
      .slice(0, 4)
      .map((r) => r.skillName)
      .join(', ')}.`,
    extractedSkills: requirements.slice(0, 4).map((r) => r.skillName),
  });

  const openingsByCity = [
    { city: 'Bengaluru', openings: Math.round(meta.totalOpeningsBase * 0.36) },
    { city: 'Hyderabad', openings: Math.round(meta.totalOpeningsBase * 0.21) },
    { city: 'Pune', openings: Math.round(meta.totalOpeningsBase * 0.17) },
    { city: 'Chennai', openings: Math.round(meta.totalOpeningsBase * 0.15) },
    { city: 'Remote', openings: Math.round(meta.totalOpeningsBase * 0.11) },
  ];

  return {
    domainId,
    domainName,
    location,
    isLive: false,
    provider: 'Curated India Market Benchmark',
    statusMessage: reason,
    totalOpenings,
    salaryBandInr: meta.salaryBandInr,
    topHiringCompanies: meta.companies.map((name, i) => ({
      name,
      openings: Math.max(8, Math.round(totalOpenings * (0.09 - i * 0.012))),
    })),
    commonJobTitles: meta.titles.map((title, i) => ({
      title,
      count: Math.max(15, Math.round(totalOpenings * (0.24 - i * 0.04))),
    })),
    openingsByCity,
    topInDemandSkills,
    listings,
    fetchedAt: new Date().toISOString(),
    cached: false,
  };
}

export async function getJobMarketInsights(params: {
  domainId: number;
  domainSlug: string;
  domainName: string;
  location: string;
  requirements: DomainRequirementRow[];
  catalogSkills: CatalogSkill[];
  studentSkillNames?: string[];
  forceRefresh?: boolean;
}): Promise<JobMarketPayload> {
  const cleanLocation = sanitizeLocation(params.location);

  // Check 12-hour PostgreSQL cache
  if (!params.forceRefresh) {
    const cachedRows = await db
      .select()
      .from(jobMarketCache)
      .where(
        and(
          eq(jobMarketCache.domainId, params.domainId),
          eq(jobMarketCache.location, cleanLocation)
        )
      )
      .limit(1);

    const cached = cachedRows[0];
    if (
      cached &&
      Date.now() - new Date(cached.fetchedAt).getTime() < MARKET_CACHE_TTL_MS
    ) {
      return attachStudentMatchScores(
        { ...cached.payloadJson, cached: true },
        params.studentSkillNames ?? []
      );
    }
  }

  let payload: JobMarketPayload;

  try {
    const live = await fetchLiveJobsFromApi(
      params.domainName,
      cleanLocation,
      params.catalogSkills
    );

    if (!live) {
      payload = buildFallbackPayload({
        domainId: params.domainId,
        domainSlug: params.domainSlug,
        domainName: params.domainName,
        location: cleanLocation,
        requirements: params.requirements,
        reason:
          'Live data unavailable (configure ADZUNA_APP_ID/ADZUNA_APP_KEY or RAPIDAPI_KEY in server Secrets for real-time listings). Showing curated benchmark dataset.',
      });
    } else {
      // Aggregate skill frequencies, companies, and titles from live API listings
      const skillFreq = new Map<string, number>();
      const companyCount = new Map<string, number>();
      const titleCount = new Map<string, number>();

      for (const job of live.listings) {
        companyCount.set(job.company, (companyCount.get(job.company) ?? 0) + 1);
        titleCount.set(job.title, (titleCount.get(job.title) ?? 0) + 1);
        for (const skName of job.extractedSkills) {
          skillFreq.set(skName, (skillFreq.get(skName) ?? 0) + 1);
        }
      }

      const fallbackMeta =
        FALLBACK_DOMAIN_MARKETS[params.domainSlug] ??
        FALLBACK_DOMAIN_MARKETS['data-analyst'];

      const slugByName = new Map(params.catalogSkills.map((s) => [s.name, s.slug]));
      const topInDemandSkills = Array.from(skillFreq.entries())
        .map(([skillName, count]) => {
          const pct = Math.round((count / Math.max(1, live.listings.length)) * 100);
          return {
            skillName,
            skillSlug: slugByName.get(skillName) ?? skillName.toLowerCase(),
            demandPercent: pct,
            listingCount: count,
            isTrending: pct >= 35,
          };
        })
        .sort((a, b) => b.demandPercent - a.demandPercent)
        .slice(0, 10);

      payload = {
        domainId: params.domainId,
        domainName: params.domainName,
        location: cleanLocation,
        isLive: true,
        provider: live.provider,
        statusMessage: `Live listings fetched from ${live.provider}`,
        totalOpenings: live.totalOpenings,
        salaryBandInr: fallbackMeta.salaryBandInr,
        topHiringCompanies: Array.from(companyCount.entries())
          .map(([name, openings]) => ({ name, openings }))
          .sort((a, b) => b.openings - a.openings)
          .slice(0, 5),
        commonJobTitles: Array.from(titleCount.entries())
          .map(([title, count]) => ({ title, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5),
        openingsByCity: [
          { city: cleanLocation, openings: live.totalOpenings },
        ],
        topInDemandSkills,
        listings: live.listings.slice(0, 5),
        fetchedAt: new Date().toISOString(),
        cached: false,
      };
    }
  } catch (err) {
    console.warn('Live job market fetch failed, using fallback:', err);
    payload = buildFallbackPayload({
      domainId: params.domainId,
      domainSlug: params.domainSlug,
      domainName: params.domainName,
      location: cleanLocation,
      requirements: params.requirements,
      reason: 'Live data unavailable (API error or quota reached). Showing curated benchmark dataset.',
    });
  }

  await db
    .insert(jobMarketCache)
    .values({
      domainId: params.domainId,
      location: cleanLocation,
      payloadJson: payload,
      fetchedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [jobMarketCache.domainId, jobMarketCache.location],
      set: {
        payloadJson: payload,
        fetchedAt: new Date(),
      },
    });

  return attachStudentMatchScores(payload, params.studentSkillNames ?? []);
}

function attachStudentMatchScores(
  payload: JobMarketPayload,
  studentSkillNames: string[]
): JobMarketPayload {
  const listingsWithMatch = payload.listings.map((job) => ({
    ...job,
    matchPercent: computeTfIdfCosineSimilarity(
      studentSkillNames,
      `${job.title} ${job.descriptionSnippet} ${job.extractedSkills.join(' ')}`
    ),
  }));
  return { ...payload, listings: listingsWithMatch };
}
