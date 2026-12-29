import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Clock,
  Download,
  FileText,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DomainRadarChart,
  GapDoughnutChart,
  ReadinessRadialGauge,
  ReadinessTrendChart,
  SkillComparisonBarChart,
  SkillSourcesChart,
} from './Charts';
import { downloadReportAsCsv, downloadReportAsPdf } from '../utils/exportReport';
import type {
  DashboardPayload,
  DomainComparisonItem,
  GapSkillItem,
  SavedReportRecord,
  SkillSource,
} from '../types/careerlens';

export type DashboardTab =
  | 'overview'
  | 'profile'
  | 'imports'
  | 'skill-analysis'
  | 'skill-gap'
  | 'recommendations'
  | 'job-market'
  | 'progress';

export interface SharedViewProps {
  data: DashboardPayload;
  selectedDomainId: number;
  onSelectDomain: (domainId: number) => void;
  onNavigate: (tab: DashboardTab) => void;
  onLoadSampleResume: (domainId: number) => Promise<void>;
  onUpsertSkill: (skillId: number, proficiency: number, notes?: string) => Promise<void>;
  onCreateCustomSkill: (
    name: string,
    category: 'technical' | 'soft' | 'tool' | 'database' | 'framework',
    proficiency: number
  ) => Promise<void>;
  onDeleteSkill: (skillId: number) => Promise<void>;
  onToggleLearningComplete: (
    domainId: number,
    skillId: number,
    completed: boolean
  ) => Promise<void>;
  onGenerateReport: (domainId: number) => Promise<void>;
  onUpdateProfile: (payload: {
    fullName: string;
    university: string;
    department: string;
    degree: string;
    graduationYear: number;
    targetDomainId: number | null;
    location: string;
    bio: string;
  }) => Promise<void>;
  busyAction: string | null;
}

