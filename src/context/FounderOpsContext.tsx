import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AgentActivityItem,
  Decision,
  DecisionStatus,
  EvidenceAlert,
  EvidenceStatus,
  Experiment,
  ExtractedDecisionDraft,
  NewDecisionInput,
  ScreenView,
} from '../types';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  founderName: string;
  workspaceId: string;
  role: 'founder' | 'reviewer';
  demoMode: boolean;
}

interface FounderOpsContextValue {
  activeScreen: ScreenView;
  setActiveScreen: (screen: ScreenView) => void;
  selectedDecisionId: string;
  setSelectedDecisionId: (id: string) => void;
  selectedExperimentId: string;
  setSelectedExperimentId: (id: string) => void;
  activeInterviewToken: string;
  setActiveInterviewToken: (token: string) => void;
  isNewDecisionOpen: boolean;
  setIsNewDecisionOpen: (open: boolean) => void;
  decisions: Decision[];
  experiments: Experiment[];
  alerts: EvidenceAlert[];
  activity: AgentActivityItem[];
  lastSynced: string;
  isLoading: boolean;
  apiError: string | null;
  authToken: string | null;
  authUser: AuthenticatedUser | null;
  authRequired: boolean;
  showSignInReveal: boolean;
  dismissSignInReveal: () => void;
  getAuthHeaders: (extra?: Record<string, string>) => Record<string, string>;
  logout: () => Promise<void>;
  loginWithPasscode: (email: string, passcode: string, founderName?: string) => Promise<{ ok: boolean; error?: string }>;
  quickSignIn: () => Promise<{ ok: boolean; error?: string }>;
  refreshFromBackend: () => Promise<void>;
  navigateToDecision: (decisionId: string) => void;
  navigateToExperiment: (experimentId: string) => void;
  navigateToInterview: (token?: string) => void;
  reclassifyEvidence: (decisionId: string, evidenceId: string, newStatus: EvidenceStatus) => void;
  challengeEvidence: (decisionId: string, evidenceId: string, note: string) => void;
  toggleEvidenceAccepted: (decisionId: string, evidenceId: string) => void;
  applyFounderJudgment: (
    decisionId: string,
    actionType: 'approve' | 'defer' | 'revise' | 'reject' | 'override',
    payload?: { reason?: string; revisedBudget?: number; revisedTimeline?: string }
  ) => void;
  approveAndLaunchExperiment: (experimentId: string) => Promise<{ ok: boolean; shareUrl?: string; error?: string }>;
  createDecisionFromDraft: (input: NewDecisionInput, draft: ExtractedDecisionDraft) => string;
  resetDemoData: () => Promise<void>;
}

const FounderOpsContext = createContext<FounderOpsContextValue | null>(null);

function formatCurrentIST(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm} IST`;
}

function formatFullTimestamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm} IST`;
}

export function formatINR(amount: number): string {
  const safe = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  return '₹' + safe.toLocaleString('en-IN');
}

function parseINR(str: string): number {
  const sanitized = str.replace(/[^\d.,]/g, '').replace(/,/g, '');
  const parsed = Number(sanitized);
  if (!Number.isFinite(parsed) || sanitized.trim() === '') return 100000;
  return Math.max(0, Math.round(parsed));
}

function parseRouteFromPathname(pathname: string): { screen: ScreenView; interviewToken?: string } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean.startsWith('/i/')) {
    const token = decodeURIComponent(clean.slice(3)).trim();
    return { screen: 'interview', interviewToken: token || 'receptionist-audit' };
  }
  if (clean === '/decisions') return { screen: 'decisions' };
  if (clean === '/experiments') return { screen: 'experiments' };
  if (clean === '/monitor') return { screen: 'monitor' };
  return { screen: 'overview' };
}

function buildPathForScreen(screen: ScreenView, interviewToken?: string): string {
  if (screen === 'interview') {
    return `/i/${encodeURIComponent(interviewToken || 'receptionist-audit')}`;
  }
  if (screen === 'decisions') return '/decisions';
  if (screen === 'experiments') return '/experiments';
  if (screen === 'monitor') return '/monitor';
  return '/';
}

