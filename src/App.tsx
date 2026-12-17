/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { LogIn } from 'lucide-react';
import { FounderOpsProvider, useFounderOps } from './context/FounderOpsContext';
import { AppShell } from './components/AppShell';
import { NewDecisionDrawer } from './components/NewDecisionDrawer';
import { InteractionGlowSystem } from './components/InteractionGlowSystem';
import { PostSignInStampReveal } from './components/PostSignInStampReveal';
import { BrandLogo } from './components/BrandLogo';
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
  const { loginWithPasscode, quickSignIn } = useFounderOps();
  const [email, setEmail] = useState('');
  const [registering, setRegistering] = useState(false);
  const [name, setName] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await loginWithPasscode(email, passcode, registering ? name : undefined);
    if (!res.ok) {
      setError(res.error || 'Sign-in failed.');
    }
    setSubmitting(false);
  };

  const handleQuickSignIn = async () => {
    setSubmitting(true);
    setError(null);
    const res = await quickSignIn();
    if (!res.ok) {
      setError(res.error || 'One-click login failed.');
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
          <div className="flex items-center gap-2.5">
            <BrandLogo className="h-8 w-auto" />
            <span className="font-mono text-[12px] font-semibold text-primary uppercase tracking-[0.06em]">
              FounderOps Workspace Auth
            </span>
          </div>
          <h1 className="font-headline text-[28px] leading-[1.2] tracking-[-0.02em] font-bold text-text-primary mt-1.5">
            {registering ? 'Create your workspace' : 'Sign in to workspace'}
          </h1>
          <p className="font-body text-[15px] leading-[1.55] text-text-secondary mt-1.5">
            {registering ? 'Choose a password with at least 12 characters.' : 'Enter your email and password or workspace passcode.'}
          </p>
        </div>

        {registering && <label className="text-sm font-medium">
          Founder name
          <input required minLength={2} maxLength={80} autoComplete="name" value={name}
            onChange={e => setName(e.target.value)}
            className="mt-1.5 w-full min-h-[44px] rounded-lg border border-border bg-surface px-3.5" />
        </label>}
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
            {registering ? 'Password' : 'Password or passcode'}
          </label>
          <input
            id="auth-passcode"
            type="password"
            autoComplete={registering ? 'new-password' : 'current-password'}
            minLength={registering ? 12 : 4} maxLength={128}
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
          {submitting ? 'Please wait…' : registering ? 'Create workspace' : 'Sign in'}
        </button>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <button
            type="button"
            disabled={submitting}
            className="w-full sm:w-auto sm:flex-1 min-h-[44px] px-3.5 py-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary text-primary-interaction font-label text-[14px] font-medium transition-colors whitespace-nowrap"
            onClick={() => { setRegistering(!registering); setError(null); setPasscode(''); }}
          >
            {registering ? 'Already registered? Sign in' : 'Create a founder account'}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleQuickSignIn}
            className="w-full sm:w-auto shrink-0 min-h-[44px] px-3.5 py-2 rounded-lg border border-primary-interaction/30 bg-primary-container/60 hover:bg-primary-container text-primary font-label text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>One-click login</span>
          </button>
        </div>
      </form>
    </div>
  );
}

function FounderOpsAppRouter() {
  const {
    activeScreen, activeInterviewToken, decisions, setIsNewDecisionOpen, isLoading, apiError,
    authToken,
    authRequired,
    showSignInReveal,
    dismissSignInReveal,
    refreshFromBackend,
  } = useFounderOps();

  // Connect to authenticated SSE event stream with polling fallback on disconnect
  useEffect(() => {
    if (!authToken) return;

    const stream = new AbortController();
    let pollTimer: number | null = null;

    const startPolling = () => {
      if (pollTimer !== null) return;
      pollTimer = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          refreshFromBackend();
        }
      }, 20000);
    };

    // Use an authorization header so access tokens never appear in browser URLs.
    async function subscribe() {
      try {
        const response = await fetch('/api/v1/events', {
          headers: { Authorization: 'Bearer ' + authToken },
          signal: stream.signal,
        });
        if (!response.ok || !response.body) return;
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        let pending = '';
        while (!stream.signal.aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          const frames = (pending + value).split('\n\n');
          pending = frames.pop() ?? '';
          if (frames.some(frame => frame.startsWith('data: ') && JSON.parse(frame.slice(6)).type !== 'CONNECTED')) {
            void refreshFromBackend();
          }
        }
      } catch {
        // Fall back to scoped polling on network or stream errors.
      } finally {
        if (!stream.signal.aborted) {
          void refreshFromBackend();
          startPolling();
        }
      }
    }
    void subscribe();

    return () => {
      stream.abort();
      if (pollTimer !== null) window.clearInterval(pollTimer);
    };
  }, [authToken, refreshFromBackend]);

  if (activeScreen === 'interview') {
    return <PublicCustomerInterviewView key={activeInterviewToken} />;
  }

  if (!authToken && !authRequired && isLoading) return <main role="status">Loading workspace…</main>;
  if (!authToken) {
    return <WorkspaceSignInGate />;
  }

  return (
    <>
      <AppShell>
        {activeScreen === 'overview' && (decisions.length ? <CommandCenterView /> :
          <main className="mx-auto max-w-xl px-6 py-16 text-center">
            <h1 className="font-headline text-3xl font-bold">Command Center</h1>
            <p className="my-5 text-text-secondary">{apiError || (isLoading ? 'Loading workspace…' :
              'Start with one decision. Define what evidence would make it worth pursuing.')}</p>
            {!isLoading && !apiError && <button className="rounded-lg bg-primary-interaction text-on-primary-interaction px-5 py-3"
              onClick={() => setIsNewDecisionOpen(true)}>Create your first decision</button>}
          </main>)}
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