export function OverviewView(props: SharedViewProps) {
  const {
    data,
    selectedDomainId,
    onSelectDomain,
    onNavigate,
    onLoadSampleResume,
    onGenerateReport,
    busyAction,
  } = props;

  const activeComparison: DomainComparisonItem | undefined =
    data.domainComparisons.find((d) => d.domainId === selectedDomainId) ??
    data.domainComparisons[0];

  const report = activeComparison?.liveReport;
  const allItems: GapSkillItem[] = report
    ? [
        ...report.matchedSkills,
        ...report.needsImprovementSkills,
        ...report.missingSkills,
      ]
    : [];

  if (data.skills.length === 0 && data.resumes.length === 0) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-medium text-violet-700">Getting Started</p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Analyze your resume, GitHub, and LinkedIn profile
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Upload your PDF or DOCX resume, optionally connect your public GitHub
              repositories or LinkedIn PDF export, and benchmark your readiness across
              industry domains and live Indian job market openings.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('imports')}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Upload className="h-4 w-4" />
                Upload Resume &amp; Import Sources
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => onLoadSampleResume(selectedDomainId)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4 text-violet-600" />
                {busyAction === 'sample'
                  ? 'Loading Sample Resume...'
                  : 'Load Sample BCA Resume'}
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {data.domainComparisons.slice(0, 3).map((dom) => (
            <div key={dom.domainId} className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">{dom.name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{dom.description}</p>
              <p className="mt-3 font-mono-num text-xs text-slate-500">
                {dom.totalRequiredSkills} required skills · {dom.avgSalaryBand}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Domain Switcher & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {data.domainComparisons.map((dom) => (
            <button
              key={dom.domainId}
              type="button"
              onClick={() => onSelectDomain(dom.domainId)}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                dom.domainId === selectedDomainId
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {dom.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          {report && (
            <>
              <button
                type="button"
                onClick={() => downloadReportAsCsv(report)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => downloadReportAsPdf(report, data.student)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <FileText className="h-3.5 w-3.5" />
                PDF
              </button>
            </>
          )}
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => onGenerateReport(selectedDomainId)}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'report' ? 'animate-spin' : ''}`} />
            {busyAction === 'report' ? 'Saving Snapshot...' : 'Save Snapshot'}
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Skills Found</p>
          <p className="mt-2 font-mono-num text-3xl font-bold text-slate-900">
            {data.skills.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Merged across resume, GitHub &amp; manual
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Skills Matched</p>
          <p className="mt-2 font-mono-num text-3xl font-bold text-emerald-700">
            {report?.matchedSkills.length ?? 0}
            <span className="text-base font-normal text-slate-400">
              {' '}
              / {report?.totalRequiredSkills ?? 0}
            </span>
          </p>
          <p className="mt-1 font-mono-num text-xs text-slate-500">
            {report?.skillMatchPercent ?? 0}% match rate
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Identified Gaps</p>
          <p className="mt-2 font-mono-num text-3xl font-bold text-amber-700">
            {(report?.needsImprovementSkills.length ?? 0) +
              (report?.missingSkills.length ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {report?.needsImprovementSkills.length ?? 0} improve ·{' '}
            {report?.missingSkills.length ?? 0} missing
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Career Readiness</p>
          <p className="mt-2 font-mono-num text-3xl font-bold text-blue-600">
            {report?.readinessScore ?? 0}%
          </p>
          <p className="mt-1 text-xs font-medium text-violet-700">
            {report?.readinessLabel ?? 'Beginner'} · {activeComparison?.name}
          </p>
        </div>
      </div>

      {/* Charts Row 1: Gauge, Radar, Doughnut */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
          <h3 className="text-sm font-semibold text-slate-900">Readiness Gauge</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Weighted score &amp; TF-IDF cosine alignment
          </p>
          <div className="mt-4">
            <ReadinessRadialGauge
              readinessScore={report?.readinessScore ?? 0}
              readinessLabel={report?.readinessLabel ?? 'Beginner'}
              skillMatchPercent={report?.skillMatchPercent ?? 0}
              cosineSimilarityScore={report?.cosineSimilarityScore ?? 0}
              domainName={activeComparison?.name ?? ''}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
          <h3 className="text-sm font-semibold text-slate-900">Skill Level Radar</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            My proficiency vs. {activeComparison?.name} target
          </p>
          <div className="mt-3">
            <DomainRadarChart items={allItems} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
          <h3 className="text-sm font-semibold text-slate-900">Gap Breakdown</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Possessed vs. Needs Improvement vs. Missing
          </p>
          <div className="mt-3">
            <GapDoughnutChart
              possessed={report?.matchedSkills.length ?? 0}
              improve={report?.needsImprovementSkills.length ?? 0}
              missing={report?.missingSkills.length ?? 0}
            />
          </div>
        </div>
      </div>

      {/* Charts Row 2: Horizontal Bar Comparison + Skill Sources + Explore Other Domains */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Skill-by-Skill Benchmark Comparison
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                ★ indicates trending in {report?.location ?? 'India'} job market
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('skill-gap')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Open Full 6-Part Report
            </button>
          </div>
          <div className="mt-4">
            <SkillComparisonBarChart items={allItems} />
          </div>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-sm font-semibold text-slate-900">Skill Sources</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Evidence distribution across Resume, GitHub, LinkedIn &amp; Manual input
            </p>
            <div className="mt-3">
              {report && <SkillSourcesChart breakdown={report.sourceBreakdown} />}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-sm font-semibold text-slate-900">
              Explore Other Domains
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Live readiness comparison across all {data.domainComparisons.length} career
              tracks
            </p>
            <div className="mt-4 space-y-2.5">
              {[...data.domainComparisons]
                .sort((a, b) => b.readinessScore - a.readinessScore)
                .map((dom) => (
                  <button
                    key={dom.domainId}
                    type="button"
                    onClick={() => onSelectDomain(dom.domainId)}
                    className={`w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                      dom.domainId === selectedDomainId
                        ? 'border-blue-600 bg-blue-50/50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">{dom.name}</span>
                      <span className="font-mono-num font-bold text-blue-700">
                        {dom.readinessScore}% · {dom.readinessLabel}
                      </span>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SkillAnalysisView(props: SharedViewProps) {
  const { data, onUpsertSkill, onCreateCustomSkill, onDeleteSkill, busyAction } = props;
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | SkillSource>('all');

  const [selectedCatalogId, setSelectedCatalogId] = useState<number>(
    data.catalogSkills[0]?.id ?? 1
  );
  const [catalogProf, setCatalogProf] = useState<number>(65);

  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<
    'technical' | 'soft' | 'tool' | 'database' | 'framework'
  >('technical');
  const [customProf, setCustomProf] = useState<number>(65);

  const filteredCatalog = data.catalogSkills.filter((sk) =>
    sk.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredStudentSkills =
    sourceFilter === 'all'
      ? data.skills
      : data.skills.filter((sk) =>
          (sk.sourcesJson ?? [sk.source]).includes(sourceFilter)
        );

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    await onCreateCustomSkill(customName.trim(), customCategory, customProf);
    setCustomName('');
  };

  return (
    <div className="space-y-6">
      {/* Add Catalog or Custom Skills */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-6">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Add from Verified Skills Catalogue
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Search normalized skills and set your proficiency rating
            </p>
          </div>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search skills (e.g., Python, Power BI, SQL, React)..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          />

          <div className="grid gap-3 sm:grid-cols-[1fr_130px_auto] items-end">
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                Matching Skills ({filteredCatalog.length})
              </label>
              <select
                value={selectedCatalogId}
                onChange={(e) => setSelectedCatalogId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                {filteredCatalog.map((sk) => (
                  <option key={sk.id} value={sk.id}>
                    {sk.name} ({sk.category})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                Proficiency ({catalogProf}%)
              </label>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={catalogProf}
                onChange={(e) => setCatalogProf(Number(e.target.value))}
                className="mt-2.5 w-full accent-blue-600"
              />
            </div>

            <button
              type="button"
              disabled={busyAction !== null || filteredCatalog.length === 0}
              onClick={() =>
                onUpsertSkill(selectedCatalogId, catalogProf, 'Added via Skill Analysis')
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Skill
            </button>
          </div>
        </div>

        <form
          onSubmit={handleCustomSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-6"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Add Free-Text Custom Skill
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Add domain-specific tools, libraries, or soft skills not yet in the catalogue
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                Skill Name
              </label>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g., Apache Spark or Public Speaking"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                Category
              </label>
              <select
                value={customCategory}
                onChange={(e) =>
                  setCustomCategory(
                    e.target.value as
                      | 'technical'
                      | 'soft'
                      | 'tool'
                      | 'database'
                      | 'framework'
                  )
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="technical">Technical</option>
                <option value="framework">Framework / Library</option>
                <option value="database">Database</option>
                <option value="tool">Tool / Platform</option>
                <option value="soft">Soft Skill</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex-1">
              <label className="block text-[11px] font-medium text-slate-600">
                Self-Rated Proficiency ({customProf}%)
              </label>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={customProf}
                onChange={(e) => setCustomProf(Number(e.target.value))}
                className="mt-1.5 w-full accent-blue-600"
              />
            </div>
            <button
              type="submit"
              disabled={busyAction !== null || !customName.trim()}
              className="rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:bg-slate-200 disabled:text-slate-400"
            >
              Add Custom Skill
            </button>
          </div>
        </form>
      </div>

      {/* Merged Skills Inventory with Source & Confidence */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Normalized Multi-Source Skills ({filteredStudentSkills.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Skills confirmed by multiple sources automatically earn higher confidence
              scores.
            </p>
          </div>

          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'all', label: 'All Sources' },
                { id: 'resume', label: 'Resume' },
                { id: 'github', label: 'GitHub' },
                { id: 'linkedin', label: 'LinkedIn' },
                { id: 'manual', label: 'Manual' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceFilter(tab.id)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  sourceFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 pr-4 font-medium">Skill</th>
                <th className="px-3 py-2.5 font-medium">Category</th>
                <th className="px-3 py-2.5 font-medium">Sources</th>
                <th className="px-3 py-2.5 font-medium">Tier</th>
                <th className="px-3 py-2.5 text-right font-medium">Confidence</th>
                <th className="px-3 py-2.5 text-right font-medium">Proficiency</th>
                <th className="py-2.5 pl-3 text-right font-medium">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudentSkills.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No skills found for this filter.
                  </td>
                </tr>
              ) : (
                filteredStudentSkills.map((sk) => (
                  <tr key={sk.skillId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 font-semibold text-slate-900">
                      {sk.skillName}
                    </td>
                    <td className="px-3 py-2.5 capitalize text-slate-600">
                      {sk.category}
                    </td>
                    <td className="px-3 py-2.5 capitalize text-slate-600">
                      {(sk.sourcesJson ?? [sk.source]).join(' · ')}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-indigo-700">
                      {sk.proficiencyTier}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num text-slate-700">
                      {sk.confidence}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-blue-700">
                      {sk.proficiency}%
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => onDeleteSkill(sk.skillId)}
                        aria-label={`Remove ${sk.skillName}`}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function SkillGapView(props: SharedViewProps) {
  const {
    data,
    selectedDomainId,
    onSelectDomain,
    onUpsertSkill,
    onGenerateReport,
    busyAction,
  } = props;
  const [draftValues, setDraftValues] = useState<Record<number, number>>({});

  const activeDom =
    data.domainComparisons.find((d) => d.domainId === selectedDomainId) ??
    data.domainComparisons[0];
  const report = activeDom?.liveReport;

  const allItems: GapSkillItem[] = report
    ? [
        ...report.matchedSkills,
        ...report.needsImprovementSkills,
        ...report.missingSkills,
      ].sort((a, b) => a.priorityOrder - b.priorityOrder)
    : [];

  const resumeSkills = data.skills.filter((s) =>
    (s.sourcesJson ?? [s.source]).includes('resume')
  );
  const otherSourceSkills = data.skills.filter(
    (s) => !(s.sourcesJson ?? [s.source]).includes('resume')
  );

  return (
    <div className="space-y-6">
      {/* Header & Domain Selector */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Complete 6-Section Skill Gap Report
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Target Domain: <strong>{activeDom?.name}</strong> · Readiness:{' '}
              <strong className="font-mono-num text-blue-700">
                {report?.readinessScore ?? 0}% ({report?.readinessLabel})
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {report && (
              <>
                <button
                  type="button"
                  onClick={() => downloadReportAsCsv(report)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => downloadReportAsPdf(report, data.student)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Download PDF
                </button>
              </>
            )}
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => onGenerateReport(selectedDomainId)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'report' ? 'animate-spin' : ''}`} />
              Save Snapshot
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {data.domainComparisons.map((dom) => (
            <button
              key={dom.domainId}
              type="button"
              onClick={() => onSelectDomain(dom.domainId)}
              className={`rounded-lg border p-3 text-left transition-colors ${
                dom.domainId === selectedDomainId
                  ? 'border-blue-600 bg-blue-50/50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">{dom.name}</span>
                <span className="font-mono-num font-bold text-blue-700">
                  {dom.readinessScore}%
                </span>
              </div>
              <p className="mt-1 font-mono-num text-[11px] text-slate-500">
                {dom.matchedCount} possessed · {dom.improvementCount} improve ·{' '}
                {dom.missingCount} missing
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Section 1 & 2: Existing Skills (Resume vs Other Sources) + Domain Required Skills */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-6">
          <h3 className="text-sm font-semibold text-slate-900">
            1. Existing Skills Identified from Resume &amp; Connected Sources
          </h3>

          <div>
            <p className="text-xs font-semibold text-blue-700">
              From Resume ({resumeSkills.length})
            </p>
            {resumeSkills.length === 0 ? (
              <p className="mt-1 text-xs text-slate-500">
                No resume skills parsed yet.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-slate-100 text-xs">
                {resumeSkills.map((sk) => (
                  <div key={sk.skillId} className="flex justify-between py-1.5">
                    <span className="font-medium text-slate-800">
                      {sk.skillName} ·{' '}
                      <span className="text-slate-500 capitalize">
                        {(sk.sourcesJson ?? [sk.source]).join(', ')}
                      </span>
                    </span>
                    <span className="font-mono-num text-slate-700">
                      {sk.proficiency}% ({sk.proficiencyTier})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold text-violet-700">
              From GitHub / LinkedIn / Manual ({otherSourceSkills.length})
            </p>
            {otherSourceSkills.length === 0 ? (
              <p className="mt-1 text-xs text-slate-500">
                No additional source-only skills added yet.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-slate-100 text-xs">
                {otherSourceSkills.map((sk) => (
                  <div key={sk.skillId} className="flex justify-between py-1.5">
                    <span className="font-medium text-slate-800">
                      {sk.skillName} ·{' '}
                      <span className="text-slate-500 capitalize">
                        {(sk.sourcesJson ?? [sk.source]).join(', ')}
                      </span>
                    </span>
                    <span className="font-mono-num text-slate-700">
                      {sk.proficiency}% ({sk.proficiencyTier})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 lg:col-span-6">
          <h3 className="text-sm font-semibold text-slate-900">
            2. Skills Required for {activeDom?.name} ({allItems.length})
          </h3>
          <div className="divide-y divide-slate-100 text-xs">
            {allItems.map((item) => (
              <div key={item.skillId} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-medium text-slate-900">{item.skillName}</span>
                  <span className="ml-2 text-slate-500">
                    {item.importanceTier} Priority
                    {item.isTrending ? ' · Trending' : ''}
                  </span>
                </div>
                <span className="font-mono-num font-semibold text-slate-700">
                  Target {item.requiredProficiency}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sections 3, 4, 5: Possessed (Green), Missing (Red), Improve (Amber) */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-emerald-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-emerald-700">
            3. Skills I Already Possess ({report?.matchedSkills.length ?? 0})
          </h3>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {report?.matchedSkills.length === 0 ? (
              <p className="py-4 text-slate-500">None meeting target threshold yet.</p>
            ) : (
              report?.matchedSkills.map((s) => (
                <div key={s.skillId} className="flex justify-between py-2">
                  <span className="font-medium text-slate-900">{s.skillName}</span>
                  <span className="font-mono-num font-semibold text-emerald-700">
                    {s.studentProficiency}% / {s.requiredProficiency}%
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-rose-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-rose-700">
            4. Missing Skills to Develop ({report?.missingSkills.length ?? 0})
          </h3>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {report?.missingSkills.length === 0 ? (
              <p className="py-4 text-slate-500">No missing skills detected.</p>
            ) : (
              report?.missingSkills.map((s) => (
                <div key={s.skillId} className="flex justify-between py-2">
                  <span className="font-medium text-slate-900">
                    {s.skillName}
                    {s.isTrending ? ' · Trending' : ''}
                  </span>
                  <span className="font-mono-num font-semibold text-rose-700">
                    0% / {s.requiredProficiency}%
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-amber-700">
            5. Skills to Improve ({report?.needsImprovementSkills.length ?? 0})
          </h3>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {report?.needsImprovementSkills.length === 0 ? (
              <p className="py-4 text-slate-500">No partial gaps detected.</p>
            ) : (
              report?.needsImprovementSkills.map((s) => (
                <div key={s.skillId} className="flex justify-between py-2">
                  <span className="font-medium text-slate-900">{s.skillName}</span>
                  <span className="font-mono-num font-semibold text-amber-700">
                    {s.studentProficiency}% → {s.requiredProficiency}%
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Section 6: Prioritized Learn Next List + Inline Proficiency Calibration */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="border-b border-slate-100 pb-4">
          <h3 className="text-sm font-semibold text-slate-900">
            6. Prioritized &ldquo;Learn Next&rdquo; Action Plan &amp; Live Calibration
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Ranked 1..N by importance weight, market demand, and gap size. Adjust sliders
            to calibrate proficiencies in PostgreSQL.
          </p>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 pr-3 font-medium">Rank</th>
                <th className="px-3 py-2.5 font-medium">Skill &amp; Reason</th>
                <th className="px-3 py-2.5 font-medium">Priority</th>
                <th className="px-3 py-2.5 font-medium">Est. Time</th>
                <th className="px-3 py-2.5 font-medium">Adjust Level</th>
                <th className="py-2.5 pl-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(report?.recommendations ?? []).map((rec) => {
                const val = draftValues[rec.skillId] ?? rec.currentProficiency;
                const dirty =
                  draftValues[rec.skillId] !== undefined &&
                  draftValues[rec.skillId] !== rec.currentProficiency;

                return (
                  <tr key={rec.skillId} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3 font-mono-num font-bold text-blue-700">
                      #{rec.rank}
                    </td>
                    <td className="px-3 py-3 max-w-md">
                      <p className="font-semibold text-slate-900">
                        {rec.skillName}
                        {rec.isTrending && (
                          <span className="ml-2 text-[11px] font-semibold text-violet-700">
                            · Trending
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600">{rec.reason}</p>
                      <a
                        href={rec.resourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
                      >
                        {rec.resourceTitle}
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-800">
                      {rec.priorityBadge}
                    </td>
                    <td className="px-3 py-3 font-mono-num text-slate-700">
                      {rec.estimatedHours}h
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={val}
                          onChange={(e) =>
                            setDraftValues((prev) => ({
                              ...prev,
                              [rec.skillId]: Number(e.target.value),
                            }))
                          }
                          aria-label={`${rec.skillName} proficiency`}
                          className="w-24 accent-blue-600"
                        />
                        <span className="w-9 font-mono-num text-slate-800">{val}%</span>
                      </div>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        disabled={!dirty || busyAction !== null}
                        onClick={async () => {
                          await onUpsertSkill(rec.skillId, val);
                          setDraftValues((prev) => {
                            const next = { ...prev };
                            delete next[rec.skillId];
                            return next;
                          });
                        }}
                        className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400"
                      >
                        Save
                      </button>
                    </td>
                  </tr>
                );
              })}
              {(report?.recommendations.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-emerald-700">
                    All required skills for {activeDom?.name} meet target proficiency.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function LearningRoadmapView(props: SharedViewProps) {
  const {
    data,
    selectedDomainId,
    onUpsertSkill,
    onToggleLearningComplete,
    onGenerateReport,
    busyAction,
  } = props;
  const activeDom =
    data.domainComparisons.find((d) => d.domainId === selectedDomainId) ??
    data.domainComparisons[0];
  const recommendations = activeDom?.liveReport.recommendations ?? [];

  const phases = [
    'Phase 1: Core Foundations',
    'Phase 2: Applied Tools & Frameworks',
    'Phase 3: Domain Mastery',
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Week-by-Week Personalized Roadmap — {activeDom?.name}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Prerequisites scheduled first, followed by high-weight and trending skills,
            free resources, and hands-on capstone project ideas.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-[11px] text-slate-500">Remaining Effort</p>
            <p className="font-mono-num text-lg font-bold text-violet-700">
              {activeDom?.liveReport.totalEstimatedHours ?? 0} hours
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => onGenerateReport(selectedDomainId)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            Refresh Plan
          </button>
        </div>
      </div>

      {recommendations.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-emerald-700">
            Target Benchmark Achieved
          </p>
          <p className="mt-1 text-xs text-slate-600">
            You meet or exceed every required skill threshold for {activeDom?.name}.
          </p>
        </div>
      ) : (
        phases.map((phase) => {
          const items = recommendations.filter((r) => r.phase === phase);
          if (items.length === 0) return null;

          return (
            <section
              key={phase}
              className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-semibold text-slate-900">{phase}</h3>
                <span className="font-mono-num text-xs text-slate-500">
                  {items.length} skill{items.length === 1 ? '' : 's'} ·{' '}
                  {items.reduce((s, r) => s + r.estimatedHours, 0)}h est.
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {items.map((rec) => {
                  const nextBoost = Math.min(100, rec.currentProficiency + 15);
                  return (
                    <div
                      key={rec.skillId}
                      className="flex flex-col justify-between gap-4 py-4 md:flex-row md:items-center"
                    >
                      <div className="space-y-1.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={Boolean(rec.completed)}
                            disabled={busyAction !== null}
                            onChange={(e) =>
                              onToggleLearningComplete(
                                selectedDomainId,
                                rec.skillId,
                                e.target.checked
                              )
                            }
                            aria-label={`Mark ${rec.skillName} complete`}
                            className="h-4 w-4 rounded border-slate-300 accent-emerald-600"
                          />
                          <span className="font-mono-num font-bold text-blue-700">
                            #{rec.rank} · {rec.weekLabel}
                          </span>
                          <span
                            className={`font-semibold text-sm ${
                              rec.completed
                                ? 'line-through text-slate-400'
                                : 'text-slate-900'
                            }`}
                          >
                            {rec.skillName}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-600">
                            {rec.priorityBadge} Priority
                          </span>
                          {rec.isTrending && (
                            <>
                              <span className="text-slate-400">·</span>
                              <span className="font-semibold text-violet-700">
                                Trending
                              </span>
                            </>
                          )}
                          <span className="text-slate-400">·</span>
                          <span className="inline-flex items-center gap-1 font-mono-num text-slate-600">
                            <Clock className="h-3 w-3" />
                            {rec.estimatedHours}h
                          </span>
                        </div>

                        <p className="text-xs leading-relaxed text-slate-600">
                          {rec.reason}
                        </p>

                        {rec.projectIdea && (
                          <p className="text-xs text-slate-700">
                            <strong>Project Idea:</strong> {rec.projectIdea}
                          </p>
                        )}

                        <div className="pt-0.5 text-xs">
                          <a
                            href={rec.resourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            {rec.resourceTitle} ({rec.resourceProvider})
                            <ArrowUpRight className="h-3 w-3" />
                          </a>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-4">
                        <div className="text-right font-mono-num text-xs">
                          <p className="text-slate-500">Current / Target</p>
                          <p className="font-semibold text-slate-900">
                            {rec.currentProficiency}% / {rec.targetProficiency}%
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() =>
                            onUpsertSkill(
                              rec.skillId,
                              nextBoost,
                              `Completed study milestone for ${rec.skillName}`
                            )
                          }
                          className="whitespace-nowrap rounded-lg border border-blue-600 bg-white px-3.5 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-50 disabled:opacity-60"
                        >
                          Log +15% Progress
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}

export function ProgressHistoryView(props: SharedViewProps) {
  const { data } = props;
  const [reportAId, setReportAId] = useState<number | null>(
    data.reports[0]?.id ?? null
  );
  const [reportBId, setReportBId] = useState<number | null>(
    data.reports[1]?.id ?? data.reports[0]?.id ?? null
  );

  useEffect(() => {
    if (data.reports.length > 0 && !reportAId) {
      setReportAId(data.reports[0].id);
      setReportBId(data.reports[1]?.id ?? data.reports[0].id);
    }
  }, [data.reports.length]);

  const reportA: SavedReportRecord | null =
    data.reports.find((r) => r.id === reportAId) ?? data.reports[0] ?? null;
  const reportB: SavedReportRecord | null =
    data.reports.find((r) => r.id === reportBId) ?? null;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-900">
          Career Readiness Progression Over Time
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Line chart of readiness % across saved snapshots
        </p>
        <div className="mt-4">
          <ReadinessTrendChart reports={data.reports} />
        </div>
      </div>

      {/* Compare Any Two Reports */}
      {data.reports.length >= 2 && reportA && reportB && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Compare Any Two Reports
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Evaluate improvement between snapshots
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <select
                value={reportA.id}
                onChange={(e) => setReportAId(Number(e.target.value))}
                aria-label="Select first report"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                {data.reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    #{r.id} {r.domainName} ({r.readinessScore}%)
                  </option>
                ))}
              </select>
              <span className="text-slate-400">vs</span>
              <select
                value={reportB.id}
                onChange={(e) => setReportBId(Number(e.target.value))}
                aria-label="Select second report"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                {data.reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    #{r.id} {r.domainName} ({r.readinessScore}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-slate-500">Readiness Delta (A − B)</p>
              <p className="mt-1 font-mono-num text-xl font-bold text-blue-700">
                {reportA.readinessScore - reportB.readinessScore >= 0 ? '+' : ''}
                {reportA.readinessScore - reportB.readinessScore}%
              </p>
              <p className="mt-0.5 font-mono-num text-slate-600">
                {reportA.readinessScore}% vs {reportB.readinessScore}%
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-slate-500">Matched Skills Delta</p>
              <p className="mt-1 font-mono-num text-xl font-bold text-emerald-700">
                {reportA.matchedCount - reportB.matchedCount >= 0 ? '+' : ''}
                {reportA.matchedCount - reportB.matchedCount}
              </p>
              <p className="mt-0.5 font-mono-num text-slate-600">
                {reportA.matchedCount} vs {reportB.matchedCount} matched
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-slate-500">Missing Skills Delta</p>
              <p className="mt-1 font-mono-num text-xl font-bold text-violet-700">
                {reportA.missingCount - reportB.missingCount >= 0 ? '+' : ''}
                {reportA.missingCount - reportB.missingCount}
              </p>
              <p className="mt-0.5 font-mono-num text-slate-600">
                {reportA.missingCount} vs {reportB.missingCount} missing
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <h3 className="text-sm font-semibold text-slate-900">
            Saved Reports ({data.reports.length})
          </h3>
          <div className="mt-4 divide-y divide-slate-100">
            {data.reports.length === 0 ? (
              <p className="py-8 text-xs text-slate-500">
                No saved reports yet. Click &ldquo;Save Snapshot&rdquo; on the Dashboard.
              </p>
            ) : (
              data.reports.map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => setReportAId(rep.id)}
                    className="text-left"
                  >
                    <p className="font-semibold text-slate-900">
                      #{rep.id} · {rep.domainName}
                    </p>
                    <p className="mt-0.5 font-mono-num text-[11px] text-slate-500">
                      {new Date(rep.createdAt).toLocaleString()} · {rep.matchedCount}{' '}
                      matched · {rep.missingCount} missing
                    </p>
                  </button>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num font-bold text-blue-700">
                      {rep.readinessScore}%
                    </span>
                    <button
                      type="button"
                      onClick={() => downloadReportAsPdf(rep.reportJson, data.student)}
                      className="rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-50"
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadReportAsCsv(rep.reportJson)}
                      className="rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-50"
                    >
                      CSV
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <h3 className="text-sm font-semibold text-slate-900">
            Learning &amp; Skill Update History
          </h3>
          <div className="mt-4 divide-y divide-slate-100">
            {data.progressHistory.length === 0 ? (
              <p className="py-8 text-xs text-slate-500">
                No skill updates logged yet.
              </p>
            ) : (
              data.progressHistory.slice(0, 14).map((item) => (
                <div key={item.id} className="py-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-900">
                      {item.skillName ?? item.actionType.replace(/_/g, ' ')}
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{item.notes}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfileView(props: SharedViewProps) {
  const { data, onUpdateProfile, busyAction } = props;
  const student = data.student;

  const [fullName, setFullName] = useState(student.fullName);
  const [university, setUniversity] = useState(student.university);
  const [department, setDepartment] = useState(student.department);
  const [degree, setDegree] = useState(student.degree);
  const [graduationYear, setGraduationYear] = useState(student.graduationYear);
  const [targetDomainId, setTargetDomainId] = useState<number>(
    student.targetDomainId ?? data.domainComparisons[0]?.domainId ?? 1
  );
  const [location, setLocation] = useState<string>(student.location || 'India');
  const [bio, setBio] = useState(student.bio);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile({
      fullName,
      university,
      department,
      degree,
      graduationYear,
      targetDomainId,
      location,
      bio,
    });
  };

  return (
    <form
      onSubmit={handleProfileSave}
      className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 space-y-5"
    >
      <div className="border-b border-slate-100 pb-3">
        <h2 className="text-base font-semibold text-slate-900">
          Student Personal &amp; Academic Profile
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">{student.email}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-slate-700">Full Name</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            College / University
          </label>
          <input
            type="text"
            value={university}
            onChange={(e) => setUniversity(e.target.value)}
            placeholder="e.g., Christ University, Bengaluru"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Department</label>
          <input
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Computer Applications"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Degree</label>
            <input
              type="text"
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Graduation Year
            </label>
            <input
              type="number"
              min={2000}
              max={2035}
              value={graduationYear}
              onChange={(e) => setGraduationYear(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-num text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Preferred Job Domain
          </label>
          <select
            value={targetDomainId}
            onChange={(e) => setTargetDomainId(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {data.domainComparisons.map((d) => (
              <option key={d.domainId} value={d.domainId}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Preferred Job Location
          </label>
          <select
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            {data.locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700">
          Career Objective / Notes
        </label>
        <textarea
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Summarize your target roles, internships, or career goals..."
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={busyAction !== null}
        className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
      >
        {busyAction === 'profile' ? 'Saving Profile...' : 'Save Profile Changes'}
      </button>
    </form>
  );
}
