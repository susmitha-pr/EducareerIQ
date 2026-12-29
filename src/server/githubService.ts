import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { githubCache, type GitHubProfilePayload } from '../db/schema.ts';
import type { CatalogSkill } from './analyzer.ts';
import { countAliasOccurrences } from './analyzer.ts';

const GITHUB_API_BASE = 'https://api.github.com';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour cache

export function parseGitHubUsername(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Please enter a GitHub username or profile URL.');
  }

  let candidate = trimmed;
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('github.com')) {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    let parsed: URL;
    try {
      parsed = new URL(withProtocol);
    } catch {
      throw new Error('Invalid GitHub profile URL format.');
    }
    if (
      parsed.hostname.toLowerCase() !== 'github.com' &&
      parsed.hostname.toLowerCase() !== 'www.github.com'
    ) {
      throw new Error('Only github.com profile URLs are supported.');
    }
    const seg = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    candidate = seg;
  }

  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(candidate)) {
    throw new Error(
      'Invalid GitHub username. Usernames may contain letters, numbers, and single hyphens.'
    );
  }
  return candidate.toLowerCase();
}

function buildGitHubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'CareerLens-Analytics/1.0',
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchGitHubJson<T>(urlPath: string): Promise<T> {
  const response = await fetch(`${GITHUB_API_BASE}${urlPath}`, {
    headers: buildGitHubHeaders(),
    signal: AbortSignal.timeout(10000),
  });

  if (response.status === 404) {
    throw new Error('GitHub user not found. Please double-check the username.');
  }
  if (response.status === 403 || response.status === 429) {
    const remaining = response.headers.get('x-ratelimit-remaining');
    if (remaining === '0' || response.status === 429) {
      throw new Error(
        'GitHub public API rate limit reached. Try again later or configure a GITHUB_TOKEN on the server.'
      );
    }
  }
  if (!response.ok) {
    throw new Error(`GitHub API returned status ${response.status}.`);
  }

  return (await response.json()) as T;
}

