import { jsPDF } from 'jspdf';
import type { SkillGapReportPayload, StudentProfile } from '../types/careerlens';

function csvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadReportAsCsv(report: SkillGapReportPayload) {
  const headers = [
    'Skill',
    'Category',
    'Status',
    'Your Proficiency (%)',
    'Tier',
    'Required Level (%)',
    'Gap (%)',
    'Priority',
    'Trending',
    'Sources',
    'Recommended Resource',
  ];

  const allSkills = [
    ...report.matchedSkills,
    ...report.needsImprovementSkills,
    ...report.missingSkills,
  ].sort((a, b) => a.priorityOrder - b.priorityOrder);

  const rows = allSkills.map((item) => [
    csvCell(item.skillName),
    csvCell(item.category),
    csvCell(
      item.status === 'matched'
        ? 'Possessed'
        : item.status === 'needs_improvement'
          ? 'Needs Improvement'
          : 'Missing'
    ),
    csvCell(item.studentProficiency),
    csvCell(item.studentTier),
    csvCell(item.requiredProficiency),
    csvCell(item.gap),
    csvCell(item.importanceTier),
    csvCell(item.isTrending ? 'Trending' : 'Standard'),
    csvCell(item.sources.join(' | ') || 'None'),
    csvCell(`${item.resourceTitle} (${item.resourceUrl})`),
  ]);

  const csvContent = [
    `CareerLens Skill Gap Report,${csvCell(report.domainName)},Location,${csvCell(report.location)}`,
    `Readiness Score,${report.readinessScore}% (${report.readinessLabel}),Skill Match,${report.skillMatchPercent}%`,
    '',
    headers.map(csvCell).join(','),
    ...rows.map((r) => r.join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `CareerLens_${report.domainName.replace(/\s+/g, '_')}_Report.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadReportAsPdf(
  report: SkillGapReportPayload,
  student: StudentProfile
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const marginX = 44;
  let y = 50;

  const ensureSpace = (needed: number) => {
    if (y + needed > 780) {
      doc.addPage();
      y = 50;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(37, 99, 235);
  doc.text('CareerLens — Skill Gap & Career Readiness Report', marginX, y);
  y += 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Student: ${student.fullName} (${student.degree}${
      student.university ? `, ${student.university}` : ''
    }) | Generated: ${new Date().toLocaleDateString()}`,
    marginX,
    y
  );
  y += 16;
  doc.text(
    `Target Domain: ${report.domainName} | Location: ${report.location}`,
    marginX,
    y
  );
  y += 24;

  // Summary Box
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(marginX, y, 506, 56, 6, 6, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Career Readiness: ${report.readinessScore}% (${report.readinessLabel})`,
    marginX + 14,
    y + 22
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Skill Match: ${report.skillMatchPercent}%  |  Cosine Similarity: ${report.cosineSimilarityScore}%  |  Possessed: ${report.matchedSkills.length}  |  Improve: ${report.needsImprovementSkills.length}  |  Missing: ${report.missingSkills.length}`,
    marginX + 14,
    y + 42
  );
  y += 78;

  const renderSection = (title: string, lines: string[], color: [number, number, number]) => {
    ensureSpace(40);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(title, marginX, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);

    if (lines.length === 0) {
      doc.text('None in this category.', marginX + 10, y);
      y += 16;
      return;
    }

    for (const line of lines) {
      const wrapped = doc.splitTextToSize(line, 496);
      ensureSpace(wrapped.length * 13 + 6);
      doc.text(wrapped, marginX + 10, y);
      y += wrapped.length * 13 + 4;
    }
    y += 10;
  };

  renderSection(
    `Possessed Skills (${report.matchedSkills.length})`,
    report.matchedSkills.map(
      (s) =>
        `• ${s.skillName}: ${s.studentProficiency}% (${s.studentTier}) vs ${s.requiredProficiency}% required [Sources: ${s.sources.join(', ') || 'Profile'}]`
    ),
    [22, 163, 74]
  );

  renderSection(
    `Skills Needing Improvement (${report.needsImprovementSkills.length})`,
    report.needsImprovementSkills.map(
      (s) =>
        `• ${s.skillName}: ${s.studentProficiency}% vs ${s.requiredProficiency}% required (-${s.gap}% gap, ${s.importanceTier} priority${s.isTrending ? ', Trending' : ''})`
    ),
    [217, 119, 6]
  );

  renderSection(
    `Missing Skills (${report.missingSkills.length})`,
    report.missingSkills.map(
      (s) =>
        `• ${s.skillName}: Required ${s.requiredProficiency}% (${s.importanceTier} priority${s.isTrending ? ', Trending' : ''})`
    ),
    [220, 38, 38]
  );

  renderSection(
    `Prioritized "Learn Next" Roadmap (~${report.totalEstimatedHours}h est.)`,
    report.recommendations.map(
      (r) =>
        `${r.rank}. [${r.weekLabel}] ${r.skillName} (${r.priorityBadge}${r.isTrending ? ' · Trending' : ''}, ~${r.estimatedHours}h) — ${r.resourceTitle} | Project: ${r.projectIdea}`
    ),
    [109, 40, 217]
  );

  doc.save(`CareerLens_${report.domainName.replace(/\s+/g, '_')}_Report.pdf`);
}
