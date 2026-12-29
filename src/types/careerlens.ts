export type SkillSource = 'resume' | 'github' | 'linkedin' | 'manual';
export type ProficiencyTier = 'Beginner' | 'Intermediate' | 'Advanced';
export type ImportanceTier = 'High' | 'Medium' | 'Low';
export type ReadinessLabel = 'Beginner' | 'Developing' | 'Almost Ready' | 'Job Ready';

export interface CatalogSkillItem {
  id: number;
  slug: string;
  name: string;
  category: string;
  aliases: string[];
}

export interface DomainRequirement {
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

export interface JobDomainItem {
  id: number;
  slug: string;
  name: string;
  description: string;
  avgSalaryBand: string;
  demandOutlook: string;
  requirements: DomainRequirement[];
}

export interface StudentProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  university: string;
  department: string;
  degree: string;
  graduationYear: number;
  targetDomainId: number | null;
  location: string;
  bio: string;
}

export interface StudentSkillItem {
  id: number;
  skillId: number;
  skillName: string;
  slug: string;
  category: string;
  proficiency: number;
  proficiencyTier: ProficiencyTier;
  source: string;
  sourcesJson: SkillSource[];
  confidence: number;
  updatedAt: string;
}

export interface ExtractedSkillEntry {
  skillId: number;
  name: string;
  category: string;
  inferredProficiency: number;
  tier: ProficiencyTier;
}

export interface ResumeAnalysisItem {
  id: number;
  studentId: number;
  sourceType: 'resume' | 'linkedin';
  fileName: string;
  fileSizeBytes: number;
  rawText: string;
  educationJson: string[];
  extractedSkillsJson: ExtractedSkillEntry[];
  projectsJson: string[];
  certificationsJson: string[];
  internshipsJson: string[];
  verifiedByUser: boolean;
  createdAt: string;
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

export interface SavedReportRecord {
  id: number;
  domainId: number;
  domainName: string;
  readinessScore: number;
  skillMatchPercent: number;
  cosineSimilarityScore: number;
  matchedCount: number;
  improvementCount: number;
  missingCount: number;
  reportJson: SkillGapReportPayload;
  createdAt: string;
}

export interface ProgressRecordItem {
  id: number;
  actionType: string;
  skillId: number | null;
  skillName: string | null;
  reportId: number | null;
  previousProficiency: number | null;
  newProficiency: number | null;
  readinessSnapshot: number | null;
  notes: string;
  createdAt: string;
}

export interface DomainComparisonItem {
  domainId: number;
  slug: string;
  name: string;
  description: string;
  avgSalaryBand: string;
  demandOutlook: string;
  readinessScore: number;
  readinessLabel: ReadinessLabel;
  skillMatchPercent: number;
  cosineSimilarityScore: number;
  matchedCount: number;
  improvementCount: number;
  missingCount: number;
  totalRequiredSkills: number;
  liveReport: SkillGapReportPayload;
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

export interface DashboardPayload {
  student: StudentProfile;
  skills: StudentSkillItem[];
  resumes: ResumeAnalysisItem[];
  reports: SavedReportRecord[];
  progressHistory: ProgressRecordItem[];
  domainComparisons: DomainComparisonItem[];
  targetMarket: JobMarketPayload | null;
  catalogSkills: CatalogSkillItem[];
  locations: string[];
}
