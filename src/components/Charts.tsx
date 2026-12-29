import React, { useState } from 'react';
import type {
  GapSkillItem,
  ReadinessLabel,
  SavedReportRecord,
  SkillSource,
} from '../types/careerlens';

export function ReadinessRadialGauge({
  readinessScore,
  readinessLabel,
  skillMatchPercent,
  cosineSimilarityScore,
  domainName,
}: {
  readinessScore: number;
  readinessLabel: ReadinessLabel;
  skillMatchPercent: number;
  cosineSimilarityScore: number;
  domainName: string;
}) {
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, readinessScore));
  const strokeOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-between gap-5 py-2">
      <div className="relative flex items-center justify-center">
        <svg
          className="h-44 w-44 -rotate-90"
          viewBox="0 0 160 160"
          role="img"
          aria-label={`Career readiness ${clamped}%`}
        >
          <defs>
            <linearGradient id="careerlensGauge" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#6D28D9" />
            </linearGradient>
          </defs>
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="12"
          />
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="url(#careerlensGauge)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeOffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono-num text-3xl font-bold tracking-tight text-slate-900">
            {clamped}%
          </span>
          <span className="mt-0.5 text-xs font-medium text-indigo-700">
            {readinessLabel}
          </span>
        </div>
      </div>

      <div className="w-full space-y-2 border-t border-slate-100 pt-4 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Target Role</span>
          <span className="font-medium text-slate-900">{domainName}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Skill Match %</span>
          <span className="font-mono-num font-semibold text-blue-700">
            {skillMatchPercent}%
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500">TF-IDF / Cosine Similarity</span>
          <span className="font-mono-num font-semibold text-violet-700">
            {cosineSimilarityScore}%
          </span>
        </div>
      </div>
    </div>
  );
}

