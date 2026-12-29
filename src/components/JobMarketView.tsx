import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  ExternalLink,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import type {
  DomainComparisonItem,
  JobMarketPayload,
  StudentSkillItem,
} from '../types/careerlens';

interface JobMarketViewProps {
  domains: DomainComparisonItem[];
  selectedDomainId: number;
  onSelectDomain: (id: number) => void;
  locations: string[];
  selectedLocation: string;
  onSelectLocation: (loc: string) => void;
  studentSkills: StudentSkillItem[];
  initialMarket: JobMarketPayload | null;
  authFetch: (url: string, init?: RequestInit) => Promise<unknown>;
}

export function JobMarketView({
  domains,
  selectedDomainId,
  onSelectDomain,
  locations,
  selectedLocation,
  onSelectLocation,
  studentSkills,
  initialMarket,
  authFetch,
}: JobMarketViewProps) {
  const [market, setMarket] = useState<JobMarketPayload | null>(initialMarket);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeComparison =
    domains.find((d) => d.domainId === selectedDomainId) ?? domains[0];

  const loadMarket = async (refresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = (await authFetch(
        `/api/job-market?domainId=${selectedDomainId}&location=${encodeURIComponent(
          selectedLocation
        )}${refresh ? '&refresh=1' : ''}`
      )) as { market: JobMarketPayload };
      setMarket(res.market);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to fetch job market insights.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMarket(false);
  }, [selectedDomainId, selectedLocation]);

  const studentSkillBySlug = new Map(studentSkills.map((s) => [s.slug, s]));
  const reqTargetBySlug = new Map(
    (activeComparison?.liveReport
      ? [
          ...activeComparison.liveReport.matchedSkills,
          ...activeComparison.liveReport.needsImprovementSkills,
          ...activeComparison.liveReport.missingSkills,
        ]
      : []
    ).map((g) => [g.skillName.toLowerCase(), g])
  );

  const maxCityOpenings = Math.max(
    1,
    ...(market?.openingsByCity.map((c) => c.openings) ?? [1])
  );

  return (
    <div className="space-y-6">
      {/* Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500">
              Job Domain
            </label>
            <select
              value={selectedDomainId}
              onChange={(e) => onSelectDomain(Number(e.target.value))}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
            >
              {domains.map((d) => (
                <option key={d.domainId} value={d.domainId}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500">
              Target Location
            </label>
            <select
              value={selectedLocation}
              onChange={(e) => onSelectLocation(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
            >
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {market && (
            <span className="font-mono-num text-[11px] text-slate-500">
              Last updated: {new Date(market.fetchedAt).toLocaleString()}
              {market.cached ? ' (Cached)' : ''}
            </span>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => loadMarket(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Market Data
          </button>
        </div>
      </div>

      {market && !market.isLive && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
          <span>{market.statusMessage}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {market && (
        <>
          {/* KPI & Salary Row */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Active Openings</p>
              <p className="mt-2 font-mono-num text-3xl font-bold text-blue-600">
                {market.totalOpenings.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {market.domainName} · {market.location}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Entry-Level Salary Range
              </p>
              <p className="mt-2 font-mono-num text-2xl font-bold text-slate-900">
                ₹{market.salaryBandInr.minLpa} – ₹{market.salaryBandInr.maxLpa} LPA
              </p>
              <p className="mt-1 font-mono-num text-xs text-violet-700">
                Median: ₹{market.salaryBandInr.medianLpa} LPA
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Common Job Titles</p>
              <ul className="mt-2 space-y-1 text-xs text-slate-700">
                {market.commonJobTitles.slice(0, 3).map((t) => (
                  <li key={t.title} className="truncate font-medium">
                    {t.title}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Top Hiring Companies</p>
              <ul className="mt-2 space-y-1 text-xs text-slate-700">
                {market.topHiringCompanies.slice(0, 3).map((c) => (
                  <li key={c.name} className="flex justify-between">
                    <span className="truncate font-medium">{c.name}</span>
                    <span className="font-mono-num text-slate-500">{c.openings}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Top 10 In-Demand Skills + Openings by City */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
              <h3 className="text-sm font-semibold text-slate-900">
                Top 10 In-Demand Skills ({market.domainName})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Compared against your verified skills — Trending skills receive higher
                gap priority.
              </p>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Skill</th>
                      <th className="px-3 py-2 font-medium">Your Status</th>
                      <th className="px-3 py-2 text-right font-medium">Job Demand</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {market.topInDemandSkills.map((sk) => {
                      const mine = studentSkillBySlug.get(sk.skillSlug);
                      const gapEntry = reqTargetBySlug.get(sk.skillName.toLowerCase());
                      let statusLabel = 'Missing';
                      let statusColor = 'text-rose-700';

                      if (gapEntry) {
                        if (gapEntry.status === 'matched') {
                          statusLabel = 'Have';
                          statusColor = 'text-emerald-700';
                        } else if (gapEntry.status === 'needs_improvement') {
                          statusLabel = 'Improve';
                          statusColor = 'text-amber-700';
                        }
                      } else if (mine) {
                        statusLabel = mine.proficiency >= 65 ? 'Have' : 'Improve';
                        statusColor =
                          mine.proficiency >= 65 ? 'text-emerald-700' : 'text-amber-700';
                      }

                      return (
                        <tr key={sk.skillSlug} className="hover:bg-slate-50/70">
                          <td className="py-2.5 pr-4 font-medium text-slate-900">
                            {sk.skillName}
                            {sk.isTrending && (
                              <span className="ml-2 text-[11px] font-semibold text-violet-700">
                                · Trending
                              </span>
                            )}
                          </td>
                          <td className={`px-3 py-2.5 font-semibold ${statusColor}`}>
                            {statusLabel}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono-num text-slate-700">
                            {sk.demandPercent}% ({sk.listingCount})
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
              <h3 className="text-sm font-semibold text-slate-900">
                Openings by Tech Hub
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Distribution across major Indian hiring hubs &amp; remote roles
              </p>

              <div className="mt-5 space-y-3.5">
                {market.openingsByCity.map((city) => {
                  const pct = Math.round((city.openings / maxCityOpenings) * 100);
                  return (
                    <div key={city.city} className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-800">{city.city}</span>
                        <span className="font-mono-num text-slate-600">
                          {city.openings.toLocaleString()} openings
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded bg-slate-100">
                        <div
                          className="h-2.5 rounded bg-gradient-to-r from-blue-600 to-violet-600"
                          style={{ width: `${Math.max(8, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Latest 5 Matching Jobs */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Latest 5 Matching Roles (TF-IDF Skill Similarity)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Scored dynamically against your verified technical and soft skills
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {market.listings.slice(0, 5).map((job) => (
                <div
                  key={job.id}
                  className="flex flex-col justify-between gap-4 py-4 md:flex-row md:items-center"
                >
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <Briefcase className="h-4 w-4 text-blue-600" />
                      <h4 className="text-sm font-semibold text-slate-900">{job.title}</h4>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" />
                        {job.company}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {job.location}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num text-slate-700">{job.salaryText}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {job.descriptionSnippet}
                    </p>
                    {job.extractedSkills.length > 0 && (
                      <p className="text-[11px] text-slate-500">
                        Key Skills: {job.extractedSkills.join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-4">
                    <div className="text-right">
                      <p className="text-[11px] text-slate-500">Job Match</p>
                      <p className="font-mono-num text-lg font-bold text-blue-700">
                        {job.matchPercent ?? 0}%
                      </p>
                    </div>
                    <a
                      href={job.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-600 bg-white px-3.5 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-50"
                    >
                      Apply
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
