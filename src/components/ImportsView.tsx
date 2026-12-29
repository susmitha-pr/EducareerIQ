import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Code2,
  ExternalLink,
  FileUp,
  Linkedin,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  GitHubProfilePayload,
  ResumeAnalysisItem,
} from '../types/careerlens';

interface ImportsViewProps {
  resumes: ResumeAnalysisItem[];
  selectedDomainId: number;
  onUploadResume: (
    fileName: string,
    fileBase64: string,
    domainId: number
  ) => Promise<void>;
  onLoadSampleResume: (domainId: number) => Promise<void>;
  onVerifyResume: (
    resumeId: number,
    payload: {
      education: string[];
      projects: string[];
      certifications: string[];
      internships: string[];
    }
  ) => Promise<void>;
  onImportGitHub: (
    usernameOrUrl: string,
    consentAccepted: boolean
  ) => Promise<{ profile: GitHubProfilePayload; mergedCount: number }>;
  onImportLinkedIn: (payload: {
    fileName?: string;
    fileBase64?: string;
    pastedText?: string;
    saveRawText: boolean;
    domainId: number;
  }) => Promise<void>;
  busyAction: string | null;
}

export function ImportsView({
  resumes,
  selectedDomainId,
  onUploadResume,
  onLoadSampleResume,
  onVerifyResume,
  onImportGitHub,
  onImportLinkedIn,
  busyAction,
}: ImportsViewProps) {
  const resumeInputRef = useRef<HTMLInputElement | null>(null);
  const linkedinFileRef = useRef<HTMLInputElement | null>(null);

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [ghInput, setGhInput] = useState('');
  const [ghConsent, setGhConsent] = useState(false);
  const [ghResult, setGhResult] = useState<{
    profile: GitHubProfilePayload;
    mergedCount: number;
  } | null>(null);
  const [ghError, setGhError] = useState<string | null>(null);

  const [liText, setLiText] = useState('');
  const [liSaveRaw, setLiSaveRaw] = useState(false);
  const [liError, setLiError] = useState<string | null>(null);

  const latestResume =
    resumes.find((r) => r.sourceType === 'resume') ?? resumes[0] ?? null;

  const [eduText, setEduText] = useState('');
  const [projText, setProjText] = useState('');
  const [certText, setCertText] = useState('');
  const [internText, setInternText] = useState('');

  useEffect(() => {
    if (latestResume) {
      setEduText(latestResume.educationJson.join('\n'));
      setProjText(latestResume.projectsJson.join('\n'));
      setCertText(latestResume.certificationsJson.join('\n'));
      setInternText((latestResume.internshipsJson ?? []).join('\n'));
    }
  }, [latestResume?.id]);

  const handleResumeFile = (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx') && !lower.endsWith('.txt')) {
      setUploadError('Unsupported file format. Please upload a .pdf or .docx resume.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setUploadError('Resume file must be under 8 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = typeof reader.result === 'string' ? reader.result : '';
        await onUploadResume(file.name, result, selectedDomainId);
      } catch (err) {
        setUploadError(
          err instanceof Error ? err.message : 'Unable to parse uploaded resume.'
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLinkedInPdf = (file: File | undefined) => {
    if (!file) return;
    setLiError(null);
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setLiError('LinkedIn export must be a "Save to PDF" (.pdf) file.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setLiError('LinkedIn PDF must be under 8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const fileBase64 = typeof reader.result === 'string' ? reader.result : '';
        await onImportLinkedIn({
          fileName: file.name,
          fileBase64,
          saveRawText: liSaveRaw,
          domainId: selectedDomainId,
        });
      } catch (err) {
        setLiError(
          err instanceof Error ? err.message : 'Unable to parse LinkedIn PDF.'
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLinkedInTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLiError(null);
    try {
      await onImportLinkedIn({
        pastedText: liText,
        saveRawText: liSaveRaw,
        domainId: selectedDomainId,
      });
      if (!liSaveRaw) setLiText('');
    } catch (err) {
      setLiError(
        err instanceof Error ? err.message : 'Unable to extract LinkedIn skills.'
      );
    }
  };

  const handleGitHubSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGhError(null);
    try {
      const res = await onImportGitHub(ghInput, ghConsent);
      setGhResult(res);
    } catch (err) {
      setGhError(
        err instanceof Error ? err.message : 'Unable to fetch GitHub profile.'
      );
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!latestResume) return;
    await onVerifyResume(latestResume.id, {
      education: eduText.split('\n').map((s) => s.trim()).filter(Boolean),
      projects: projText.split('\n').map((s) => s.trim()).filter(Boolean),
      certifications: certText.split('\n').map((s) => s.trim()).filter(Boolean),
      internships: internText.split('\n').map((s) => s.trim()).filter(Boolean),
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Resume Upload & Recent Extractions */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-slate-900">
            Upload Resume (PDF or DOCX)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Extracts education, technical &amp; soft skills, projects, certifications,
            and internships for review before analysis.
          </p>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleResumeFile(e.dataTransfer.files[0]);
            }}
            className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-8 text-center"
          >
            <FileUp className="h-7 w-7 text-blue-600" />
            <p className="mt-2.5 text-sm font-medium text-slate-900">
              Drag and drop your PDF or DOCX resume here
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supported formats: .pdf, .docx · Max 8 MB
            </p>

            <input
              ref={resumeInputRef}
              type="file"
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => handleResumeFile(e.target.files?.[0])}
            />

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => resumeInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" />
                {busyAction === 'upload' ? 'Extracting Resume...' : 'Choose PDF / DOCX'}
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => onLoadSampleResume(selectedDomainId)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5 text-violet-600" />
                {busyAction === 'sample' ? 'Parsing Sample...' : 'Load Sample BCA Resume'}
              </button>
            </div>
          </div>

          {uploadError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
            >
              {uploadError}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Recent Profile Extractions
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Resumes &amp; LinkedIn imports merged into your profile
          </p>
          <div className="mt-4 divide-y divide-slate-100">
            {resumes.length === 0 ? (
              <p className="py-8 text-xs text-slate-500">
                No documents parsed yet. Upload a resume or import LinkedIn/GitHub below.
              </p>
            ) : (
              resumes.slice(0, 6).map((res) => (
                <div key={res.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div className="min-w-0 pr-3">
                    <p className="truncate font-semibold text-slate-900">
                      {res.fileName}
                    </p>
                    <p className="mt-0.5 font-mono-num text-[11px] text-slate-500">
                      {res.sourceType === 'linkedin' ? 'LinkedIn' : 'Resume'} ·{' '}
                      {res.extractedSkillsJson.length} skills ·{' '}
                      {new Date(res.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-medium ${
                      res.verifiedByUser ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {res.verifiedByUser ? 'Verified' : 'Needs Review'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 2. GitHub Public API + LinkedIn Compliant Import */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* GitHub Import */}
        <form
          onSubmit={handleGitHubSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-6"
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Code2 className="h-4 w-4 text-violet-700" />
                GitHub Public Repository Import
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Extracts languages, repo topics, README keywords, and package files
                (requirements.txt, package.json, pom.xml). Cached 1 hour.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              GitHub Username or Profile URL
            </label>
            <input
              type="text"
              value={ghInput}
              onChange={(e) => setGhInput(e.target.value)}
              placeholder="e.g., torvalds or https://github.com/username"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={ghConsent}
              onChange={(e) => setGhConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-blue-600"
            />
            <span>
              I consent to CareerLens fetching my public GitHub profile and repository
              metadata via the official GitHub REST API.
            </span>
          </label>

          {ghError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
            >
              {ghError}
            </div>
          )}

          <button
            type="submit"
            disabled={busyAction !== null || !ghInput.trim() || !ghConsent}
            className="rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-800 disabled:bg-slate-200 disabled:text-slate-400"
          >
            {busyAction === 'github' ? 'Analyzing GitHub Repos...' : 'Import from GitHub'}
          </button>

          {ghResult && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <a
                  href={ghResult.profile.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                >
                  @{ghResult.profile.username}
                  <ExternalLink className="h-3 w-3" />
                </a>
                <span className="font-mono-num text-slate-600">
                  {ghResult.profile.publicRepos} repos · {ghResult.profile.totalStars} stars ·{' '}
                  {ghResult.profile.cached ? 'Cached' : 'Fresh'}
                </span>
              </div>
              <p className="text-slate-600">
                Merged <strong>{ghResult.mergedCount}</strong> skills · Top languages:{' '}
                {ghResult.profile.topLanguages
                  .map((l) => `${l.language} (${l.repoCount})`)
                  .join(', ') || 'None detected'}
              </p>
              {ghResult.profile.lastCommitDate && (
                <p className="font-mono-num text-[11px] text-slate-500">
                  Last repository activity:{' '}
                  {new Date(ghResult.profile.lastCommitDate).toLocaleDateString()}
                </p>
              )}
            </div>
          )}
        </form>

        {/* Compliant LinkedIn Import */}
        <form
          onSubmit={handleLinkedInTextSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-6"
        >
          <div className="border-b border-slate-100 pb-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Linkedin className="h-4 w-4 text-blue-600" />
              LinkedIn Profile Import (Compliant)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Upload your LinkedIn &ldquo;Save to PDF&rdquo; export or paste your About,
              Experience, Skills, and Certifications text. No scraping is performed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={linkedinFileRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => handleLinkedInPdf(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => linkedinFileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload LinkedIn &ldquo;Save to PDF&rdquo;
            </button>
            <span className="text-xs text-slate-400">or paste text below</span>
          </div>

          <div>
            <textarea
              rows={4}
              value={liText}
              onChange={(e) => setLiText(e.target.value)}
              placeholder="Paste About, Experience, Skills, and Certifications from your LinkedIn profile..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={liSaveRaw}
              onChange={(e) => setLiSaveRaw(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-blue-600"
            />
            <span>
              Save raw LinkedIn text in my history (leave unchecked to discard raw text
              immediately after skill extraction).
            </span>
          </label>

          {liError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
            >
              {liError}
            </div>
          )}

          <button
            type="submit"
            disabled={busyAction !== null || liText.trim().length < 25}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400"
          >
            {busyAction === 'linkedin'
              ? 'Extracting LinkedIn Skills...'
              : 'Analyze Pasted LinkedIn Profile'}
          </button>
        </form>
      </div>

      {/* 3. Editable Verification Screen */}
      {latestResume && (
        <form
          onSubmit={handleVerifySubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Verification Screen — {latestResume.fileName}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Edit, add, or remove extracted qualifications, projects, certifications,
                and internships before saving.
              </p>
            </div>
            <button
              type="submit"
              disabled={busyAction !== null}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" />
              {busyAction === 'verify' ? 'Saving...' : 'Confirm & Verify Extraction'}
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-900">
                Educational Qualifications
              </label>
              <textarea
                rows={5}
                value={eduText}
                onChange={(e) => setEduText(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                placeholder="One qualification per line"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900">
                Projects
              </label>
              <textarea
                rows={5}
                value={projText}
                onChange={(e) => setProjText(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                placeholder="One project per line"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900">
                Certifications
              </label>
              <textarea
                rows={5}
                value={certText}
                onChange={(e) => setCertText(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                placeholder="One certification per line"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-900">
                Internships &amp; Experience
              </label>
              <textarea
                rows={5}
                value={internText}
                onChange={(e) => setInternText(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                placeholder="One internship entry per line"
              />
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
