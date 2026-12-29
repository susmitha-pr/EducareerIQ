import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  BarChart3,
  BookOpen,
  Briefcase,
  FileText,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  User as UserIcon,
  X,
} from 'lucide-react';
import { auth, googleAuthProvider } from './lib/firebase';
import { LandingAuthView } from './components/LandingAuthView';
import { ImportsView } from './components/ImportsView';
import { JobMarketView } from './components/JobMarketView';
import {
  LearningRoadmapView,
  OverviewView,
  ProfileView,
  ProgressHistoryView,
  SkillAnalysisView,
  SkillGapView,
  type DashboardTab,
} from './components/DashboardViews';
import type { DashboardPayload, GitHubProfilePayload } from './types/careerlens';

const NAV_ITEMS: Array<{
  id: DashboardTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'profile', label: 'Profile', icon: UserIcon },
  { id: 'imports', label: 'Upload Resume & APIs', icon: FileText },
  { id: 'skill-analysis', label: 'Skill Analysis', icon: Layers },
  { id: 'skill-gap', label: 'Skill Gap Report', icon: BarChart3 },
  { id: 'recommendations', label: 'Recommendations', icon: BookOpen },
  { id: 'job-market', label: 'Job Market', icon: Briefcase },
  { id: 'progress', label: 'Progress & Reports', icon: History },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [selectedDomainId, setSelectedDomainId] = useState<number>(1);
  const [selectedLocation, setSelectedLocation] = useState<string>('India');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const showNotice = useCallback((type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const authFetch = useCallback(async (url: string, init?: RequestInit) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Not signed in');
    }
    const token = await currentUser.getIdToken();
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${token}`);
    if (init?.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(url, { ...init, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    return data;
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoadingDashboard(true);
    setDashboardError(null);
    try {
      const payload: DashboardPayload = await authFetch('/api/dashboard');
      setDashboard(payload);
      if (payload.student?.targetDomainId) {
        setSelectedDomainId((prev) =>
          payload.domainComparisons.some((d) => d.domainId === prev)
            ? prev
            : payload.student.targetDomainId!
        );
      } else if (payload.domainComparisons[0]) {
        setSelectedDomainId(payload.domainComparisons[0].domainId);
      }
      if (payload.student?.location) {
        setSelectedLocation(payload.student.location);
      }
    } catch (error) {
      setDashboardError(
        error instanceof Error ? error.message : 'Unable to load dashboard.'
      );
    } finally {
      setLoadingDashboard(false);
    }
  }, [authFetch]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        loadDashboard();
      } else {
        setDashboard(null);
      }
    });
    return () => unsubscribe();
  }, [loadDashboard]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : 'Google Sign-In was cancelled or failed.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setDashboard(null);
    setActiveTab('overview');
  };

  const handleLoadSampleResume = async (domainId: number) => {
    setBusyAction('sample');
    try {
      await authFetch('/api/resumes/sample', {
        method: 'POST',
        body: JSON.stringify({ domainId }),
      });
      await loadDashboard();
      showNotice('success', 'Sample BCA resume parsed and readiness report generated.');
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Failed to load sample resume.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadResume = async (
    fileName: string,
    fileBase64: string,
    domainId: number
  ) => {
    setBusyAction('upload');
    try {
      await authFetch('/api/resumes/upload', {
        method: 'POST',
        body: JSON.stringify({ fileName, fileBase64, domainId }),
      });
      await loadDashboard();
      showNotice('success', `Extracted skills from ${fileName} and updated analytics.`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to process resume file.';
      showNotice('error', msg);
      throw err;
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportGitHub = async (
    usernameOrUrl: string,
    consentAccepted: boolean
  ) => {
    setBusyAction('github');
    try {
      const res = (await authFetch('/api/github/import', {
        method: 'POST',
        body: JSON.stringify({ usernameOrUrl, consentAccepted }),
      })) as { profile: GitHubProfilePayload; mergedCount: number };
      await loadDashboard();
      showNotice(
        'success',
        `Imported @${res.profile.username} (${res.mergedCount} skills merged).`
      );
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'GitHub import failed.';
      showNotice('error', msg);
      throw err;
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportLinkedIn = async (payload: {
    fileName?: string;
    fileBase64?: string;
    pastedText?: string;
    saveRawText: boolean;
    domainId: number;
  }) => {
    setBusyAction('linkedin');
    try {
      const res = (await authFetch('/api/linkedin/import', {
        method: 'POST',
        body: JSON.stringify(payload),
      })) as { extractedCount: number };
      await loadDashboard();
      showNotice(
        'success',
        `Imported ${res.extractedCount} skills from LinkedIn profile.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'LinkedIn import failed.';
      showNotice('error', msg);
      throw err;
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerifyResume = async (
    resumeId: number,
    payload: {
      education: string[];
      projects: string[];
      certifications: string[];
      internships: string[];
    }
  ) => {
    setBusyAction('verify');
    try {
      await authFetch(`/api/resumes/${resumeId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      await loadDashboard();
      showNotice('success', 'Extracted resume details verified and saved.');
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Failed to save verification.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpsertSkill = async (
    skillId: number,
    proficiency: number,
    notes?: string
  ) => {
    setBusyAction('skill');
    try {
      await authFetch('/api/skills', {
        method: 'PUT',
        body: JSON.stringify({ skillId, proficiency, notes }),
      });
      await loadDashboard();
      showNotice('success', 'Skill proficiency updated in PostgreSQL.');
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Failed to update skill.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateCustomSkill = async (
    name: string,
    category: 'technical' | 'soft' | 'tool' | 'database' | 'framework',
    proficiency: number
  ) => {
    setBusyAction('skill');
    try {
      await authFetch('/api/skills/custom', {
        method: 'POST',
        body: JSON.stringify({ name, category, proficiency }),
      });
      await loadDashboard();
      showNotice('success', `Custom skill "${name}" added to your profile.`);
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Failed to add custom skill.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteSkill = async (skillId: number) => {
    setBusyAction('skill');
    try {
      await authFetch(`/api/skills/${skillId}`, {
        method: 'DELETE',
      });
      await loadDashboard();
      showNotice('success', 'Skill removed from your inventory.');
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Failed to remove skill.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleLearningComplete = async (
    domainId: number,
    skillId: number,
    completed: boolean
  ) => {
    setBusyAction('learning');
    try {
      await authFetch('/api/learning/toggle', {
        method: 'POST',
        body: JSON.stringify({ domainId, skillId, completed }),
      });
      await loadDashboard();
      showNotice(
        'success',
        completed
          ? 'Marked roadmap topic complete.'
          : 'Unmarked roadmap topic.'
      );
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Failed to update milestone.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateReport = async (domainId: number) => {
    setBusyAction('report');
    try {
      await authFetch('/api/reports/generate', {
        method: 'POST',
        body: JSON.stringify({ domainId, location: selectedLocation }),
      });
      await loadDashboard();
      showNotice('success', 'Skill gap report snapshot saved to PostgreSQL.');
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Failed to generate report.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateProfile = async (payload: {
    fullName: string;
    university: string;
    department: string;
    degree: string;
    graduationYear: number;
    targetDomainId: number | null;
    location: string;
    bio: string;
  }) => {
    setBusyAction('profile');
    try {
      await authFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (payload.targetDomainId) {
        setSelectedDomainId(payload.targetDomainId);
      }
      if (payload.location) {
        setSelectedLocation(payload.location);
      }
      await loadDashboard();
      showNotice('success', 'Student profile updated.');
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Failed to save profile.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Initializing CareerLens workspace...
      </div>
    );
  }

  if (!user) {
    return (
      <LandingAuthView
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  const activeNavLabel =
    NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Dashboard';
  const activeDomainName =
    dashboard?.domainComparisons.find((d) => d.domainId === selectedDomainId)?.name ??
    'Data Analyst';

  const sharedProps = dashboard
    ? {
        data: dashboard,
        selectedDomainId,
        onSelectDomain: setSelectedDomainId,
        onNavigate: setActiveTab,
        onLoadSampleResume: handleLoadSampleResume,
        onUpsertSkill: handleUpsertSkill,
        onCreateCustomSkill: handleCreateCustomSkill,
        onDeleteSkill: handleDeleteSkill,
        onToggleLearningComplete: handleToggleLearningComplete,
        onGenerateReport: handleGenerateReport,
        onUpdateProfile: handleUpdateProfile,
        busyAction,
      }
    : null;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white lg:flex">
        <div>
          <div className="border-b border-slate-100 px-6 py-5">
            <span className="text-xl font-bold tracking-tight text-slate-900">
              Career<span className="text-blue-600">Lens</span>
            </span>
          </div>

          <nav className="space-y-1 px-3 py-4" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-blue-600' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-100 p-4">
          <div className="mb-3 px-2">
            <p className="truncate text-xs font-semibold text-slate-900">
              {dashboard?.student.fullName ?? user.displayName ?? 'Student'}
            </p>
            <p className="truncate text-[11px] text-slate-500">
              {dashboard?.student.degree ?? 'BCA'} · {selectedLocation}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col justify-between bg-white p-4">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <span className="text-lg font-bold text-slate-900">
                  Career<span className="text-blue-600">Lens</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded p-1 text-slate-500"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                        isActive
                          ? 'bg-blue-50 text-blue-700'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs text-slate-500">
                CareerLens / {activeDomainName} / {selectedLocation}
              </p>
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-900">
                {activeNavLabel}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('imports')}
              className="whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Import Profile Data
            </button>
          </div>
        </header>

        <main className="flex-1 p-6">
          <div className="mx-auto max-w-6xl space-y-5">
            {notice && (
              <div
                role="status"
                className={`rounded-lg border px-4 py-3 text-xs font-medium ${
                  notice.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {notice.text}
              </div>
            )}

            {loadingDashboard && !dashboard ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
                  />
                ))}
              </div>
            ) : dashboardError ? (
              <div className="rounded-xl border border-rose-200 bg-white p-6">
                <p className="text-sm font-semibold text-rose-700">
                  Unable to load CareerLens analytics
                </p>
                <p className="mt-1 text-xs text-slate-600">{dashboardError}</p>
                <button
                  type="button"
                  onClick={loadDashboard}
                  className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Retry
                </button>
              </div>
            ) : dashboard && sharedProps ? (
              <>
                {activeTab === 'overview' && <OverviewView {...sharedProps} />}
                {activeTab === 'profile' && <ProfileView {...sharedProps} />}
                {activeTab === 'imports' && (
                  <ImportsView
                    resumes={dashboard.resumes}
                    selectedDomainId={selectedDomainId}
                    onUploadResume={handleUploadResume}
                    onLoadSampleResume={handleLoadSampleResume}
                    onVerifyResume={handleVerifyResume}
                    onImportGitHub={handleImportGitHub}
                    onImportLinkedIn={handleImportLinkedIn}
                    busyAction={busyAction}
                  />
                )}
                {activeTab === 'skill-analysis' && (
                  <SkillAnalysisView {...sharedProps} />
                )}
                {activeTab === 'skill-gap' && <SkillGapView {...sharedProps} />}
                {activeTab === 'recommendations' && (
                  <LearningRoadmapView {...sharedProps} />
                )}
                {activeTab === 'job-market' && (
                  <JobMarketView
                    domains={dashboard.domainComparisons}
                    selectedDomainId={selectedDomainId}
                    onSelectDomain={setSelectedDomainId}
                    locations={dashboard.locations}
                    selectedLocation={selectedLocation}
                    onSelectLocation={setSelectedLocation}
                    studentSkills={dashboard.skills}
                    initialMarket={dashboard.targetMarket}
                    authFetch={authFetch}
                  />
                )}
                {activeTab === 'progress' && (
                  <ProgressHistoryView {...sharedProps} />
                )}
              </>
            ) : null}
          </div>
        </main>
      </div>
    </div>
  );
}
