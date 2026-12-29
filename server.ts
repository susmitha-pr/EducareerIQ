import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createCustomSkillIfNeeded,
  deleteStudentSkill,
  generateAndPersistSkillGapReport,
  getAllDomainsWithRequirements,
  getCatalogSkills,
  getOrCreateStudent,
  getStudentDashboardData,
  getStudentSkillsList,
  importGitHubIntoStudentSkills,
  saveResumeAnalysisAndMergeSkills,
  toggleLearningItemCompletion,
  updateStudentProfile,
  upsertStudentSkill,
  verifyResumeAnalysis,
} from './src/db/queries.ts';
import { SAMPLE_BCA_RESUME_TEXT } from './src/db/seed.ts';
import {
  extractTextFromDocxBuffer,
  extractTextFromPdfBuffer,
  parseResumeText,
} from './src/server/analyzer.ts';
import {
  getJobMarketInsights,
  SUPPORTED_LOCATIONS,
} from './src/server/jobMarketService.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function resolveAuthenticatedStudent(req: AuthRequest) {
  if (!req.user?.uid) {
    throw new Error('Unauthorized');
  }
  return getOrCreateStudent({
    uid: req.user.uid,
    email: req.user.email ?? `${req.user.uid}@student.local`,
    fullName: typeof req.user.name === 'string' ? req.user.name : undefined,
  });
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '14mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'CareerLens' });
  });

  app.get('/api/catalog', async (_req, res) => {
    try {
      const [domains, catalogSkills] = await Promise.all([
        getAllDomainsWithRequirements(),
        getCatalogSkills(),
      ]);
      res.json({
        domains,
        skills: catalogSkills,
        locations: SUPPORTED_LOCATIONS,
      });
    } catch (error) {
      console.error('Failed to load catalog:', error);
      res.status(500).json({ error: 'Unable to load career domain catalog.' });
    }
  });

  app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const [dashboard, catalogSkills] = await Promise.all([
        getStudentDashboardData(student.id),
        getCatalogSkills(),
      ]);
      res.json({
        ...dashboard,
        catalogSkills,
        locations: SUPPORTED_LOCATIONS,
      });
    } catch (error) {
      console.error('Failed to load dashboard:', error);
      res.status(500).json({ error: 'Unable to load student analytics dashboard.' });
    }
  });

  app.put('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const {
        fullName,
        university,
        department,
        degree,
        graduationYear,
        targetDomainId,
        location,
        bio,
      } = req.body ?? {};

      if (typeof fullName !== 'string' || fullName.trim().length < 2) {
        res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        return;
      }

      const parsedYear = Number(graduationYear);
      if (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 2035) {
        res.status(400).json({ error: 'Graduation year must be between 2000 and 2035.' });
        return;
      }

      const parsedDomainId =
        targetDomainId === null || targetDomainId === undefined
          ? null
          : Number(targetDomainId);

      if (parsedDomainId !== null && !Number.isInteger(parsedDomainId)) {
        res.status(400).json({ error: 'Invalid target job domain.' });
        return;
      }

      const cleanLocation =
        typeof location === 'string' &&
        SUPPORTED_LOCATIONS.some(
          (l) => l.toLowerCase() === location.trim().toLowerCase()
        )
          ? SUPPORTED_LOCATIONS.find(
              (l) => l.toLowerCase() === location.trim().toLowerCase()
            )!
          : 'India';

      const updated = await updateStudentProfile(student.id, {
        fullName: fullName.trim().slice(0, 120),
        university: typeof university === 'string' ? university.trim().slice(0, 160) : '',
        department:
          typeof department === 'string' && department.trim()
            ? department.trim().slice(0, 120)
            : 'Computer Applications',
        degree: typeof degree === 'string' ? degree.trim().slice(0, 80) : 'BCA',
        graduationYear: parsedYear,
        targetDomainId: parsedDomainId,
        location: cleanLocation,
        bio: typeof bio === 'string' ? bio.trim().slice(0, 500) : '',
      });

      res.json({ student: updated });
    } catch (error) {
      console.error('Failed to update profile:', error);
      res.status(500).json({ error: 'Unable to update student profile.' });
    }
  });

  app.post('/api/resumes/upload', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const { fileName, fileBase64, domainId } = req.body ?? {};

      if (typeof fileName !== 'string' || !fileName.trim()) {
        res.status(400).json({ error: 'A resume file name is required.' });
        return;
      }
      if (typeof fileBase64 !== 'string' || !fileBase64.trim()) {
        res.status(400).json({ error: 'Resume file content is required.' });
        return;
      }

      const cleanName = path.basename(fileName.trim()).slice(0, 140);
      const base64Payload = fileBase64.includes(',')
        ? fileBase64.split(',')[1]
        : fileBase64;
      const buffer = Buffer.from(base64Payload, 'base64');

      if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
        res.status(400).json({ error: 'Resume file must be non-empty and under 8 MB.' });
        return;
      }

      const lower = cleanName.toLowerCase();
      let rawText: string;
      if (lower.endsWith('.pdf')) {
        rawText = await extractTextFromPdfBuffer(buffer);
      } else if (lower.endsWith('.docx')) {
        rawText = await extractTextFromDocxBuffer(buffer);
      } else if (lower.endsWith('.txt')) {
        rawText = buffer.toString('utf8').trim();
        if (rawText.length < 20) {
          res.status(400).json({ error: 'Text resume appears too short.' });
          return;
        }
      } else {
        res
          .status(400)
          .json({ error: 'Unsupported file type. Please upload a .pdf or .docx resume.' });
        return;
      }

      const catalogSkills = await getCatalogSkills();
      const parsed = parseResumeText(rawText, catalogSkills);

      if (parsed.extractedSkills.length === 0) {
        res.status(400).json({
          error:
            'No recognizable technical or soft skills were found in this document. Please upload a detailed resume or add skills manually.',
        });
        return;
      }

      const savedResume = await saveResumeAnalysisAndMergeSkills({
        studentId: student.id,
        sourceType: 'resume',
        fileName: cleanName,
        fileSizeBytes: buffer.length,
        parsed,
        verifiedByUser: false,
      });

      const targetDomain = Number(domainId) || student.targetDomainId;
      let generatedReport = null;
      if (targetDomain && Number.isInteger(targetDomain)) {
        generatedReport = await generateAndPersistSkillGapReport({
          studentId: student.id,
          domainId: targetDomain,
          location: student.location,
          resumeAnalysisId: savedResume.id,
        });
      }

      res.json({ resume: savedResume, report: generatedReport });
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to process resume file.';
      console.error('Resume upload failed:', error);
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/linkedin/import', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const { fileName, fileBase64, pastedText, saveRawText, domainId } =
        req.body ?? {};

      let rawText = '';
      let sourceLabel = 'LinkedIn_Profile_Text';
      let byteSize = 0;

      if (typeof fileBase64 === 'string' && fileBase64.trim()) {
        const cleanName = path
          .basename(typeof fileName === 'string' ? fileName : 'LinkedIn_Profile.pdf')
          .slice(0, 140);
        if (!cleanName.toLowerCase().endsWith('.pdf')) {
          res
            .status(400)
            .json({ error: 'Only LinkedIn "Save to PDF" exports (.pdf) are supported.' });
          return;
        }
        const payload = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
        const buffer = Buffer.from(payload, 'base64');
        if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
          res.status(400).json({ error: 'LinkedIn PDF must be under 8 MB.' });
          return;
        }
        rawText = await extractTextFromPdfBuffer(buffer);
        sourceLabel = cleanName;
        byteSize = buffer.length;
      } else if (typeof pastedText === 'string' && pastedText.trim().length >= 25) {
        rawText = pastedText.trim().slice(0, 40000);
        byteSize = Buffer.byteLength(rawText, 'utf8');
      } else {
        res.status(400).json({
          error:
            'Please upload a LinkedIn "Save to PDF" export or paste at least 25 characters from your profile.',
        });
        return;
      }

      const catalogSkills = await getCatalogSkills();
      const parsed = parseResumeText(rawText, catalogSkills);

      if (parsed.extractedSkills.length === 0) {
        res.status(400).json({
          error:
            'No technical or soft skills could be matched in the provided LinkedIn text.',
        });
        return;
      }

      const saved = await saveResumeAnalysisAndMergeSkills({
        studentId: student.id,
        sourceType: 'linkedin',
        fileName: sourceLabel,
        fileSizeBytes: byteSize,
        parsed,
        verifiedByUser: true,
        discardRawText: saveRawText !== true,
      });

      const targetDomain = Number(domainId) || student.targetDomainId;
      let generatedReport = null;
      if (targetDomain && Number.isInteger(targetDomain)) {
        generatedReport = await generateAndPersistSkillGapReport({
          studentId: student.id,
          domainId: targetDomain,
          location: student.location,
          resumeAnalysisId: saved.id,
        });
      }

      res.json({
        analysis: saved,
        extractedCount: parsed.extractedSkills.length,
        report: generatedReport,
      });
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to parse LinkedIn profile.';
      console.error('LinkedIn import failed:', error);
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/github/import', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const { usernameOrUrl, consentAccepted } = req.body ?? {};

      if (consentAccepted !== true) {
        res.status(400).json({
          error:
            'Consent is required before fetching your public GitHub repositories.',
        });
        return;
      }
      if (typeof usernameOrUrl !== 'string' || !usernameOrUrl.trim()) {
        res.status(400).json({ error: 'Please provide a GitHub username or URL.' });
        return;
      }

      const result = await importGitHubIntoStudentSkills({
        studentId: student.id,
        usernameOrUrl,
      });

      res.json(result);
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to import GitHub profile.';
      console.error('GitHub import failed:', error);
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/resumes/sample', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const { domainId } = req.body ?? {};
      const catalogSkills = await getCatalogSkills();
      const parsed = parseResumeText(SAMPLE_BCA_RESUME_TEXT, catalogSkills);

      const savedResume = await saveResumeAnalysisAndMergeSkills({
        studentId: student.id,
        sourceType: 'resume',
        fileName: 'Sample_BCA_Student_Resume.pdf',
        fileSizeBytes: Buffer.byteLength(SAMPLE_BCA_RESUME_TEXT, 'utf8'),
        parsed,
        verifiedByUser: true,
      });

      const targetDomain = Number(domainId) || student.targetDomainId;
      let generatedReport = null;
      if (targetDomain && Number.isInteger(targetDomain)) {
        generatedReport = await generateAndPersistSkillGapReport({
          studentId: student.id,
          domainId: targetDomain,
          location: student.location,
          resumeAnalysisId: savedResume.id,
        });
      }

      res.json({ resume: savedResume, report: generatedReport });
    } catch (error) {
      console.error('Sample resume load failed:', error);
      res.status(500).json({ error: 'Unable to load sample BCA resume.' });
    }
  });

  app.patch('/api/resumes/:id/verify', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const resumeId = Number(req.params.id);
      if (!Number.isInteger(resumeId) || resumeId <= 0) {
        res.status(400).json({ error: 'Invalid resume ID.' });
        return;
      }

      const { education, projects, certifications, internships } = req.body ?? {};
      const cleanList = (arr: unknown): string[] =>
        Array.isArray(arr)
          ? arr
              .filter((v): v is string => typeof v === 'string')
              .map((v) => v.trim())
              .filter(Boolean)
              .slice(0, 15)
          : [];

      const updated = await verifyResumeAnalysis(student.id, resumeId, {
        education: cleanList(education),
        projects: cleanList(projects),
        certifications: cleanList(certifications),
        internships: cleanList(internships),
      });

      if (!updated) {
        res.status(404).json({ error: 'Resume record not found.' });
        return;
      }

      res.json({ resume: updated });
    } catch (error) {
      console.error('Resume verification failed:', error);
      res.status(500).json({ error: 'Unable to save verified resume details.' });
    }
  });

  app.put('/api/skills', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const { skillId, proficiency, notes } = req.body ?? {};

      const parsedSkillId = Number(skillId);
      const parsedProf = Number(proficiency);

      if (!Number.isInteger(parsedSkillId) || parsedSkillId <= 0) {
        res.status(400).json({ error: 'Invalid skill identifier.' });
        return;
      }
      if (!Number.isFinite(parsedProf) || parsedProf < 0 || parsedProf > 100) {
        res.status(400).json({ error: 'Proficiency must be between 0 and 100.' });
        return;
      }

      const saved = await upsertStudentSkill({
        studentId: student.id,
        skillId: parsedSkillId,
        proficiency: parsedProf,
        source: 'manual',
        notes: typeof notes === 'string' ? notes.trim().slice(0, 200) : undefined,
      });

      res.json({ skill: saved });
    } catch (error) {
      console.error('Upsert student skill failed:', error);
      res.status(500).json({ error: 'Unable to update skill proficiency.' });
    }
  });

  app.post('/api/skills/custom', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const { name, category, proficiency } = req.body ?? {};

      if (typeof name !== 'string' || name.trim().length < 2) {
        res.status(400).json({ error: 'Custom skill name must be at least 2 characters.' });
        return;
      }

      const allowedCategories = ['technical', 'soft', 'tool', 'database', 'framework'] as const;
      const cleanCategory = allowedCategories.includes(category)
        ? (category as (typeof allowedCategories)[number])
        : 'technical';

      const parsedProf = Math.max(10, Math.min(100, Number(proficiency) || 60));
      const skillRow = await createCustomSkillIfNeeded({
        name: name.trim(),
        category: cleanCategory,
      });

      const saved = await upsertStudentSkill({
        studentId: student.id,
        skillId: skillRow.id,
        proficiency: parsedProf,
        source: 'manual',
        notes: `Added custom skill "${skillRow.name}" at ${parsedProf}%`,
      });

      res.json({ skill: skillRow, studentSkill: saved });
    } catch (error) {
      console.error('Create custom skill failed:', error);
      res.status(500).json({ error: 'Unable to add custom skill.' });
    }
  });

  app.delete('/api/skills/:skillId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const skillId = Number(req.params.skillId);
      if (!Number.isInteger(skillId) || skillId <= 0) {
        res.status(400).json({ error: 'Invalid skill ID.' });
        return;
      }
      await deleteStudentSkill(student.id, skillId);
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete student skill failed:', error);
      res.status(500).json({ error: 'Unable to delete skill.' });
    }
  });

  app.post('/api/learning/toggle', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const { domainId, skillId, completed } = req.body ?? {};

      const parsedDomainId = Number(domainId);
      const parsedSkillId = Number(skillId);
      if (!Number.isInteger(parsedDomainId) || !Number.isInteger(parsedSkillId)) {
        res.status(400).json({ error: 'Invalid domain or skill identifier.' });
        return;
      }

      await toggleLearningItemCompletion({
        studentId: student.id,
        domainId: parsedDomainId,
        skillId: parsedSkillId,
        completed: Boolean(completed),
      });

      res.json({ ok: true });
    } catch (error) {
      console.error('Toggle learning item failed:', error);
      res.status(500).json({ error: 'Unable to update learning checklist.' });
    }
  });

  app.get('/api/job-market', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const domainId = Number(req.query.domainId) || student.targetDomainId;
      const location =
        typeof req.query.location === 'string' && req.query.location.trim()
          ? req.query.location.trim()
          : student.location;
      const forceRefresh = req.query.refresh === '1';

      const [domains, catalogSkills, mySkills] = await Promise.all([
        getAllDomainsWithRequirements(),
        getCatalogSkills(),
        getStudentSkillsList(student.id),
      ]);

      const domain = domains.find((d) => d.id === domainId) ?? domains[0];
      if (!domain) {
        res.status(404).json({ error: 'Job domain not found.' });
        return;
      }

      const market = await getJobMarketInsights({
        domainId: domain.id,
        domainSlug: domain.slug,
        domainName: domain.name,
        location,
        requirements: domain.requirements,
        catalogSkills,
        studentSkillNames: mySkills.map((s) => s.skillName),
        forceRefresh,
      });

      res.json({ market });
    } catch (error) {
      console.error('Job market insights failed:', error);
      res.status(500).json({ error: 'Unable to fetch job market insights.' });
    }
  });

  app.post('/api/reports/generate', requireAuth, async (req: AuthRequest, res) => {
    try {
      const student = await resolveAuthenticatedStudent(req);
      const { domainId, location, resumeAnalysisId } = req.body ?? {};
      const parsedDomainId = Number(domainId) || student.targetDomainId;

      if (!parsedDomainId || !Number.isInteger(parsedDomainId)) {
        res.status(400).json({ error: 'Please select a valid target job domain.' });
        return;
      }

      const report = await generateAndPersistSkillGapReport({
        studentId: student.id,
        domainId: parsedDomainId,
        location: typeof location === 'string' ? location : student.location,
        resumeAnalysisId: Number.isInteger(Number(resumeAnalysisId))
          ? Number(resumeAnalysisId)
          : null,
      });

      res.json({ report });
    } catch (error) {
      console.error('Generate skill gap report failed:', error);
      res.status(500).json({ error: 'Unable to generate skill gap report.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerLens server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
