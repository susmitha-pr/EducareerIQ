import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, FileText, Layers, TrendingUp } from 'lucide-react';
import type { JobDomainItem } from '../types/careerlens';

interface LandingAuthViewProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

export function LandingAuthView({
  onSignIn,
  signingIn,
  authError,
}: LandingAuthViewProps) {
  const [domains, setDomains] = useState<JobDomainItem[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('data-analyst');
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    fetch('/api/catalog')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Catalog error'))))
      .then((data) => {
        if (active && Array.isArray(data.domains)) {
          setDomains(data.domains);
          if (data.domains[0]) setSelectedSlug(data.domains[0].slug);
        }
      })
      .catch(() => {
        // Silent fallback if catalog endpoint is still warming up
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeDomain =
    domains.find((d) => d.slug === selectedSlug) ?? domains[0] ?? null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="shrink-0 whitespace-nowrap text-xl font-bold tracking-tight text-slate-900"
          >
            Career<span className="text-blue-600">Lens</span>
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a
              href="#workflow"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-slate-900"
            >
              Workflow
            </a>
            <a
              href="#domains"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-slate-900"
            >
              Job Domains
            </a>
            <a
              href="#metrics"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-slate-900"
            >
              Readiness Model
            </a>
          </nav>

          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="shrink-0 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {signingIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-6 py-14">
        {/* Hero Split */}
        <section className="grid items-stretch gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="flex flex-col justify-center space-y-6">
            <p className="text-sm font-medium text-violet-700">
              Student Skill Gap &amp; Career Readiness Analytics
            </p>
            <h1
              className="max-w-2xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl"
              style={{ textWrap: 'balance' }}
            >
              Measure how closely your resume fits your target tech role.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-600">
              Upload your PDF resume, verify extracted academic credentials and projects,
              benchmark against five industry career tracks, and follow a prioritized
              learning roadmap backed by PostgreSQL analytics.
            </p>

            {authError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <span>{signingIn ? 'Connecting Account...' : 'Start Resume Analysis'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#domains"
                className="inline-flex items-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
              >
                Explore 5 Career Domains
              </a>
            </div>
          </div>

          {/* Right Analytical Preview Card */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Readiness Engine Preview
                  </p>
                  <h2 className="mt-0.5 text-lg font-semibold text-slate-900">
                    Data Analyst Benchmark
                  </h2>
                </div>
                <span className="font-mono-num text-2xl font-bold text-blue-600">
                  74%
                </span>
              </div>

              <div className="mt-5 space-y-3.5">
                {[
                  { name: 'SQL & Relational Queries', current: 76, target: 85 },
                  { name: 'Python & Pandas', current: 80, target: 80 },
                  { name: 'PostgreSQL Modeling', current: 70, target: 70 },
                  { name: 'Power BI / DAX', current: 0, target: 75 },
                  { name: 'Statistics & Testing', current: 45, target: 75 },
                ].map((row) => (
                  <div key={row.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{row.name}</span>
                      <span className="font-mono-num text-slate-500">
                        {row.current}% / {row.target}%
                      </span>
                    </div>
                    <div className="relative h-2.5 w-full rounded bg-slate-100">
                      <div
                        className="absolute inset-y-0 left-0 rounded bg-violet-100"
                        style={{ width: `${row.target}%` }}
                      />
                      <div
                        className="relative h-2.5 rounded bg-blue-600"
                        style={{ width: `${row.current}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
              <span>Cosine Similarity + Weighted Gap Scoring</span>
              <span className="font-mono-num font-medium text-violet-700">
                10 Core Skills
              </span>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Capability Strip */}
        <section
          id="workflow"
          className="mt-12 grid gap-4 border-y border-slate-200 bg-white p-6 rounded-xl sm:grid-cols-2 lg:grid-cols-4"
        >
          {[
            {
              icon: FileText,
              title: '01. PDF Resume Extraction',
              desc: 'Parses education, technical skills, academic projects, and certifications from uploaded PDFs.',
            },
            {
              icon: Layers,
              title: '02. Domain Benchmarking',
              desc: 'Evaluates your skillset against Data Analyst, Python, Web, Software, and Business Analyst tracks.',
            },
            {
              icon: TrendingUp,
              title: '03. Skill Gap & Cosine Match',
              desc: 'Separates matched competencies, skills needing improvement, and missing gaps.',
            },
            {
              icon: BookOpen,
              title: '04. Sequenced Learning Plan',
              desc: 'Ranks missing skills by domain weight and links curated study resources with progress tracking.',
            },
          ].map((step) => (
            <div key={step.title} className="space-y-2 p-2">
              <step.icon className="h-5 w-5 text-blue-600" />
              <h3 className="text-sm font-semibold text-slate-900">{step.title}</h3>
              <p className="text-xs leading-relaxed text-slate-600">{step.desc}</p>
            </div>
          ))}
        </section>

        {/* Interactive Career Domain Explorer */}
        <section id="domains" className="mt-14 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Supported Career Domains
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Inspect required proficiency benchmarks and weighted competencies stored in
                PostgreSQL.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-1.5">
            {domains.map((dom) => (
              <button
                key={dom.slug}
                type="button"
                onClick={() => setSelectedSlug(dom.slug)}
                className={`whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                  activeDomain?.slug === dom.slug
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {dom.name}
              </button>
            ))}
          </div>

          {loadingCatalog ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
              Loading domain competency matrices...
            </div>
          ) : activeDomain ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="max-w-2xl space-y-1.5">
                  <h3 className="text-lg font-semibold text-slate-900">
                    {activeDomain.name}
                  </h3>
                  <p className="text-sm text-slate-600">{activeDomain.description}</p>
                </div>
                <div className="flex flex-col items-end gap-1 text-right text-xs">
                  <span className="font-mono-num font-semibold text-slate-900">
                    {activeDomain.avgSalaryBand}
                  </span>
                  <span className="text-violet-700">{activeDomain.demandOutlook}</span>
                </div>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {activeDomain.requirements.map((req) => (
                  <div
                    key={req.skillId}
                    className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {req.skillName}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {req.category} · Weight {req.importanceWeight}/10
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2 font-mono-num text-xs">
                      <span className="text-slate-500">Target</span>
                      <span className="font-semibold text-blue-700">
                        {req.requiredProficiency}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* Readiness Methodology */}
        <section
          id="metrics"
          className="mt-14 rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-blue-600" />
                Weighted Proficiency Coverage
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                Compares your current skill proficiency against each role’s benchmark,
                prioritizing high-impact technical and analytical competencies.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-violet-600" />
                Cosine Vector Alignment
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                Models student skill profiles and target domain profiles as weighted
                vectors to measure directional role alignment.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-blue-600" />
                Longitudinal Progress History
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                Every updated skill, uploaded resume, and regenerated gap report is saved
                in PostgreSQL so you can track readiness growth over your semester.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
