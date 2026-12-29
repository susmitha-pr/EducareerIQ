import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export type SkillSource = 'resume' | 'github' | 'linkedin' | 'manual';
export type ProficiencyTier = 'Beginner' | 'Intermediate' | 'Advanced';
export type ImportanceTier = 'High' | 'Medium' | 'Low';
export type ReadinessLabel = 'Beginner' | 'Developing' | 'Almost Ready' | 'Job Ready';

export interface ExtractedSkillEntry {
  skillId: number;
  name: string;
  category: string;
  inferredProficiency: number;
  tier: ProficiencyTier;
}

export interface GapSkillItem {
  skillId: number;
  skillName: string;
  category: string;
  studentProficiency: number;
  studentTier: ProficiencyTier;
  requiredProficiency: number;
  gap: number;
  importanceWeight: number;
  importanceTier: ImportanceTier;
  priorityOrder: number;
  learningHours: number;
  sources: SkillSource[];
  confidence: number;
  isTrending: boolean;
  marketFrequency: number;
  status: 'matched' | 'needs_improvement' | 'missing';
  resourceTitle: string;
  resourceUrl: string;
  resourceProvider: string;
  projectIdea: string;
  prerequisiteSkillName: string | null;
}

export interface LearningRecommendationItem {
  rank: number;
  weekLabel: string;
  phase:
    | 'Phase 1: Core Foundations'
    | 'Phase 2: Applied Tools & Frameworks'
    | 'Phase 3: Domain Mastery';
  skillId: number;
  skillName: string;
  category: string;
  priorityBadge: ImportanceTier;
  isTrending: boolean;
  currentProficiency: number;
  targetProficiency: number;
  gap: number;
  priorityScore: number;
  estimatedHours: number;
  reason: string;
  resourceTitle: string;
  resourceUrl: string;
  resourceProvider: string;
  projectIdea: string;
  prerequisiteSkillName: string | null;
  completed?: boolean;
}

export interface SkillGapReportPayload {
  domainId: number;
  domainName: string;
  location: string;
  readinessScore: number;
  readinessLabel: ReadinessLabel;
  skillMatchPercent: number;
  cosineSimilarityScore: number;
  totalRequiredSkills: number;
  matchedSkills: GapSkillItem[];
  needsImprovementSkills: GapSkillItem[];
  missingSkills: GapSkillItem[];
  recommendations: LearningRecommendationItem[];
  totalEstimatedHours: number;
  sourceBreakdown: Record<SkillSource, number>;
}

export interface GitHubProfilePayload {
  username: string;
  profileUrl: string;
  avatarUrl: string;
  publicRepos: number;
  totalStars: number;
  lastCommitDate: string | null;
  topLanguages: Array<{ language: string; repoCount: number; score: number }>;
  detectedSkillSlugs: Array<{
    slug: string;
    evidence: string;
    estimatedProficiency: number;
  }>;
  topRepos: Array<{
    name: string;
    language: string | null;
    stars: number;
    updatedAt: string;
    topics: string[];
    url: string;
  }>;
  fetchedAt: string;
  cached: boolean;
}

export interface JobMarketListing {
  id: string;
  title: string;
  company: string;
  location: string;
  salaryText: string;
  postedAt: string;
  applyUrl: string;
  descriptionSnippet: string;
  extractedSkills: string[];
  matchPercent?: number;
}

export interface JobMarketPayload {
  domainId: number;
  domainName: string;
  location: string;
  isLive: boolean;
  provider: string;
  statusMessage: string;
  totalOpenings: number;
  salaryBandInr: {
    minLpa: number;
    medianLpa: number;
    maxLpa: number;
  };
  topHiringCompanies: Array<{ name: string; openings: number }>;
  commonJobTitles: Array<{ title: string; count: number }>;
  openingsByCity: Array<{ city: string; openings: number }>;
  topInDemandSkills: Array<{
    skillName: string;
    skillSlug: string;
    demandPercent: number;
    listingCount: number;
    isTrending: boolean;
  }>;
  listings: JobMarketListing[];
  fetchedAt: string;
  cached: boolean;
}

