import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  completedLearningItems,
  domainRequiredSkills,
  jobDomains,
  progressRecords,
  resumeAnalyses,
  skillGapReports,
  skills,
  studentSkills,
  students,
  type ImportanceTier,
  type SkillSource,
} from './schema.ts';
import { ensureCatalogSeeded, getDefaultDomainId } from './seed.ts';
import {
  computeSkillGapReport,
  proficiencyToTier,
  type CatalogSkill,
  type DomainRequirementRow,
  type ParsedResumeOutput,
  type StudentSkillState,
} from '../server/analyzer.ts';
import { fetchAndAnalyzeGitHubProfile } from '../server/githubService.ts';
import { getJobMarketInsights } from '../server/jobMarketService.ts';

export async function getOrCreateStudent(params: {
  uid: string;
  email: string;
  fullName?: string;
}) {
  try {
    await ensureCatalogSeeded();
    const defaultDomainId = await getDefaultDomainId();
    const displayName =
      params.fullName?.trim() ||
      params.email.split('@')[0]?.replace(/[._-]/g, ' ') ||
      'Student';

    const existing = await db
      .select()
      .from(students)
      .where(eq(students.uid, params.uid))
      .limit(1);

    if (existing[0]) {
      if (existing[0].email !== params.email) {
        const updated = await db
          .update(students)
          .set({ email: params.email, updatedAt: new Date() })
          .where(eq(students.id, existing[0].id))
          .returning();
        return updated[0];
      }
      return existing[0];
    }

    const inserted = await db
      .insert(students)
      .values({
        uid: params.uid,
        email: params.email,
        fullName: displayName,
        targetDomainId: defaultDomainId,
        degree: 'BCA',
        department: 'Computer Applications',
        location: 'India',
        graduationYear: 2026,
      })
      .onConflictDoUpdate({
        target: students.uid,
        set: { email: params.email, updatedAt: new Date() },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database query failed in getOrCreateStudent:', error);
    throw new Error('Failed to load or initialize student profile.', { cause: error });
  }
}

export async function updateStudentProfile(
  studentId: number,
  data: {
    fullName: string;
    university: string;
    department: string;
    degree: string;
    graduationYear: number;
    targetDomainId: number | null;
    location: string;
    bio: string;
  }
) {
  try {
    const updated = await db
      .update(students)
      .set({
        fullName: data.fullName,
        university: data.university,
        department: data.department,
        degree: data.degree,
        graduationYear: data.graduationYear,
        targetDomainId: data.targetDomainId,
        location: data.location,
        bio: data.bio,
        updatedAt: new Date(),
      })
      .where(eq(students.id, studentId))
      .returning();
    return updated[0];
  } catch (error) {
    console.error('Database query failed in updateStudentProfile:', error);
    throw new Error('Failed to update student profile.', { cause: error });
  }
}

export async function getAllDomainsWithRequirements() {
  try {
    await ensureCatalogSeeded();
    const domains = await db.select().from(jobDomains).orderBy(jobDomains.id);
    const reqRows = await db
      .select({
        domainId: domainRequiredSkills.domainId,
        skillId: domainRequiredSkills.skillId,
        skillSlug: skills.slug,
        skillName: skills.name,
        category: skills.category,
        requiredProficiency: domainRequiredSkills.requiredProficiency,
        importanceWeight: domainRequiredSkills.importanceWeight,
        importanceTier: domainRequiredSkills.importanceTier,
        priorityOrder: domainRequiredSkills.priorityOrder,
        learningHours: domainRequiredSkills.learningHours,
        resourceTitle: domainRequiredSkills.resourceTitle,
        resourceUrl: domainRequiredSkills.resourceUrl,
        resourceProvider: domainRequiredSkills.resourceProvider,
        projectIdea: domainRequiredSkills.projectIdea,
        prerequisiteSkillSlug: domainRequiredSkills.prerequisiteSkillSlug,
      })
      .from(domainRequiredSkills)
      .innerJoin(skills, eq(domainRequiredSkills.skillId, skills.id))
      .orderBy(domainRequiredSkills.priorityOrder);

    const byDomain = new Map<number, DomainRequirementRow[]>();
    for (const row of reqRows) {
      const list = byDomain.get(row.domainId) ?? [];
      list.push({
        skillId: row.skillId,
        skillSlug: row.skillSlug,
        skillName: row.skillName,
        category: row.category,
        requiredProficiency: row.requiredProficiency,
        importanceWeight: row.importanceWeight,
        importanceTier: (row.importanceTier as ImportanceTier) || 'High',
        priorityOrder: row.priorityOrder,
        learningHours: row.learningHours,
        resourceTitle: row.resourceTitle,
        resourceUrl: row.resourceUrl,
        resourceProvider: row.resourceProvider,
        projectIdea: row.projectIdea ?? '',
        prerequisiteSkillSlug: row.prerequisiteSkillSlug ?? null,
      });
      byDomain.set(row.domainId, list);
    }

    return domains.map((d) => ({
      ...d,
      requirements: byDomain.get(d.id) ?? [],
    }));
  } catch (error) {
    console.error('Database query failed in getAllDomainsWithRequirements:', error);
    throw new Error('Failed to load job domain catalog.', { cause: error });
  }
}

export async function getCatalogSkills(): Promise<CatalogSkill[]> {
  try {
    await ensureCatalogSeeded();
    const rows = await db.select().from(skills).orderBy(skills.name);
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      category: r.category,
      aliases: r.aliases,
    }));
  } catch (error) {
    console.error('Database query failed in getCatalogSkills:', error);
    throw new Error('Failed to load skills catalog.', { cause: error });
  }
}