function makeIdempotencyKey(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export const FounderOpsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialRoute = useMemo(() => {
    if (typeof window === 'undefined') return { screen: 'overview' as ScreenView };
    return parseRouteFromPathname(window.location.pathname);
  }, []);

  const [activeScreen, setActiveScreenState] = useState<ScreenView>(initialRoute.screen);
  const [selectedDecisionId, setSelectedDecisionId] = useState<string>('DEC-01');
  const [selectedExperimentId, setSelectedExperimentId] = useState<string>('EXP-05');
  const [activeInterviewToken, setActiveInterviewToken] = useState<string>(
    initialRoute.interviewToken || 'receptionist-audit'
  );
  const [isNewDecisionOpen, setIsNewDecisionOpen] = useState<boolean>(false);

  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [activity, setActivity] = useState<AgentActivityItem[]>([]);
  const [lastSynced, setLastSynced] = useState<string>(formatCurrentIST());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [apiError, setApiError] = useState<string | null>(null);

  // In-memory only auth state (never persisted in localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthenticatedUser | null>(null);
  const [authRequired, setAuthRequired] = useState<boolean>(false);
  const [showSignInReveal, setShowSignInReveal] = useState<boolean>(false);
  const hasPlayedRevealRef = useRef<boolean>(false);
  const demoWorkspaceAvailableRef = useRef<boolean>(false);
  const authTokenRef = useRef<string | null>(null);
  const authUserRef = useRef<AuthenticatedUser | null>(null);

  const dismissSignInReveal = useCallback(() => {
    setShowSignInReveal(false);
  }, []);

  useEffect(() => {
    authTokenRef.current = authToken;
    authUserRef.current = authUser;
  }, [authToken, authUser]);

  const setActiveScreen = useCallback(
    (screen: ScreenView) => {
      setActiveScreenState(screen);
      if (typeof window !== 'undefined') {
        const nextPath = buildPathForScreen(screen, activeInterviewToken);
        if (window.location.pathname !== nextPath) {
          window.history.pushState({ screen }, '', nextPath);
        }
      }
    },
    [activeInterviewToken]
  );

  // Sync browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromPathname(window.location.pathname);
      setActiveScreenState(parsed.screen);
      if (parsed.interviewToken) {
        setActiveInterviewToken(parsed.interviewToken);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const getAuthHeaders = useCallback((extra?: Record<string, string>): Record<string, string> => {
    const headers: Record<string, string> = { ...(extra || {}) };
    const token = authTokenRef.current;
    const user = authUserRef.current;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (user?.workspaceId) {
      headers['X-Workspace-ID'] = user.workspaceId;
    }
    return headers;
  }, []);

  const refreshFromBackendWithToken = useCallback(async (token: string, workspaceId?: string) => {
    try {
      const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
      if (workspaceId) headers['X-Workspace-ID'] = workspaceId;

      const [decRes, expRes, audRes] = await Promise.all([
        fetch('/api/v1/decisions', { headers }),
        fetch('/api/v1/experiments', { headers }),
        fetch('/api/v1/audit', { headers }),
      ]);

      if (authTokenRef.current !== token) return;
      if (decRes.status === 401 || expRes.status === 401) {
        authTokenRef.current = null;
        authUserRef.current = null;
        setDecisions([]);
        setActivity([]);
        setExperiments([]);
        setIsNewDecisionOpen(false);
        hasPlayedRevealRef.current = false;
        setAuthToken(null);
        setAuthUser(null);
        setAuthRequired(true);
        setApiError('Session expired. Please sign in again.');
        return;
      }

      if (decRes.ok && expRes.ok) {
        const decs = await decRes.json();
        const exps = await expRes.json();
        const audits = audRes.ok ? await audRes.json() : [];

        if (authTokenRef.current !== token) return;
        if (Array.isArray(decs)) {
          setDecisions(decs);
          setSelectedDecisionId((cur) => (decs.some((d: Decision) => d.id === cur) ? cur : (decs[0]?.id ?? '')));
        }
        if (Array.isArray(exps)) {
          setExperiments(exps);
          setSelectedExperimentId((cur) => (exps.some((e: Experiment) => e.id === cur) ? cur : (exps[0]?.id ?? '')));
        }
        if (Array.isArray(audits)) {
          setActivity(
            audits.map((a: any, idx: number) => ({
              id: a.id ? `${a.id}-${idx}` : `ACT-${idx}-${Date.now()}`,
              title: a.action,
              meta: a.meta,
              timestamp: (a.timestamp || new Date().toISOString()).substring(11, 16) + ' IST',
            }))
          );
        }
        setLastSynced(formatCurrentIST());
        setApiError(null);
      }
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Network error connecting to backend.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshFromBackend = useCallback(async () => {
    const token = authTokenRef.current;
    if (!token) {
      setIsLoading(false);
      return;
    }
    await refreshFromBackendWithToken(token, authUserRef.current?.workspaceId);
  }, [refreshFromBackendWithToken]);

  // Bootstrap authentication session on mount
  useEffect(() => {
    let mounted = true;
    async function initAuth() {
      if (parseRouteFromPathname(window.location.pathname).screen === 'interview') {
        setIsLoading(false);
        setAuthRequired(true);
        return;
      }
      try {
        const statusRes = await fetch('/api/v1/auth/status');
        const statusData = statusRes.ok ? await statusRes.json() : { authRequired: false, demoWorkspaceAvailable: true };
        if (!mounted) return;
        demoWorkspaceAvailableRef.current = Boolean(statusData.demoWorkspaceAvailable);

        if (statusData.authRequired || new URLSearchParams(location.search).has('signin')) {
          setAuthRequired(true);
          setIsLoading(false);
          return;
        }

        const demoRes = await fetch('/api/v1/auth/demo-session', { method: 'POST' });
        if (!demoRes.ok) {
          setAuthRequired(true);
          setIsLoading(false);
          return;
        }
        const sessionData = await demoRes.json();
        if (!mounted) return;

        authTokenRef.current = sessionData.token;
        authUserRef.current = sessionData.user;
        setAuthToken(sessionData.token);
        setAuthUser(sessionData.user);
        setAuthRequired(false);
        await refreshFromBackendWithToken(sessionData.token, sessionData.user?.workspaceId);
      } catch (err: unknown) {
        if (mounted) {
          setApiError(err instanceof Error ? err.message : 'Unable to initialize workspace session.');
          setIsLoading(false);
        }
      }
    }
    initAuth();
    return () => {
      mounted = false;
    };
  }, [refreshFromBackendWithToken]);

  const logout = useCallback(async () => {
    try {
      const response = await fetch('/api/v1/auth/logout', { method: 'POST', headers: getAuthHeaders() });
      if (!response.ok && response.status !== 401) throw new Error();
      window.location.replace('/?signin');
    } catch {
      window.alert('Sign out failed. Please retry.');
    }
  }, [getAuthHeaders]);

  const loginWithPasscode = useCallback(
    async (email: string, passcode: string, founderName?: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch(founderName !== undefined ? '/api/v1/auth/register' : '/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(founderName !== undefined
            ? { email: email.trim(), founderName, password: passcode }
            : { email: email.trim(), passcode }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || 'Authentication failed.' };
        }
        authTokenRef.current = data.token;
        authUserRef.current = data.user;
        setIsLoading(true);
        if (!hasPlayedRevealRef.current) {
          hasPlayedRevealRef.current = true;
          setActiveScreenState('overview');
          if (typeof window !== 'undefined' && window.location.pathname !== '/') {
            window.history.replaceState({ screen: 'overview' }, '', '/');
          }
          setShowSignInReveal(true);
        }
        setAuthToken(data.token);
        setAuthUser(data.user);
        setAuthRequired(false);
        setApiError(null);
        await refreshFromBackendWithToken(data.token, data.user?.workspaceId);
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: err instanceof Error ? err.message : 'Network error during sign-in.' };
      }
    },
    [refreshFromBackendWithToken]
  );

  const quickSignIn = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      let res = await fetch(
        demoWorkspaceAvailableRef.current ? '/api/v1/auth/demo-session' : '/api/v1/auth/quick-session',
        { method: 'POST' }
      );
      if (res.status === 403 && demoWorkspaceAvailableRef.current) {
        demoWorkspaceAvailableRef.current = false;
        res = await fetch('/api/v1/auth/quick-session', { method: 'POST' });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token || !data.user) {
        return { ok: false, error: data.error || 'One-click sign-in failed.' };
      }
      authTokenRef.current = data.token;
      authUserRef.current = data.user;
      setIsLoading(true);
      if (!hasPlayedRevealRef.current) {
        hasPlayedRevealRef.current = true;
        setActiveScreenState('overview');
        if (typeof window !== 'undefined' && window.location.pathname !== '/') {
          window.history.replaceState({ screen: 'overview' }, '', '/');
        }
        setShowSignInReveal(true);
      }
      setAuthToken(data.token);
      setAuthUser(data.user);
      setAuthRequired(false);
      setApiError(null);
      await refreshFromBackendWithToken(data.token, data.user?.workspaceId);
      return { ok: true };
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : 'Network error during one-click sign-in.' };
    }
  }, [refreshFromBackendWithToken]);

  // Derive alerts strictly from authoritative backend decisions & evidence state
  const alerts = useMemo<EvidenceAlert[]>(() => {
    const derived: EvidenceAlert[] = [];
    for (const dec of decisions) {
      for (const ev of dec.evidence) {
        if (ev.status === 'WITHDRAWN') {
          derived.push({
            id: `ALT-W-${dec.id}-${ev.id}`,
            severity: 'critical',
            title: `${ev.title} withdrew evidence`,
            meta: `${ev.affects} · Affects ${dec.id} (${dec.status})`,
            timeAgo: ev.timestamp,
          });
        } else if (ev.status === 'DISPUTED') {
          derived.push({
            id: `ALT-D-${dec.id}-${ev.id}`,
            severity: 'warning',
            title: `${ev.title} disputed / challenged`,
            meta: `${ev.affects} · Review required on ${dec.id}`,
            timeAgo: ev.timestamp,
          });
        }
      }
      if (dec.status === 'PAUSED' && dec.dependentOn) {
        derived.push({
          id: `ALT-P-${dec.id}`,
          severity: 'warning',
          title: `${dec.id} paused by upstream regression`,
          meta: `Blocked by ${dec.dependentOn} · ${formatINR(dec.budget)} protected`,
          timeAgo: dec.lastUpdated,
        });
      }
    }
    if (derived.length === 0) {
      derived.push({
        id: 'ALT-STABLE',
        severity: 'success',
        title: 'All tracked commitments verified',
        meta: 'Zero active evidence regressions in workspace',
        timeAgo: lastSynced,
      });
    }
    return derived.slice(0, 6);
  }, [decisions, lastSynced]);

  const navigateToDecision = useCallback(
    (decisionId: string) => {
      setSelectedDecisionId(decisionId);
      setActiveScreen('decisions');
    },
    [setActiveScreen]
  );

  const navigateToExperiment = useCallback(
    (experimentId: string) => {
      setSelectedExperimentId(experimentId);
      setActiveScreen('experiments');
    },
    [setActiveScreen]
  );

  const navigateToInterview = useCallback((token?: string) => {
    const cleaned = token
      ? token.includes('/i/')
        ? token.split('/i/').pop() || ''
        : token
      : '';
    if (cleaned) {
      setActiveInterviewToken(cleaned);
    }
    setActiveScreenState('interview');
    if (typeof window !== 'undefined') {
      const nextPath = buildPathForScreen('interview', cleaned || activeInterviewToken);
      if (window.location.pathname !== nextPath) {
        window.history.pushState({ screen: 'interview' }, '', nextPath);
      }
    }
  }, [activeInterviewToken]);

  const reclassifyEvidence = useCallback(
    (decisionId: string, evidenceId: string, newStatus: EvidenceStatus) => {
      const targetDec = decisions.find((d) => d.id === decisionId);
      fetch(`/api/v1/decisions/${decisionId}/evidence/${evidenceId}/reclassify`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          newStatus,
          expectedVersionHash: targetDec?.versionHash,
        }),
      })
        .then(async (res) => {
          if (res.status === 409) {
            const data = await res.json();
            setApiError(data.error || 'Decision state changed since last read. Synced latest version.');
          } else if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            setApiError(data.error || 'Failed to reclassify evidence.');
          }
          await refreshFromBackend();
        })
        .catch(() => {
          setApiError('Network error reclassifying evidence.');
        });
    },
    [decisions, getAuthHeaders, refreshFromBackend]
  );

  const challengeEvidence = useCallback(
    (decisionId: string, evidenceId: string, note: string) => {
      const targetDec = decisions.find((d) => d.id === decisionId);
      fetch(`/api/v1/decisions/${decisionId}/evidence/${evidenceId}/challenge`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          note,
          expectedVersionHash: targetDec?.versionHash,
        }),
      })
        .then(async (res) => {
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            setApiError(data.error || 'Failed to record founder challenge.');
          }
          await refreshFromBackend();
        })
        .catch(() => {
          setApiError('Network error recording evidence challenge.');
        });
    },
    [decisions, getAuthHeaders, refreshFromBackend]
  );

  const toggleEvidenceAccepted = useCallback(
    (decisionId: string, evidenceId: string) => {
      const targetDec = decisions.find((d) => d.id === decisionId);
      const targetEv = targetDec?.evidence.find((e) => e.id === evidenceId);
      fetch(`/api/v1/decisions/${decisionId}/evidence/${evidenceId}/accept`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          accepted: targetEv ? !targetEv.accepted : undefined,
          expectedVersionHash: targetDec?.versionHash,
        }),
      })
        .then(async (res) => {
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            setApiError(data.error || 'Failed to update evidence acceptance.');
          }
          await refreshFromBackend();
        })
        .catch(() => {
          setApiError('Network error updating evidence acceptance.');
        });
    },
    [decisions, getAuthHeaders, refreshFromBackend]
  );

  const applyFounderJudgment = useCallback(
    (
      decisionId: string,
      actionType: 'approve' | 'defer' | 'revise' | 'reject' | 'override',
      payload?: { reason?: string; revisedBudget?: number; revisedTimeline?: string }
    ) => {
      const targetDec = decisions.find((d) => d.id === decisionId);
      fetch(`/api/v1/decisions/${decisionId}/judgment`, {
        method: 'POST',
        headers: getAuthHeaders({
          'Content-Type': 'application/json',
          'Idempotency-Key': makeIdempotencyKey(`jdg-${decisionId}-${actionType}`),
        }),
        body: JSON.stringify({
          actionType,
          reason: payload?.reason,
          revisedBudget: payload?.revisedBudget,
          revisedTimeline: payload?.revisedTimeline,
          expectedVersionHash: targetDec?.versionHash,
        }),
      })
        .then(async (res) => {
          if (res.status === 409) {
            const data = await res.json();
            setApiError(data.error || 'Stale approval rejected because decision state changed.');
          } else if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            setApiError(data.error || 'Failed to persist founder judgment.');
          }
          await refreshFromBackend();
        })
        .catch(() => {
          setApiError('Network error saving founder judgment.');
        });
    },
    [decisions, getAuthHeaders, refreshFromBackend]
  );

  const approveAndLaunchExperiment = useCallback(
    async (experimentId: string): Promise<{ ok: boolean; shareUrl?: string; error?: string }> => {
      try {
        const exp = experiments.find((e) => e.id === experimentId);
        const linkedDec = exp ? decisions.find((d) => d.id === exp.linkedDecisionId) : undefined;
        const snapshotVersion = linkedDec?.versionHash;
        if (!snapshotVersion) return { ok: false, error: 'Refresh the linked decision before launch.' };

        const res = await fetch(`/api/v1/experiments/${experimentId}/launch`, {
          method: 'POST',
          headers: getAuthHeaders({
            'Content-Type': 'application/json',
            'Idempotency-Key': makeIdempotencyKey(`launch-${experimentId}`),
          }),
          body: JSON.stringify({
            founderSignature: authUserRef.current?.founderName || 'Aarav Mehta',
            snapshotVersion,
            expectedDecisionVersionHash: linkedDec?.versionHash,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (res.status === 409) {
            await refreshFromBackend();
          }
          return { ok: false, error: data.error || 'Failed to launch experiment.' };
        }
        if (data.shareUrl) {
          if (data.interviewToken) {
            setActiveInterviewToken(data.interviewToken);
          }
          await refreshFromBackend();
          return { ok: true, shareUrl: data.shareUrl };
        }
        return { ok: false, error: 'Missing interview token in launch response.' };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Network error launching experiment.',
        };
      }
    },
    [decisions, experiments, getAuthHeaders, refreshFromBackend]
  );

  const createDecisionFromDraft = useCallback(
    (input: NewDecisionInput, draft: ExtractedDecisionDraft): string => {
      let maxNum = 0;
      for (const dec of decisions) {
        const match = /^DEC-(\d+)$/i.exec(dec.id);
        if (match) {
          const val = Number(match[1]);
          if (Number.isFinite(val) && val > maxNum) maxNum = val;
        }
      }
      const nextNum = Math.max(maxNum + 1, decisions.length + 1);
      const newId = `DEC-${String(nextNum).padStart(2, '0')}`;
      const ts = formatFullTimestamp();
      const budgetAmount = parseINR(input.budget);

      const newDecision: Decision = {
        id: newId,
        shortTitle: draft.shortTitle || input.action,
        fullTitle: input.action,
        subtitle: input.timeline || '30 days',
        status: 'NEEDS REVIEW' as DecisionStatus,
        budget: budgetAmount,
        timeline: input.timeline || '30 days',
        lastUpdated: ts,
        commitment: draft.commitmentSummary || input.expectedOutcome || input.action,
        nextActionLabel: 'Review evidence',
        nextActionTarget: 'decisions',
        acceptanceCriteria: draft.acceptanceCriteria.map((ac, idx) => ({
          id: `AC-${nextNum}${idx + 1}`,
          label: ac.statement,
          currentCount: 0,
          requiredCount: ac.requiredThreshold || 3,
          status: 'UNKNOWN',
          causalSummary: `AC-${nextNum}${idx + 1}: Requires ${ac.requiredThreshold || 3} ${ac.unitLabel} to validate.`,
        })),
        assumptions: draft.assumptions.map((asm, idx) => ({
          id: `ASM-${nextNum}${idx + 1}`,
          title: `ASM-${nextNum}${idx + 1}: ${asm.title}`,
          status: 'OPEN',
          detail: asm.rationale,
        })),
        missingInfo: {
          summary: draft.missingInfoPrompt,
        },
        evidence: [],
        consequencesSummary: `Proceeding commits ${formatINR(budgetAmount)} over ${input.timeline || '30 days'} before acceptance criteria are verified.`,
      };

      fetch('/api/v1/decisions', {
        method: 'POST',
        headers: getAuthHeaders({
          'Content-Type': 'application/json',
          'Idempotency-Key': makeIdempotencyKey(`create-${newId}`),
        }),
        body: JSON.stringify(newDecision),
      })
        .then(async (res) => {
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            setApiError(errData.error || 'Failed to persist new decision to backend.');
            return;
          }
          await refreshFromBackend();
        })
        .catch(() => setApiError('Failed to persist new decision to backend.'));

      setSelectedDecisionId(newId);
      return newId;
    },
    [decisions, getAuthHeaders, refreshFromBackend]
  );

  const resetDemoData = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/workspace/reset', {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        await refreshFromBackend();
      }
      setSelectedDecisionId('DEC-01');
      setSelectedExperimentId('EXP-05');
      setActiveInterviewToken('receptionist-audit');
      setActiveScreen('overview');
    } catch {
      setApiError('Unable to reset workspace data on server.');
    }
  }, [getAuthHeaders, refreshFromBackend, setActiveScreen]);

  return (
    <FounderOpsContext.Provider
      value={{
        activeScreen,
        setActiveScreen,
        selectedDecisionId,
        setSelectedDecisionId,
        selectedExperimentId,
        setSelectedExperimentId,
        activeInterviewToken,
        setActiveInterviewToken,
        isNewDecisionOpen,
        setIsNewDecisionOpen,
        decisions,
        experiments,
        alerts,
        activity,
        lastSynced,
        isLoading,
        apiError,
        authToken,
        authUser,
        authRequired,
        showSignInReveal,
        dismissSignInReveal,
        getAuthHeaders,
        loginWithPasscode,
        quickSignIn,
        logout,
        refreshFromBackend,
        navigateToDecision,
        navigateToExperiment,
        navigateToInterview,
        reclassifyEvidence,
        challengeEvidence,
        toggleEvidenceAccepted,
        applyFounderJudgment,
        approveAndLaunchExperiment,
        createDecisionFromDraft,
        resetDemoData,
      }}
    >
      {children}
    </FounderOpsContext.Provider>
  );
};

export function useFounderOps(): FounderOpsContextValue {
  const ctx = useContext(FounderOpsContext);
  if (!ctx) {
    throw new Error('useFounderOps must be used inside FounderOpsProvider');
  }
  return ctx;
}
