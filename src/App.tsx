/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { FounderOpsProvider, useFounderOps } from './context/FounderOpsContext';
import { AppShell } from './components/AppShell';
import { NewDecisionDrawer } from './components/NewDecisionDrawer';
import { InteractionGlowSystem } from './components/InteractionGlowSystem';
import { PostSignInStampReveal } from './components/PostSignInStampReveal';
import { CommandCenterView } from './views/CommandCenterView';
import { PublicCustomerInterviewView } from './views/PublicCustomerInterviewView';

const DecisionWorkspaceView = React.lazy(async () => ({
  default: (await import('./views/DecisionWorkspaceView')).DecisionWorkspaceView,
}));

const ExperimentLabView = React.lazy(async () => ({
  default: (await import('./views/ExperimentLabView')).ExperimentLabView,
}));

const DecisionMonitorView = React.lazy(async () => ({
  default: (await import('./views/DecisionMonitorView')).DecisionMonitorView,
}));

function WorkspaceSignInGate() {
  const { loginWithPasscode } = useFounderOps();
  const [email, setEmail] = useState('aarav@dentalops.in');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await loginWithPasscode(email, passcode);
    if (!res.ok) {
      setError(res.error || 'Sign-in failed.');
    }
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-background text-text-primary flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-surface border border-border rounded-xl p-7 shadow-sm flex flex-col gap-5"
      >
        <div>
          <span className="font-mono text-[12px] font-semibold text-primary uppercase tracking-[0.06em]">
            FounderOps Workspace Auth
          </span>
          <h1 className="font-headline text-[28px] leading-[1.2] tracking-[-0.02em] font-bold text-text-primary mt-1.5">
            Sign in to workspace
          </h1>
          <p className="font-body text-[15px] leading-[1.55] text-text-secondary mt-1.5">
            Enter your workspace email and administrator passcode.
          </p>
        </div>

        <div>
          <label htmlFor="auth-email" className="block font-label text-[14px] font-medium text-text-primary mb-1.5">
            Workspace email
          </label>
          <input
            id="auth-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3.5 py-2.5 text-[15px] text-text-primary"
          />
        </div>

        <div>
          <label htmlFor="auth-passcode" className="block font-label text-[14px] font-medium text-text-primary mb-1.5">
            Passcode
          </label>
          <input
            id="auth-passcode"
            type="password"
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3.5 py-2.5 text-[15px] text-text-primary"
          />
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-critical-container text-on-critical-container text-[14px]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[44px] px-4 py-2.5 bg-primary-interaction hover:bg-primary disabled:opacity-60 text-on-primary-interaction rounded-lg font-label text-[15px] font-semibold"
        >
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}

function FounderOpsAppRouter() {
  const {
    activeScreen,
    authToken,
    authRequired,
    showSignInReveal,
    dismissSignInReveal,
    refreshFromBackend,
  } = useFounderOps();

  // Connect to authenticated SSE event stream with polling fallback on disconnect
  useEffect(() => {
    if (!authToken) return;

    let eventSource: EventSource | null = null;
    let pollTimer: number | null = null;

    const startPolling = () => {
      if (pollTimer !== null) return;
      pollTimer = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          refreshFromBackend();
        }
      }, 20000);
    };

    try {
      eventSource = new EventSource(`/api/v1/events?token=${encodeURIComponent(authToken)}`);
      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data && data.type && data.type !== 'CONNECTED') {
            refreshFromBackend();
          }
        } catch {
          // Ignore malformed SSE payloads
        }
      };
      eventSource.onerror = () => {
        startPolling();
      };
    } catch {
      startPolling();
    }

    return () => {
      if (eventSource) eventSource.close();
      if (pollTimer !== null) window.clearInterval(pollTimer);
    };
  }, [authToken, refreshFromBackend]);

  if (activeScreen === 'interview') {
    return <PublicCustomerInterviewView />;
  }

  if (authRequired && !authToken) {
    return <WorkspaceSignInGate />;
  }

  return (
    <>
      <AppShell>
        {activeScreen === 'overview' && <CommandCenterView />}
        <React.Suspense fallback={<main role="status" className="p-6 text-[15px]">Loading workspace…</main>}>
          {activeScreen === 'decisions' && <DecisionWorkspaceView />}
          {activeScreen === 'experiments' && <ExperimentLabView />}
          {activeScreen === 'monitor' && <DecisionMonitorView />}
        </React.Suspense>
        <NewDecisionDrawer />
      </AppShell>
      {showSignInReveal && activeScreen === 'overview' && (
        <PostSignInStampReveal onComplete={dismissSignInReveal} />
      )}
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <FounderOpsProvider>
        <InteractionGlowSystem />
        <FounderOpsAppRouter />
      </FounderOpsProvider>
    </MotionConfig>
  );
}