export async function createCustomSkillIfNeeded(params: {
  name: string;
  category: 'technical' | 'soft' | 'tool' | 'database' | 'framework';
}) {
  try {
    await ensureCatalogSeeded();
    const cleanName = params.name.trim().slice(0, 80);
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    if (!slug) {
      throw new Error('Invalid custom skill name.');
    }

    const existing = await db
      .select()
      .from(skills)
      .where(eq(skills.slug, slug))
      .limit(1);

    if (existing[0]) {
      return existing[0];
    }

    const inserted = await db
      .insert(skills)
      .values({
        slug,
        name: cleanName,
        category: params.category,
        aliases: [cleanName.toLowerCase()],
        description: `Student-added custom ${params.category} skill.`,
      })
      .onConflictDoUpdate({
        target: skills.slug,
        set: { name: cleanName },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database query failed in createCustomSkillIfNeeded:', error);
    throw new Error('Failed to save custom skill.', { cause: error });
  }
}

export async function getStudentSkillsList(studentId: number) {
  try {
    return await db
      .select({
        id: studentSkills.id,
        skillId: studentSkills.skillId,
        skillName: skills.name,
        slug: skills.slug,
        category: skills.category,
        proficiency: studentSkills.proficiency,
        proficiencyTier: studentSkills.proficiencyTier,
        source: studentSkills.source,
        sourcesJson: studentSkills.sourcesJson,
        confidence: studentSkills.confidence,
        updatedAt: studentSkills.updatedAt,
      })
      .from(studentSkills)
      .innerJoin(skills, eq(studentSkills.skillId, skills.id))
      .where(eq(studentSkills.studentId, studentId))
      .orderBy(desc(studentSkills.proficiency));
  } catch (error) {
    console.error('Database query failed in getStudentSkillsList:', error);
    throw new Error('Failed to load student skills.', { cause: error });
  }
}

function computeMultiSourceConfidence(sources: SkillSource[]): number {
  const uniqueCount = new Set(sources).size;
  return Math.min(98, 55 + uniqueCount * 14);
}

export async function upsertStudentSkill(params: {
  studentId: number;
  skillId: number;
  proficiency: number;
  source: SkillSource;
  notes?: string;
  preserveHigherProficiency?: boolean;
}) {
  try {
    const clamped = Math.max(0, Math.min(100, Math.round(params.proficiency)));
    const existing = await db
      .select()
      .from(studentSkills)
      .where(
        and(
          eq(studentSkills.studentId, params.studentId),
          eq(studentSkills.skillId, params.skillId)
        )
      )
      .limit(1);

    const prev = existing[0];
    const prevProf = prev?.proficiency ?? null;
    const prevSources: SkillSource[] = prev?.sourcesJson ?? [];
    const mergedSources = Array.from(new Set([...prevSources, params.source])) as SkillSource[];
    const finalProf =
      params.preserveHigherProficiency && prevProf !== null
        ? Math.max(prevProf, clamped)
        : clamped;

    // Slight proficiency boost when confirmed across 2+ independent sources
    const multiSourceProf =
      prev && !prevSources.includes(params.source) && params.preserveHigherProficiency
        ? Math.min(95, finalProf + 4)
        : finalProf;

    const confidence = computeMultiSourceConfidence(mergedSources);
    const tier = proficiencyToTier(multiSourceProf);

    const saved = await db
      .insert(studentSkills)
      .values({
        studentId: params.studentId,
        skillId: params.skillId,
        proficiency: multiSourceProf,
        proficiencyTier: tier,
        source: params.source,
        sourcesJson: mergedSources,
        confidence,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [studentSkills.studentId, studentSkills.skillId],
        set: {
          proficiency: multiSourceProf,
          proficiencyTier: tier,
          source: params.source,
          sourcesJson: mergedSources,
          confidence,
          updatedAt: new Date(),
        },
      })
      .returning();

    if (!params.preserveHigherProficiency) {
      await db.insert(progressRecords).values({
        studentId: params.studentId,
        skillId: params.skillId,
        actionType: prevProf === null ? 'skill_added' : 'skill_updated',
        previousProficiency: prevProf,
        newProficiency: multiSourceProf,
        notes:
          params.notes ??
          (prevProf === null
            ? `Added skill at ${multiSourceProf}% (${tier})`
            : `Updated proficiency from ${prevProf}% to ${multiSourceProf}% (${tier})`),
      });
    }

    return saved[0];
  } catch (error) {
    console.error('Database query failed in upsertStudentSkill:', error);
    throw new Error('Failed to save skill proficiency.', { cause: error });
  }
}

export async function deleteStudentSkill(studentId: number, skillId: number) {
  try {
    await db
      .delete(studentSkills)
      .where(
        and(
          eq(studentSkills.studentId, studentId),
          eq(studentSkills.skillId, skillId)
        )
      );
  } catch (error) {
    console.error('Database query failed in deleteStudentSkill:', error);
    throw new Error('Failed to remove skill.', { cause: error });
  }
}

export async function saveResumeAnalysisAndMergeSkills(params: {
  studentId: number;
  sourceType: 'resume' | 'linkedin';
  fileName: string;
  fileSizeBytes: number;
  parsed: ParsedResumeOutput;
  verifiedByUser?: boolean;
  discardRawText?: boolean;
}) {
  try {
    const storedRawText = params.discardRawText
      ? '[Privacy preference: raw LinkedIn text discarded after skill extraction]'
      : params.parsed.rawText;

    const inserted = await db
      .insert(resumeAnalyses)
      .values({
        studentId: params.studentId,
        sourceType: params.sourceType,
        fileName: params.fileName,
        fileSizeBytes: params.fileSizeBytes,
        rawText: storedRawText,
        educationJson: params.parsed.education,
        extractedSkillsJson: params.parsed.extractedSkills,
        projectsJson: params.parsed.projects,
        certificationsJson: params.parsed.certifications,
        internshipsJson: params.parsed.internships,
        verifiedByUser: params.verifiedByUser ?? false,
      })
      .returning();

    for (const sk of params.parsed.extractedSkills) {
      await upsertStudentSkill({
        studentId: params.studentId,
        skillId: sk.skillId,
        proficiency: sk.inferredProficiency,
        source: params.sourceType,
        preserveHigherProficiency: true,
      });
    }

    await db.insert(progressRecords).values({
      studentId: params.studentId,
      actionType:
        params.sourceType === 'linkedin' ? 'linkedin_imported' : 'resume_uploaded',
      notes: `Analyzed ${
        params.sourceType === 'linkedin' ? 'LinkedIn profile' : 'resume'
      } "${params.fileName}" and extracted ${params.parsed.extractedSkills.length} skills.`,
    });

    return inserted[0];
  } catch (error) {
    console.error('Database query failed in saveResumeAnalysisAndMergeSkills:', error);
    throw new Error('Failed to save extracted profile analysis.', { cause: error });
  }
}

export async function importGitHubIntoStudentSkills(params: {
  studentId: number;
  usernameOrUrl: string;
}) {
  const catalogSkills = await getCatalogSkills();
  const profile = await fetchAndAnalyzeGitHubProfile(
    params.usernameOrUrl,
    catalogSkills
  );

  const skillBySlug = new Map(catalogSkills.map((s) => [s.slug, s]));
  let mergedCount = 0;

  for (const detected of profile.detectedSkillSlugs) {
    const skill = skillBySlug.get(detected.slug);
    if (!skill) continue;
    await upsertStudentSkill({
      studentId: params.studentId,
      skillId: skill.id,
      proficiency: detected.estimatedProficiency,
      source: 'github',
      preserveHigherProficiency: true,
    });
    mergedCount += 1;
  }

  await db.insert(progressRecords).values({
    studentId: params.studentId,
    actionType: 'github_imported',
    notes: `Imported GitHub profile @${profile.username} (${profile.publicRepos} repos, ${profile.totalStars} stars) and merged ${mergedCount} skills.`,
  });

  return { profile, mergedCount };
}

export async function verifyResumeAnalysis(
  studentId: number,
  resumeId: number,
  data: {
    education: string[];
    projects: string[];
    certifications: string[];
    internships: string[];
  }
) {
  try {
    const updated = await db
      .update(resumeAnalyses)
      .set({
        educationJson: data.education,
        projectsJson: data.projects,
        certificationsJson: data.certifications,
        internshipsJson: data.internships,
        verifiedByUser: true,
      })
      .where(
        and(
          eq(resumeAnalyses.id, resumeId),
          eq(resumeAnalyses.studentId, studentId)
        )
      )
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database query failed in verifyResumeAnalysis:', error);
    throw new Error('Failed to verify extracted resume details.', { cause: error });
  }
}

export async function toggleLearningItemCompletion(params: {
  studentId: number;
  domainId: number;
  skillId: number;
  completed: boolean;
}) {
  try {
    if (params.completed) {
      await db
        .insert(completedLearningItems)
        .values({
          studentId: params.studentId,
          domainId: params.domainId,
          skillId: params.skillId,
        })
        .onConflictDoNothing();

      await db.insert(progressRecords).values({
        studentId: params.studentId,
        skillId: params.skillId,
        actionType: 'learning_completed',
        notes: 'Marked roadmap recommendation item complete.',
      });
    } else {
      await db
        .delete(completedLearningItems)
        .where(
          and(
            eq(completedLearningItems.studentId, params.studentId),
            eq(completedLearningItems.domainId, params.domainId),
            eq(completedLearningItems.skillId, params.skillId)
          )
        );
    }
  } catch (error) {
    console.error('Database query failed in toggleLearningItemCompletion:', error);
    throw new Error('Failed to update learning milestone.', { cause: error });
  }
}

export async function generateAndPersistSkillGapReport(params: {
  studentId: number;
  domainId: number;
  location?: string;
  resumeAnalysisId?: number | null;
}) {
  try {
    const [studentRows, domainsWithReqs, mySkills, completedRows, catalogSkills] =
      await Promise.all([
        db.select().from(students).where(eq(students.id, params.studentId)).limit(1),
        getAllDomainsWithRequirements(),
        getStudentSkillsList(params.studentId),
        db
          .select()
          .from(completedLearningItems)
          .where(
            and(
              eq(completedLearningItems.studentId, params.studentId),
              eq(completedLearningItems.domainId, params.domainId)
            )
          ),
        getCatalogSkills(),
      ]);

    const domain = domainsWithReqs.find((d) => d.id === params.domainId);
    if (!domain) {
      throw new Error('Selected job domain not found.');
    }

    const location = params.location || studentRows[0]?.location || 'India';
    const market = await getJobMarketInsights({
      domainId: domain.id,
      domainSlug: domain.slug,
      domainName: domain.name,
      location,
      requirements: domain.requirements,
      catalogSkills,
      studentSkillNames: mySkills.map((s) => s.skillName),
    });

    const marketDemandMap = new Map(
      market.topInDemandSkills.map((s) => [
        s.skillSlug,
        { demandPercent: s.demandPercent, isTrending: s.isTrending },
      ])
    );

    const studentSkillMap = new Map<number, StudentSkillState>(
      mySkills.map((s) => [
        s.skillId,
        {
          proficiency: s.proficiency,
          sources: s.sourcesJson ?? [s.source as SkillSource],
          confidence: s.confidence ?? 70,
        },
      ])
    );

    const completedSet = new Set(completedRows.map((c) => c.skillId));

    const payload = computeSkillGapReport({
      domainId: domain.id,
      domainName: domain.name,
      location: market.location,
      requirements: domain.requirements,
      studentSkillMap,
      marketDemandBySlug: marketDemandMap,
      completedSkillIds: completedSet,
    });

    const saved = await db
      .insert(skillGapReports)
      .values({
        studentId: params.studentId,
        domainId: domain.id,
        resumeAnalysisId: params.resumeAnalysisId ?? null,
        readinessScore: payload.readinessScore,
        skillMatchPercent: payload.skillMatchPercent,
        cosineSimilarityScore: payload.cosineSimilarityScore,
        matchedCount: payload.matchedSkills.length,
        improvementCount: payload.needsImprovementSkills.length,
        missingCount: payload.missingSkills.length,
        reportJson: payload,
      })
      .returning();

    await db.insert(progressRecords).values({
      studentId: params.studentId,
      reportId: saved[0].id,
      actionType: 'report_generated',
      readinessSnapshot: payload.readinessScore,
      notes: `Generated ${domain.name} (${market.location}) report: ${payload.readinessScore}% readiness (${payload.readinessLabel}).`,
    });

    return saved[0];
  } catch (error) {
    console.error('Database query failed in generateAndPersistSkillGapReport:', error);
    throw new Error('Failed to generate skill gap report.', { cause: error });
  }
}

export async function getStudentDashboardData(studentId: number) {
  try {
    const [
      studentRows,
      mySkills,
      resumes,
      reports,
      history,
      domainsWithReqs,
      completedRows,
      catalogSkills,
    ] = await Promise.all([
      db.select().from(students).where(eq(students.id, studentId)).limit(1),
      getStudentSkillsList(studentId),
      db
        .select()
        .from(resumeAnalyses)
        .where(eq(resumeAnalyses.studentId, studentId))
        .orderBy(desc(resumeAnalyses.createdAt))
        .limit(12),
      db
        .select({
          id: skillGapReports.id,
          domainId: skillGapReports.domainId,
          domainName: jobDomains.name,
          readinessScore: skillGapReports.readinessScore,
          skillMatchPercent: skillGapReports.skillMatchPercent,
          cosineSimilarityScore: skillGapReports.cosineSimilarityScore,
          matchedCount: skillGapReports.matchedCount,
          improvementCount: skillGapReports.improvementCount,
          missingCount: skillGapReports.missingCount,
          reportJson: skillGapReports.reportJson,
          createdAt: skillGapReports.createdAt,
        })
        .from(skillGapReports)
        .innerJoin(jobDomains, eq(skillGapReports.domainId, jobDomains.id))
        .where(eq(skillGapReports.studentId, studentId))
        .orderBy(desc(skillGapReports.createdAt))
        .limit(25),
      db
        .select({
          id: progressRecords.id,
          actionType: progressRecords.actionType,
          skillId: progressRecords.skillId,
          skillName: skills.name,
          reportId: progressRecords.reportId,
          previousProficiency: progressRecords.previousProficiency,
          newProficiency: progressRecords.newProficiency,
          readinessSnapshot: progressRecords.readinessSnapshot,
          notes: progressRecords.notes,
          createdAt: progressRecords.createdAt,
        })
        .from(progressRecords)
        .leftJoin(skills, eq(progressRecords.skillId, skills.id))
        .where(eq(progressRecords.studentId, studentId))
        .orderBy(desc(progressRecords.createdAt))
        .limit(35),
      getAllDomainsWithRequirements(),
      db
        .select()
        .from(completedLearningItems)
        .where(eq(completedLearningItems.studentId, studentId)),
      getCatalogSkills(),
    ]);

    const student = studentRows[0];
    const studentLocation = student?.location || 'India';
    const studentSkillMap = new Map<number, StudentSkillState>(
      mySkills.map((s) => [
        s.skillId,
        {
          proficiency: s.proficiency,
          sources: s.sourcesJson ?? [s.source as SkillSource],
          confidence: s.confidence ?? 70,
        },
      ])
    );

    const completedByDomain = new Map<number, Set<number>>();
    for (const c of completedRows) {
      const set = completedByDomain.get(c.domainId) ?? new Set<number>();
      set.add(c.skillId);
      completedByDomain.set(c.domainId, set);
    }

    // Fetch market insights for target domain & cached insights for comparisons
    const targetDomainId = student?.targetDomainId ?? domainsWithReqs[0]?.id ?? 1;
    const targetDomainObj =
      domainsWithReqs.find((d) => d.id === targetDomainId) ?? domainsWithReqs[0];

    const targetMarket = targetDomainObj
      ? await getJobMarketInsights({
          domainId: targetDomainObj.id,
          domainSlug: targetDomainObj.slug,
          domainName: targetDomainObj.name,
          location: studentLocation,
          requirements: targetDomainObj.requirements,
          catalogSkills,
          studentSkillNames: mySkills.map((s) => s.skillName),
        })
      : null;

    const targetDemandMap = targetMarket
      ? new Map(
          targetMarket.topInDemandSkills.map((s) => [
            s.skillSlug,
            { demandPercent: s.demandPercent, isTrending: s.isTrending },
          ])
        )
      : undefined;

    const domainComparisons = domainsWithReqs.map((domain) => {
      const calc = computeSkillGapReport({
        domainId: domain.id,
        domainName: domain.name,
        location: studentLocation,
        requirements: domain.requirements,
        studentSkillMap,
        marketDemandBySlug:
          domain.id === targetDomainId ? targetDemandMap : undefined,
        completedSkillIds: completedByDomain.get(domain.id),
      });
      return {
        domainId: domain.id,
        slug: domain.slug,
        name: domain.name,
        description: domain.description,
        avgSalaryBand: domain.avgSalaryBand,
        demandOutlook: domain.demandOutlook,
        readinessScore: calc.readinessScore,
        readinessLabel: calc.readinessLabel,
        skillMatchPercent: calc.skillMatchPercent,
        cosineSimilarityScore: calc.cosineSimilarityScore,
        matchedCount: calc.matchedSkills.length,
        improvementCount: calc.needsImprovementSkills.length,
        missingCount: calc.missingSkills.length,
        totalRequiredSkills: calc.totalRequiredSkills,
        liveReport: calc,
      };
    });

    return {
      student,
      skills: mySkills,
      resumes,
      reports,
      progressHistory: history,
      domainComparisons,
      targetMarket,
    };
  } catch (error) {
    console.error('Database query failed in getStudentDashboardData:', error);
    throw new Error('Failed to load dashboard analytics.', { cause: error });
  }
}
