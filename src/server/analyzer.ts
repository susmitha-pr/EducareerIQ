import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import type {
  ExtractedSkillEntry,
  GapSkillItem,
  ImportanceTier,
  LearningRecommendationItem,
  ProficiencyTier,
  ReadinessLabel,
  SkillGapReportPayload,
  SkillSource,
} from '../db/schema.ts';

export interface CatalogSkill {
  id: number;
  slug: string;
  name: string;
  category: string;
  aliases: string[];
}

export interface DomainRequirementRow {
  skillId: number;
  skillSlug: string;
  skillName: string;
  category: string;
  requiredProficiency: number;
  importanceWeight: number;
  importanceTier: ImportanceTier;
  priorityOrder: number;
  learningHours: number;
  resourceTitle: string;
  resourceUrl: string;
  resourceProvider: string;
  projectIdea: string;
  prerequisiteSkillSlug: string | null;
}

export interface ParsedResumeOutput {
  rawText: string;
  education: string[];
  projects: string[];
  certifications: string[];
  internships: string[];
  extractedSkills: ExtractedSkillEntry[];
}

export function proficiencyToTier(score: number): ProficiencyTier {
  if (score >= 75) return 'Advanced';
  if (score >= 45) return 'Intermediate';
  return 'Beginner';
}

export function readinessToLabel(score: number): ReadinessLabel {
  if (score >= 80) return 'Job Ready';
  if (score >= 60) return 'Almost Ready';
  if (score >= 40) return 'Developing';
  return 'Beginner';
}

export async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  if (buffer.length < 5 || buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('Invalid PDF file header. Please upload a valid PDF document.');
  }

  const uint8 = new Uint8Array(buffer);
  const result = await extractText(uint8, { mergePages: true });
  const text = (result.text ?? '').replace(/\r\n/g, '\n').trim();

  if (!text || text.length < 20) {
    throw new Error(
      'No readable text could be extracted from this PDF. Scanned image-only PDFs are not supported.'
    );
  }
  return text;
}

export async function extractTextFromDocxBuffer(buffer: Buffer): Promise<string> {
  // DOCX files are ZIP archives starting with PK
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new Error('Invalid DOCX file. Please upload a standard Word (.docx) file.');
  }
  const result = await mammoth.extractRawText({ buffer });
  const text = (result.value ?? '').replace(/\r\n/g, '\n').trim();
  if (!text || text.length < 20) {
    throw new Error('No readable text could be extracted from this DOCX file.');
  }
  return text;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function countAliasOccurrences(textLower: string, alias: string): number {
  const normalized = alias.trim().toLowerCase();
  if (!normalized) return 0;
  const escaped = escapeRegExp(normalized);
  const pattern = new RegExp(`(^|[^a-z0-9_])${escaped}(?=$|[^a-z0-9_])`, 'g');
  const matches = textLower.match(pattern);
  return matches ? matches.length : 0;
}

function splitDocumentSections(rawText: string): Record<string, string[]> {
  const lines = rawText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const sections: Record<string, string[]> = {
    general: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    internships: [],
  };

  let current: keyof typeof sections = 'general';

  for (const line of lines) {
    const cleanHeader = line.replace(/[:\-–—]/g, '').trim().toLowerCase();
    if (cleanHeader.length <= 48) {
      if (
        /^(education|academic background|academics|qualifications)$/.test(cleanHeader)
      ) {
        current = 'education';
        continue;
      }
      if (
        /^(skills|technical skills|core competencies|skills & tools|technologies|top skills)$/.test(
          cleanHeader
        )
      ) {
        current = 'skills';
        continue;
      }
      if (
        /^(projects|academic projects|key projects|personal projects)$/.test(
          cleanHeader
        )
      ) {
        current = 'projects';
        continue;
      }
      if (
        /^(certifications|certificates|licenses|licenses & certifications|achievements|courses)$/.test(
          cleanHeader
        )
      ) {
        current = 'certifications';
        continue;
      }
      if (
        /^(experience|work experience|internships|internship|industrial training)$/.test(
          cleanHeader
        )
      ) {
        current = 'internships';
        continue;
      }
    }
    sections[current].push(line);
  }

  return sections;
}