export function GapDoughnutChart({
  possessed,
  improve,
  missing,
}: {
  possessed: number;
  improve: number;
  missing: number;
}) {
  const total = Math.max(1, possessed + improve + missing);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  const pLen = (possessed / total) * circumference;
  const iLen = (improve / total) * circumference;
  const mLen = (missing / total) * circumference;

  return (
    <div className="flex flex-col items-center gap-4 py-2">
      <div className="relative flex items-center justify-center">
        <svg viewBox="0 0 140 140" className="h-40 w-40 -rotate-90" role="img" aria-label="Skill gap distribution">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="18" />
          {possessed > 0 && (
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="#16A34A"
              strokeWidth="18"
              strokeDasharray={`${pLen} ${circumference}`}
              strokeDashoffset={0}
            />
          )}
          {improve > 0 && (
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="#D97706"
              strokeWidth="18"
              strokeDasharray={`${iLen} ${circumference}`}
              strokeDashoffset={-pLen}
            />
          )}
          {missing > 0 && (
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="#DC2626"
              strokeWidth="18"
              strokeDasharray={`${mLen} ${circumference}`}
              strokeDashoffset={-(pLen + iLen)}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono-num text-xl font-bold text-slate-900">
            {possessed + improve + missing}
          </span>
          <span className="text-[11px] text-slate-500">Required</span>
        </div>
      </div>

      <div className="w-full space-y-2 border-t border-slate-100 pt-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
            Possessed
          </span>
          <span className="font-mono-num font-semibold text-emerald-700">{possessed}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-600" />
            Needs Improvement
          </span>
          <span className="font-mono-num font-semibold text-amber-700">{improve}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" />
            Missing
          </span>
          <span className="font-mono-num font-semibold text-rose-700">{missing}</span>
        </div>
      </div>
    </div>
  );
}

export function SkillSourcesChart({
  breakdown,
}: {
  breakdown: Record<SkillSource, number>;
}) {
  const rows: Array<{ key: SkillSource; label: string; color: string }> = [
    { key: 'resume', label: 'Resume (PDF/DOCX)', color: 'bg-blue-600' },
    { key: 'github', label: 'GitHub Public API', color: 'bg-violet-600' },
    { key: 'linkedin', label: 'LinkedIn Export', color: 'bg-indigo-500' },
    { key: 'manual', label: 'Manual Entry', color: 'bg-slate-600' },
  ];

  const maxVal = Math.max(1, ...rows.map((r) => breakdown[r.key] ?? 0));

  return (
    <div className="space-y-3.5 py-2">
      {rows.map((row) => {
        const count = breakdown[row.key] ?? 0;
        const widthPct = Math.round((count / maxVal) * 100);
        return (
          <div key={row.key} className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-700">{row.label}</span>
              <span className="font-mono-num font-semibold text-slate-900">
                {count} skill{count === 1 ? '' : 's'}
              </span>
            </div>
            <div className="h-2.5 w-full rounded bg-slate-100">
              <div
                className={`h-2.5 rounded transition-all duration-300 ${row.color}`}
                style={{ width: `${count === 0 ? 0 : Math.max(6, widthPct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function SkillComparisonBarChart({ items }: { items: GapSkillItem[] }) {
  const [hoveredSkillId, setHoveredSkillId] = useState<number | null>(null);
  const sorted = [...items].sort((a, b) => a.priorityOrder - b.priorityOrder);
  const activeItem = sorted.find((s) => s.skillId === hoveredSkillId) ?? null;

  if (sorted.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500">
        No skill benchmarks available for this domain.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex items-center gap-5">
          <span className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-600" />
            Possessed
          </span>
          <span className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-500" />
            Improve
          </span>
          <span className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-violet-500/35 border border-violet-600" />
            Required Level
          </span>
        </div>
        {activeItem ? (
          <div className="font-mono-num text-slate-700">
            {activeItem.skillName}: {activeItem.studentProficiency}% /{' '}
            {activeItem.requiredProficiency}% (
            {activeItem.gap > 0 ? `-${activeItem.gap}% gap` : 'Met'})
          </div>
        ) : (
          <span>Hover any bar to inspect skill gap details</span>
        )}
      </div>

      <div className="space-y-2.5">
        {sorted.map((item) => {
          const isHovered = hoveredSkillId === item.skillId;
          const barColor =
            item.status === 'matched'
              ? 'bg-emerald-600'
              : item.status === 'needs_improvement'
                ? 'bg-amber-500'
                : 'bg-rose-400';
          const statusText =
            item.status === 'matched'
              ? 'Possessed'
              : item.status === 'needs_improvement'
                ? `-${item.gap}%`
                : 'Missing';
          const statusClass =
            item.status === 'matched'
              ? 'text-emerald-700'
              : item.status === 'needs_improvement'
                ? 'text-amber-700'
                : 'text-rose-700';

          return (
            <div
              key={item.skillId}
              onMouseEnter={() => setHoveredSkillId(item.skillId)}
              onMouseLeave={() => setHoveredSkillId(null)}
              className={`grid grid-cols-[165px_1fr_84px] items-center gap-3 rounded-md px-2 py-1.5 transition-colors ${
                isHovered ? 'bg-slate-100/80' : ''
              }`}
            >
              <div className="min-w-0 truncate text-xs font-medium text-slate-800" title={item.skillName}>
                {item.skillName}
                {item.isTrending ? ' ★' : ''}
              </div>

              <div className="relative h-5 w-full rounded bg-slate-100">
                <div
                  className="absolute top-0 bottom-0 z-10 w-0.5 bg-violet-700"
                  style={{ left: `${Math.min(100, item.requiredProficiency)}%` }}
                  title={`Required: ${item.requiredProficiency}%`}
                />
                <div
                  className="absolute inset-y-0 left-0 rounded bg-violet-100/60"
                  style={{ width: `${Math.min(100, item.requiredProficiency)}%` }}
                />
                <div
                  className={`relative z-[5] h-5 rounded transition-all duration-300 ${barColor}`}
                  style={{ width: `${Math.min(100, item.studentProficiency)}%` }}
                />
              </div>

              <div className="flex items-center justify-end gap-2 text-right font-mono-num text-xs">
                <span className="text-slate-700">{item.studentProficiency}%</span>
                <span className={`w-14 font-medium ${statusClass}`}>{statusText}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DomainRadarChart({ items }: { items: GapSkillItem[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const axes = [...items].sort((a, b) => a.priorityOrder - b.priorityOrder).slice(0, 8);

  if (axes.length < 3) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500">
        Need at least 3 skills to render competency radar.
      </div>
    );
  }

  const size = 300;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 96;
  const angleStep = (2 * Math.PI) / axes.length;

  const getPoint = (idx: number, valPercent: number) => {
    const angle = -Math.PI / 2 + idx * angleStep;
    const r = (Math.max(0, Math.min(100, valPercent)) / 100) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const studentPolygon = axes
    .map((item, i) => {
      const pt = getPoint(i, item.studentProficiency);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  const targetPolygon = axes
    .map((item, i) => {
      const pt = getPoint(i, item.requiredProficiency);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  const activeAxis = hoveredIdx !== null ? axes[hoveredIdx] : null;

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-64 w-full max-w-[300px]"
        role="img"
        aria-label="Competency radar comparing current proficiency to domain target"
      >
        {[25, 50, 75, 100].map((ring) => (
          <circle
            key={ring}
            cx={cx}
            cy={cy}
            r={(ring / 100) * maxR}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="1"
          />
        ))}

        {axes.map((item, i) => {
          const outer = getPoint(i, 100);
          const labelPt = getPoint(i, 122);
          const anchor =
            labelPt.x < cx - 12
              ? 'end'
              : labelPt.x > cx + 12
                ? 'start'
                : 'middle';
          const shortName =
            item.skillName.length > 13
              ? `${item.skillName.slice(0, 12)}…`
              : item.skillName;

          return (
            <g key={item.skillId}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor={anchor}
                dominantBaseline="middle"
                className="fill-slate-600 text-[9.5px] font-medium"
              >
                {shortName}
              </text>
            </g>
          );
        })}

        <polygon
          points={targetPolygon}
          fill="rgba(109, 40, 217, 0.08)"
          stroke="#6D28D9"
          strokeWidth="1.75"
          strokeDasharray="4 3"
        />

        <polygon
          points={studentPolygon}
          fill="rgba(37, 99, 235, 0.22)"
          stroke="#2563EB"
          strokeWidth="2"
        />

        {axes.map((item, i) => {
          const pt = getPoint(i, item.studentProficiency);
          return (
            <circle
              key={item.skillId}
              cx={pt.x}
              cy={pt.y}
              r={hoveredIdx === i ? 5.5 : 3.5}
              fill="#2563EB"
              stroke="#FFFFFF"
              strokeWidth="1.5"
              className="cursor-pointer transition-all"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
          );
        })}
      </svg>

      <div className="mt-1 flex w-full items-center justify-between border-t border-slate-100 pt-3 text-xs">
        <div className="flex items-center gap-4 text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-blue-600" />
            My Level
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-3 border-t-2 border-dashed border-violet-700" />
            Required
          </span>
        </div>
        <div className="font-mono-num text-slate-700">
          {activeAxis
            ? `${activeAxis.skillName}: ${activeAxis.studentProficiency}% / ${activeAxis.requiredProficiency}%`
            : 'Top 8 domain skills'}
        </div>
      </div>
    </div>
  );
}

export function ReadinessTrendChart({ reports }: { reports: SavedReportRecord[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const chronological = [...reports].reverse().slice(-10);

  if (chronological.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-slate-500">
        Generate your first skill gap report to track readiness over time.
      </div>
    );
  }

  const width = 560;
  const height = 180;
  const padX = 38;
  const padY = 22;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const points = chronological.map((rep, i) => {
    const x =
      chronological.length === 1
        ? padX + plotW / 2
        : padX + (i / (chronological.length - 1)) * plotW;
    const y = padY + plotH - (Math.max(0, Math.min(100, rep.readinessScore)) / 100) * plotH;
    return { x, y, rep };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : '';

  const active = hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-500">
          {chronological.length} report snapshot{chronological.length === 1 ? '' : 's'}
        </span>
        {active && (
          <span className="font-mono-num text-slate-700">
            {active.rep.domainName}: {active.rep.readinessScore}% readiness ·{' '}
            {new Date(active.rep.createdAt).toLocaleDateString()}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-44 w-full"
        role="img"
        aria-label="Career readiness progression chart"
      >
        <defs>
          <linearGradient id="trendAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padY + plotH - (tick / 100) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={padX - 8}
                y={y}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#trendAreaFill)" />}
        {points.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {points.map((pt, idx) => (
          <g key={pt.rep.id}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={hoveredIdx === idx ? 6 : 4}
              fill={hoveredIdx === idx ? '#6D28D9' : '#2563EB'}
              stroke="#FFFFFF"
              strokeWidth="2"
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