async function tryFetchRepoFileText(
  owner: string,
  repo: string,
  filePath: string
): Promise<string> {
  try {
    const res = await fetch(
      `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath}`,
      {
        headers: buildGitHubHeaders(),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return '';
    const data = (await res.json()) as { content?: string; encoding?: string };
    if (data.content && data.encoding === 'base64') {
      return Buffer.from(data.content, 'base64').toString('utf8');
    }
    return '';
  } catch {
    return '';
  }
}

export async function fetchAndAnalyzeGitHubProfile(
  rawUsernameOrUrl: string,
  catalogSkills: CatalogSkill[]
): Promise<GitHubProfilePayload> {
  const username = parseGitHubUsername(rawUsernameOrUrl);

  // Check 1-hour PostgreSQL cache first
  const cachedRows = await db
    .select()
    .from(githubCache)
    .where(eq(githubCache.username, username))
    .limit(1);

  const cached = cachedRows[0];
  if (
    cached &&
    Date.now() - new Date(cached.fetchedAt).getTime() < CACHE_TTL_MS
  ) {
    return { ...cached.payloadJson, cached: true };
  }

  interface GhUser {
    login: string;
    html_url: string;
    avatar_url: string;
    public_repos: number;
  }

  interface GhRepo {
    name: string;
    fork: boolean;
    language: string | null;
    stargazers_count: number;
    pushed_at: string;
    topics?: string[];
    description: string | null;
    html_url: string;
  }

  const user = await fetchGitHubJson<GhUser>(
    `/users/${encodeURIComponent(username)}`
  );
  const repos = await fetchGitHubJson<GhRepo[]>(
    `/users/${encodeURIComponent(username)}/repos?per_page=30&sort=updated`
  );

  const nonForkRepos = repos.filter((r) => !r.fork);
  const activeRepos = nonForkRepos.length > 0 ? nonForkRepos : repos;

  if (activeRepos.length === 0) {
    throw new Error(
      `GitHub user "${user.login}" currently has no public repositories to analyze.`
    );
  }

  const now = Date.now();
  const languageWeights = new Map<string, { repoCount: number; score: number }>();
  let totalStars = 0;
  let lastCommitDate: string | null = null;

  const corpusParts: string[] = [];

  for (const repo of activeRepos) {
    totalStars += repo.stargazers_count ?? 0;
    if (
      repo.pushed_at &&
      (!lastCommitDate || new Date(repo.pushed_at) > new Date(lastCommitDate))
    ) {
      lastCommitDate = repo.pushed_at;
    }

    const daysAgo = repo.pushed_at
      ? Math.max(0, (now - new Date(repo.pushed_at).getTime()) / (1000 * 60 * 60 * 24))
      : 365;
    const recencyWeight = daysAgo <= 90 ? 1.5 : daysAgo <= 365 ? 1.15 : 0.8;

    if (repo.language) {
      const curr = languageWeights.get(repo.language) ?? { repoCount: 0, score: 0 };
      curr.repoCount += 1;
      curr.score += recencyWeight;
      languageWeights.set(repo.language, curr);
      corpusParts.push(repo.language);
    }

    if (Array.isArray(repo.topics)) {
      corpusParts.push(repo.topics.join(' '));
    }
    if (repo.description) {
      corpusParts.push(repo.description);
    }
  }

  // Inspect package manifests & README on top 4 recently updated repositories
  const inspectTargets = activeRepos.slice(0, 4);
  await Promise.all(
    inspectTargets.map(async (repo) => {
      const [reqTxt, pkgJson, pomXml, readme] = await Promise.all([
        tryFetchRepoFileText(user.login, repo.name, 'requirements.txt'),
        tryFetchRepoFileText(user.login, repo.name, 'package.json'),
        tryFetchRepoFileText(user.login, repo.name, 'pom.xml'),
        tryFetchRepoFileText(user.login, repo.name, 'README.md'),
      ]);
      if (reqTxt) corpusParts.push(reqTxt);
      if (pkgJson) corpusParts.push(pkgJson);
      if (pomXml) corpusParts.push(pomXml);
      if (readme) corpusParts.push(readme.slice(0, 3000));
    })
  );

  // Always infer Git & GitHub usage from having active repos
  corpusParts.push('git github');

  const combinedText = corpusParts.join('\n').toLowerCase();
  const detectedSkillSlugs: GitHubProfilePayload['detectedSkillSlugs'] = [];

  for (const skill of catalogSkills) {
    let hits = 0;
    for (const alias of skill.aliases) {
      hits += countAliasOccurrences(combinedText, alias);
    }

    // Match primary repo language boost
    let langScoreBoost = 0;
    for (const [lang, stats] of languageWeights.entries()) {
      const langLower = lang.toLowerCase();
      if (skill.aliases.some((a) => a.toLowerCase() === langLower)) {
        langScoreBoost = Math.round(stats.score * 8);
      }
    }

    if (hits > 0 || langScoreBoost > 0) {
      const estimated = Math.max(
        48,
        Math.min(92, 46 + Math.min(hits, 6) * 5 + langScoreBoost)
      );
      detectedSkillSlugs.push({
        slug: skill.slug,
        evidence:
          langScoreBoost > 0
            ? `Primary repo language & ${hits} repo/manifest reference(s)`
            : `${hits} keyword/package reference(s) across repositories`,
        estimatedProficiency: estimated,
      });
    }
  }

  const topLanguages = Array.from(languageWeights.entries())
    .map(([language, stats]) => ({
      language,
      repoCount: stats.repoCount,
      score: Math.round(stats.score * 10) / 10,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const payload: GitHubProfilePayload = {
    username: user.login,
    profileUrl: user.html_url,
    avatarUrl: user.avatar_url,
    publicRepos: user.public_repos,
    totalStars,
    lastCommitDate,
    topLanguages,
    detectedSkillSlugs,
    topRepos: activeRepos.slice(0, 6).map((r) => ({
      name: r.name,
      language: r.language,
      stars: r.stargazers_count,
      updatedAt: r.pushed_at,
      topics: r.topics ?? [],
      url: r.html_url,
    })),
    fetchedAt: new Date().toISOString(),
    cached: false,
  };

  await db
    .insert(githubCache)
    .values({
      username,
      payloadJson: payload,
      fetchedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: githubCache.username,
      set: {
        payloadJson: payload,
        fetchedAt: new Date(),
      },
    });

  return payload;
}