export function extractSkillsFromText(
  rawText: string,
  catalogSkills: CatalogSkill[],
  contextBoosts?: { hasProjects?: boolean; hasInternships?: boolean; hasCerts?: boolean }
): ExtractedSkillEntry[] {
  const sections = splitDocumentSections(rawText);
  const fullLower = rawText.toLowerCase();
  const projectsLower = sections.projects.join('\n').toLowerCase();
  const certsLower = sections.certifications.join('\n').toLowerCase();
  const skillsLower = sections.skills.join('\n').toLowerCase();
  const internLower = sections.internships.join('\n').toLowerCase();

  const extracted: ExtractedSkillEntry[] = [];

  for (const skill of catalogSkills) {
    let totalMentions = 0;
    let inProjects = false;
    let inCerts = false;
    let inSkillsSection = false;
    let inInternships = false;

    for (const alias of skill.aliases) {
      const hits = countAliasOccurrences(fullLower, alias);
      if (hits > 0) {
        totalMentions += hits;
        if (countAliasOccurrences(projectsLower, alias) > 0) inProjects = true;
        if (countAliasOccurrences(certsLower, alias) > 0) inCerts = true;
        if (countAliasOccurrences(skillsLower, alias) > 0) inSkillsSection = true;
        if (countAliasOccurrences(internLower, alias) > 0) inInternships = true;
      }
    }

    if (totalMentions > 0) {
      let inferred = 48;
      if (inSkillsSection) inferred += 10;
      if (inProjects || contextBoosts?.hasProjects) inferred += 12;
      if (inInternships || contextBoosts?.hasInternships) inferred += 12;
      if (inCerts || contextBoosts?.hasCerts) inferred += 8;
      inferred += Math.min(totalMentions - 1, 4) * 3;
      inferred = Math.max(40, Math.min(92, inferred));

      extracted.push({
        skillId: skill.id,
        name: skill.name,
        category: skill.category,
        inferredProficiency: inferred,
        tier: proficiencyToTier(inferred),
      });
    }
  }

  extracted.sort((a, b) => b.inferredProficiency - a.inferredProficiency);
  return extracted;
}

export function parseResumeText(
  rawText: string,
  catalogSkills: CatalogSkill[]
): ParsedResumeOutput {
  const sections = splitDocumentSections(rawText);

  let education = sections.education.filter((line) => line.length > 6).slice(0, 6);
  if (education.length === 0) {
    education = rawText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) =>
        /(bca|mca|b\.?tech|b\.?sc|m\.?sc|bachelor|master|university|college|cgpa|gpa|diploma)/i.test(
          l
        )
      )
      .slice(0, 5);
  }

  let projects = sections.projects.filter((line) => line.length > 8).slice(0, 12);
  if (projects.length === 0) {
    projects = rawText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => /(project|built|developed|designed|portal|dashboard|system)/i.test(l))
      .slice(0, 6);
  }

  let certifications = sections.certifications
    .filter((line) => line.length > 5)
    .map((l) => l.replace(/^[-•*]\s*/, ''))
    .slice(0, 8);
  if (certifications.length === 0) {
    certifications = rawText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) =>
        /(certified|certification|certificate|coursera|udemy|hackerrank|ibm|google|aws|nptel)/i.test(
          l
        )
      )
      .slice(0, 6);
  }

  let internships = sections.internships
    .filter((line) => line.length > 6)
    .map((l) => l.replace(/^[-•*]\s*/, ''))
    .slice(0, 8);
  if (internships.length === 0) {
    internships = rawText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => /(intern|internship|trainee|apprentice)/i.test(l))
      .slice(0, 5);
  }

  const extractedSkills = extractSkillsFromText(rawText, catalogSkills);

  return {
    rawText,
    education,
    projects,
    certifications,
    internships,
    extractedSkills,
  };
}

export function computeTfIdfCosineSimilarity(
  studentSkillTokens: string[],
  targetText: string
): number {
  const cleanTarget = targetText
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);

  if (studentSkillTokens.length === 0 || cleanTarget.length === 0) return 0;

  const targetSet = new Set(cleanTarget);
  let matched = 0;
  for (const token of studentSkillTokens) {
    const parts = token.toLowerCase().split(/\s+/);
    if (parts.some((p) => targetSet.has(p)) || targetText.toLowerCase().includes(token.toLowerCase())) {
      matched += 1;
    }
  }

  const denominator = Math.sqrt(studentSkillTokens.length) * Math.sqrt(Math.min(cleanTarget.length, 24));
  if (denominator === 0) return 0;
  const raw = (matched / denominator) * 1.65;
  return Math.round(Math.min(0.98, Math.max(0.08, raw)) * 100);
}

export interface StudentSkillState {
  proficiency: number;
  sources: SkillSource[];
  confidence: number;
}