export const jobDomains = pgTable('job_domains', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  avgSalaryBand: text('avg_salary_band').notNull(),
  demandOutlook: text('demand_outlook').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const skills = pgTable('skills', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(), // 'technical' | 'soft' | 'tool' | 'database' | 'framework'
  aliases: jsonb('aliases').$type<string[]>().notNull(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  university: text('university').default('').notNull(),
  department: text('department').default('Computer Applications').notNull(),
  degree: text('degree').default('BCA').notNull(),
  graduationYear: integer('graduation_year').default(2026).notNull(),
  targetDomainId: integer('target_domain_id').references(() => jobDomains.id, {
    onDelete: 'set null',
  }),
  location: text('location').default('India').notNull(),
  bio: text('bio').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const domainRequiredSkills = pgTable(
  'domain_required_skills',
  {
    id: serial('id').primaryKey(),
    domainId: integer('domain_id')
      .references(() => jobDomains.id, { onDelete: 'cascade' })
      .notNull(),
    skillId: integer('skill_id')
      .references(() => skills.id, { onDelete: 'cascade' })
      .notNull(),
    requiredProficiency: integer('required_proficiency').notNull(),
    importanceWeight: integer('importance_weight').notNull(),
    importanceTier: text('importance_tier').default('High').notNull(),
    priorityOrder: integer('priority_order').notNull(),
    learningHours: integer('learning_hours').notNull(),
    resourceTitle: text('resource_title').notNull(),
    resourceUrl: text('resource_url').notNull(),
    resourceProvider: text('resource_provider').notNull(),
    projectIdea: text('project_idea').default('').notNull(),
    prerequisiteSkillSlug: text('prerequisite_skill_slug'),
  },
  (table) => [
    uniqueIndex('domain_required_skills_domain_skill_idx').on(
      table.domainId,
      table.skillId
    ),
  ]
);

export const studentSkills = pgTable(
  'student_skills',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    skillId: integer('skill_id')
      .references(() => skills.id, { onDelete: 'cascade' })
      .notNull(),
    proficiency: integer('proficiency').notNull(),
    proficiencyTier: text('proficiency_tier').default('Intermediate').notNull(),
    source: text('source').default('manual').notNull(), // primary source
    sourcesJson: jsonb('sources_json').$type<SkillSource[]>().default(['manual']).notNull(),
    confidence: integer('confidence').default(70).notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('student_skills_student_skill_idx').on(
      table.studentId,
      table.skillId
    ),
  ]
);

export const resumeAnalyses = pgTable('resume_analyses', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  sourceType: text('source_type').default('resume').notNull(), // 'resume' | 'linkedin'
  fileName: text('file_name').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  rawText: text('raw_text').notNull(),
  educationJson: jsonb('education_json').$type<string[]>().notNull(),
  extractedSkillsJson: jsonb('extracted_skills_json')
    .$type<ExtractedSkillEntry[]>()
    .notNull(),
  projectsJson: jsonb('projects_json').$type<string[]>().notNull(),
  certificationsJson: jsonb('certifications_json').$type<string[]>().notNull(),
  internshipsJson: jsonb('internships_json').$type<string[]>().default([]).notNull(),
  verifiedByUser: boolean('verified_by_user').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const skillGapReports = pgTable('skill_gap_reports', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  domainId: integer('domain_id')
    .references(() => jobDomains.id, { onDelete: 'cascade' })
    .notNull(),
  resumeAnalysisId: integer('resume_analysis_id').references(
    () => resumeAnalyses.id,
    { onDelete: 'set null' }
  ),
  readinessScore: integer('readiness_score').notNull(),
  skillMatchPercent: integer('skill_match_percent').notNull(),
  cosineSimilarityScore: integer('cosine_similarity_score').notNull(),
  matchedCount: integer('matched_count').notNull(),
  improvementCount: integer('improvement_count').notNull(),
  missingCount: integer('missing_count').notNull(),
  reportJson: jsonb('report_json').$type<SkillGapReportPayload>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const progressRecords = pgTable('progress_records', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  skillId: integer('skill_id').references(() => skills.id, {
    onDelete: 'set null',
  }),
  reportId: integer('report_id').references(() => skillGapReports.id, {
    onDelete: 'set null',
  }),
  actionType: text('action_type').notNull(), // 'skill_updated' | 'skill_added' | 'report_generated' | 'resume_uploaded' | 'github_imported' | 'linkedin_imported' | 'learning_completed'
  previousProficiency: integer('previous_proficiency'),
  newProficiency: integer('new_proficiency'),
  readinessSnapshot: integer('readiness_snapshot'),
  notes: text('notes').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const completedLearningItems = pgTable(
  'completed_learning_items',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    domainId: integer('domain_id')
      .references(() => jobDomains.id, { onDelete: 'cascade' })
      .notNull(),
    skillId: integer('skill_id')
      .references(() => skills.id, { onDelete: 'cascade' })
      .notNull(),
    completedAt: timestamp('completed_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('completed_learning_student_domain_skill_idx').on(
      table.studentId,
      table.domainId,
      table.skillId
    ),
  ]
);

export const githubCache = pgTable('github_cache', {
  id: serial('id').primaryKey(),
  username: text('username').notNull().unique(),
  payloadJson: jsonb('payload_json').$type<GitHubProfilePayload>().notNull(),
  fetchedAt: timestamp('fetched_at').defaultNow().notNull(),
});

export const jobMarketCache = pgTable(
  'job_market_cache',
  {
    id: serial('id').primaryKey(),
    domainId: integer('domain_id')
      .references(() => jobDomains.id, { onDelete: 'cascade' })
      .notNull(),
    location: text('location').notNull(),
    payloadJson: jsonb('payload_json').$type<JobMarketPayload>().notNull(),
    fetchedAt: timestamp('fetched_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('job_market_cache_domain_location_idx').on(
      table.domainId,
      table.location
    ),
  ]
);

// Drizzle Relations
export const jobDomainsRelations = relations(jobDomains, ({ many }) => ({
  requiredSkills: many(domainRequiredSkills),
  reports: many(skillGapReports),
  targetedStudents: many(students),
  jobMarketCacheEntries: many(jobMarketCache),
}));

export const skillsRelations = relations(skills, ({ many }) => ({
  domainRequirements: many(domainRequiredSkills),
  studentSkills: many(studentSkills),
  progressRecords: many(progressRecords),
}));

export const studentsRelations = relations(students, ({ one, many }) => ({
  targetDomain: one(jobDomains, {
    fields: [students.targetDomainId],
    references: [jobDomains.id],
  }),
  skills: many(studentSkills),
  resumes: many(resumeAnalyses),
  reports: many(skillGapReports),
  progressRecords: many(progressRecords),
  completedLearning: many(completedLearningItems),
}));

export const domainRequiredSkillsRelations = relations(
  domainRequiredSkills,
  ({ one }) => ({
    domain: one(jobDomains, {
      fields: [domainRequiredSkills.domainId],
      references: [jobDomains.id],
    }),
    skill: one(skills, {
      fields: [domainRequiredSkills.skillId],
      references: [skills.id],
    }),
  })
);

export const studentSkillsRelations = relations(studentSkills, ({ one }) => ({
  student: one(students, {
    fields: [studentSkills.studentId],
    references: [students.id],
  }),
  skill: one(skills, {
    fields: [studentSkills.skillId],
    references: [skills.id],
  }),
}));

export const resumeAnalysesRelations = relations(resumeAnalyses, ({ one }) => ({
  student: one(students, {
    fields: [resumeAnalyses.studentId],
    references: [students.id],
  }),
}));

export const skillGapReportsRelations = relations(
  skillGapReports,
  ({ one }) => ({
    student: one(students, {
      fields: [skillGapReports.studentId],
      references: [students.id],
    }),
    domain: one(jobDomains, {
      fields: [skillGapReports.domainId],
      references: [jobDomains.id],
    }),
    resumeAnalysis: one(resumeAnalyses, {
      fields: [skillGapReports.resumeAnalysisId],
      references: [resumeAnalyses.id],
    }),
  })
);

export const progressRecordsRelations = relations(
  progressRecords,
  ({ one }) => ({
    student: one(students, {
      fields: [progressRecords.studentId],
      references: [students.id],
    }),
    skill: one(skills, {
      fields: [progressRecords.skillId],
      references: [skills.id],
    }),
    report: one(skillGapReports, {
      fields: [progressRecords.reportId],
      references: [skillGapReports.id],
    }),
  })
);