export function computeSkillGapReport(params: {
  domainId: number;
  domainName: string;
  location: string;
  requirements: DomainRequirementRow[];
  studentSkillMap: Map<number, StudentSkillState>;
  marketDemandBySlug?: Map<string, { demandPercent: number; isTrending: boolean }>;
  completedSkillIds?: Set<number>;
}): SkillGapReportPayload {
  const {
    domainId,
    domainName,
    location,
    requirements,
    studentSkillMap,
    marketDemandBySlug,
    completedSkillIds,
  } = params;

  const matchedSkills: GapSkillItem[] = [];
  const needsImprovementSkills: GapSkillItem[] = [];
  const missingSkills: GapSkillItem[] = [];

  const skillNameBySlug = new Map(requirements.map((r) => [r.skillSlug, r.skillName]));

  let weightedReadinessNumerator = 0;
  let weightedReadinessDenominator = 0;
  let dotProduct = 0;
  let studentMagnitudeSq = 0;
  let domainMagnitudeSq = 0;

  for (const req of requirements) {
    const state = studentSkillMap.get(req.skillId);
    const studentProf = state?.proficiency ?? 0;
    const sources: SkillSource[] = state?.sources ?? [];
    const confidence = state?.confidence ?? 0;
    const gap = Math.max(0, req.requiredProficiency - studentProf);

    const marketInfo = marketDemandBySlug?.get(req.skillSlug);
    const isTrending = marketInfo?.isTrending ?? false;
    const marketFrequency = marketInfo?.demandPercent ?? 0;

    // Dynamically adjust effective weight if trending in live job market
    const effectiveWeight = req.importanceWeight + (isTrending ? 2 : 0);

    let status: GapSkillItem['status'];
    let statusMultiplier = 0;
    if (studentProf === 0) {
      status = 'missing';
      statusMultiplier = 0;
    } else if (studentProf >= req.requiredProficiency) {
      status = 'matched';
      statusMultiplier = 1;
    } else {
      status = 'needs_improvement';
      statusMultiplier = 0.5;
    }

    const item: GapSkillItem = {
      skillId: req.skillId,
      skillName: req.skillName,
      category: req.category,
      studentProficiency: studentProf,
      studentTier: proficiencyToTier(studentProf),
      requiredProficiency: req.requiredProficiency,
      gap,
      importanceWeight: req.importanceWeight,
      importanceTier: req.importanceTier,
      priorityOrder: req.priorityOrder,
      learningHours: req.learningHours,
      sources,
      confidence,
      isTrending,
      marketFrequency,
      status,
      resourceTitle: req.resourceTitle,
      resourceUrl: req.resourceUrl,
      resourceProvider: req.resourceProvider,
      projectIdea: req.projectIdea,
      prerequisiteSkillName: req.prerequisiteSkillSlug
        ? (skillNameBySlug.get(req.prerequisiteSkillSlug) ?? req.prerequisiteSkillSlug)
        : null,
    };

    if (status === 'matched') matchedSkills.push(item);
    else if (status === 'needs_improvement') needsImprovementSkills.push(item);
    else missingSkills.push(item);

    weightedReadinessNumerator += statusMultiplier * effectiveWeight;
    weightedReadinessDenominator += effectiveWeight;

    const sVec = (studentProf / 100) * effectiveWeight;
    const dVec = (req.requiredProficiency / 100) * effectiveWeight;
    dotProduct += sVec * dVec;
    studentMagnitudeSq += sVec * sVec;
    domainMagnitudeSq += dVec * dVec;
  }

  const skillMatchPercent =
    requirements.length > 0
      ? Math.round((matchedSkills.length / requirements.length) * 100)
      : 0;

  const readinessScore =
    weightedReadinessDenominator > 0
      ? Math.round((weightedReadinessNumerator / weightedReadinessDenominator) * 100)
      : 0;

  const cosineRaw =
    studentMagnitudeSq > 0 && domainMagnitudeSq > 0
      ? dotProduct / (Math.sqrt(studentMagnitudeSq) * Math.sqrt(domainMagnitudeSq))
      : 0;
  const cosineSimilarityScore = Math.round(Math.min(1, Math.max(0, cosineRaw)) * 100);

  // Build prioritized learning sequence: prerequisites & importance weight -> market demand -> gap size
  const gapCandidates = [...missingSkills, ...needsImprovementSkills].sort((a, b) => {
    const aHasMissingPrereq =
      a.prerequisiteSkillName &&
      missingSkills.some((m) => m.skillName === a.prerequisiteSkillName);
    const bHasMissingPrereq =
      b.prerequisiteSkillName &&
      missingSkills.some((m) => m.skillName === b.prerequisiteSkillName);

    if (aHasMissingPrereq !== bHasMissingPrereq) {
      return aHasMissingPrereq ? 1 : -1;
    }

    const scoreA =
      a.importanceWeight * 25 +
      (a.isTrending ? 40 : 0) +
      a.marketFrequency * 0.4 +
      a.gap * 0.8;
    const scoreB =
      b.importanceWeight * 25 +
      (b.isTrending ? 40 : 0) +
      b.marketFrequency * 0.4 +
      b.gap * 0.8;

    if (Math.abs(scoreB - scoreA) > 0.5) return scoreB - scoreA;
    return a.priorityOrder - b.priorityOrder;
  });

  let cumulativeWeeks = 1;
  const recommendations: LearningRecommendationItem[] = gapCandidates.map((item, idx) => {
    const gapFraction = item.requiredProficiency > 0 ? item.gap / item.requiredProficiency : 1;
    const estimatedHours = Math.max(3, Math.round(item.learningHours * gapFraction));
    const weekSpan = Math.max(1, Math.ceil(estimatedHours / 12));
    const startWeek = cumulativeWeeks;
    const endWeek = startWeek + weekSpan - 1;
    cumulativeWeeks = endWeek + 1;

    const weekLabel =
      startWeek === endWeek ? `Week ${startWeek}` : `Weeks ${startWeek}–${endWeek}`;

    const priorityScore = Math.round(
      item.importanceWeight * 6 +
        (item.isTrending ? 18 : 0) +
        (item.gap / 100) * 20
    );

    let phase: LearningRecommendationItem['phase'] = 'Phase 2: Applied Tools & Frameworks';
    if (item.importanceTier === 'High' || item.priorityOrder <= 3) {
      phase = 'Phase 1: Core Foundations';
    } else if (item.category === 'soft' || item.importanceTier === 'Low') {
      phase = 'Phase 3: Domain Mastery';
    }

    const trendingNote = item.isTrending
      ? ` Trending in ${location} job listings (${item.marketFrequency}% demand).`
      : '';
    const prereqNote = item.prerequisiteSkillName
      ? ` Recommended after ${item.prerequisiteSkillName}.`
      : '';

    const reason =
      item.status === 'missing'
        ? `${item.importanceTier}-priority missing skill for ${domainName}.${trendingNote}${prereqNote}`
        : `Currently ${item.studentProficiency}% (${item.studentTier}) vs ${item.requiredProficiency}% benchmark.${trendingNote}`;

    return {
      rank: idx + 1,
      weekLabel,
      phase,
      skillId: item.skillId,
      skillName: item.skillName,
      category: item.category,
      priorityBadge: item.importanceTier,
      isTrending: item.isTrending,
      currentProficiency: item.studentProficiency,
      targetProficiency: item.requiredProficiency,
      gap: item.gap,
      priorityScore,
      estimatedHours,
      reason,
      resourceTitle: item.resourceTitle,
      resourceUrl: item.resourceUrl,
      resourceProvider: item.resourceProvider,
      projectIdea: item.projectIdea,
      prerequisiteSkillName: item.prerequisiteSkillName,
      completed: completedSkillIds?.has(item.skillId) ?? false,
    };
  });

  const totalEstimatedHours = recommendations
    .filter((r) => !r.completed)
    .reduce((sum, rec) => sum + rec.estimatedHours, 0);

  const sourceBreakdown: Record<SkillSource, number> = {
    resume: 0,
    github: 0,
    linkedin: 0,
    manual: 0,
  };
  for (const state of studentSkillMap.values()) {
    for (const src of state.sources) {
      if (src in sourceBreakdown) {
        sourceBreakdown[src] += 1;
      }
    }
  }

  return {
    domainId,
    domainName,
    location,
    readinessScore: Math.max(0, Math.min(100, readinessScore)),
    readinessLabel: readinessToLabel(readinessScore),
    skillMatchPercent: Math.max(0, Math.min(100, skillMatchPercent)),
    cosineSimilarityScore: Math.max(0, Math.min(100, cosineSimilarityScore)),
    totalRequiredSkills: requirements.length,
    matchedSkills,
    needsImprovementSkills,
    missingSkills,
    recommendations,
    totalEstimatedHours,
    sourceBreakdown,
  };
}
