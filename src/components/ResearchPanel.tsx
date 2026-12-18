import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFounderOps } from '../context/FounderOpsContext';
import type { Study } from '../backend/agent';

type Runs = {
  jobs: { id: string; objective: string; status: string; stage: string; error?: string }[];
  studies: {
    study: Study;
    id: string;
    status: string;
    decisionId: string;
    decisionStatus: string;
    version: string;
    shareUrl: string;
    token?: string;
    renewable?: boolean;
    canAuthorize: boolean;
    responses: number;
    recommendation: string;
    delivery: string;
  }[];
};

export function ResearchPanel() {
  const {
    activeScreen,
    getAuthHeaders,
    refreshFromBackend,
    navigateToDecision,
    approveAndLaunchExperiment,
    authUser,
    decisions,
    experiments,
  } = useFounderOps();
  const [runs, setRuns] = useState<Runs>({ jobs: [], studies: [] });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [objective, setObjective] = useState('');
  const revision = useRef('');
  const sequence = useRef(0);
  const workspaceRevision = JSON.stringify([
    decisions.map((d) => d.versionHash),
    experiments.map((e) => [e.id, e.status, e.responsesCurrent]),
  ]);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    const response = await fetch('/api/v1/research', { headers: getAuthHeaders() });
    if (!response.ok) throw Error();
    const data: Runs = await response.json();
    if (request !== sequence.current) return;
    const next = data.studies.map((s) => s.version + s.status).join(',');
    if (next !== revision.current) {
      revision.current = next;
      await refreshFromBackend();
    }
    if (request === sequence.current) setRuns(data);
  }, [getAuthHeaders, refreshFromBackend]);
  const pending = runs.jobs.some((j) => ['PENDING', 'RUNNING'].includes(j.status));
  useEffect(() => {
    const update = () => load().catch(() => setError('Unable to refresh research.'));
    void update();
    if (pending || runs.studies.some((s) => s.status === 'RUNNING')) {
      const timer = setInterval(update, 5000);
      return () => clearInterval(timer);
    }
  }, [load, pending, activeScreen, workspaceRevision, runs.studies.some((s) => s.status === 'RUNNING')]);
  async function act(path: string, body: unknown = {}) {
    setError('');
    setBusy(true);
    try {
      if (path.startsWith('launch/')) {
        const result = await approveAndLaunchExperiment(path.slice(7));
        if (!result.ok) setError(result.error || 'Launch failed.');
      } else {
        const response = await fetch('/api/v1/research' + path, {
          method: 'POST',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(body),
        });
        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          setError(err.error || 'Action declined. Refresh the current study.');
        } else if (!path) setObjective('');
      }
      await load();
    } catch {
      setError('Unable to confirm action. Check the current study.');
    } finally {
      setBusy(false);
    }
  }
  const overview = activeScreen === 'overview';
  if (
    (!overview ||
      authUser?.demoMode ||
      authUser?.workspaceId === 'ws-judge' ||
      authUser?.email.endsWith('@guest.founderops.invalid')) &&
    !runs.studies.length
  )
    return null;
  const button =
    'rounded-lg border border-border px-3 py-1.5 font-semibold hover:bg-surface-secondary disabled:opacity-50';
  return (
    <section aria-label="Business research">
      <details className="mx-4 mt-2 rounded-xl border border-border bg-surface-secondary px-4 py-2 text-sm text-text-primary break-words">
        <summary className="cursor-pointer font-semibold">
          Market research ·{' '}
          {pending
            ? runs.jobs[0]?.stage
            : runs.studies[0]?.recommendation || runs.jobs[0]?.error || 'Start from an objective'}
        </summary>
        {overview && (
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void act('', { objective });
            }}
          >
            <label className="w-full" htmlFor="objective">
              Business objective · Use only public details for Gemini and web search
            </label>
            <input
              id="objective"
              className="flex-1 min-w-0 rounded-lg border border-border p-2 bg-transparent"
              required
              minLength={12}
              maxLength={600}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="Product, customer, location, budget and constraints"
            />
            <button className={button} disabled={busy || pending}>
              Start research
            </button>
          </form>
        )}
        {error && (
          <p role="alert" className="mt-2">
            {error}
          </p>
        )}
        {overview &&
          runs.jobs.map((j) => (
            <p key={j.id} className="mt-2">
              {j.objective} · {j.stage} · {j.status} {j.error}
              {['RUNNING', 'PENDING'].includes(j.status) && (
                <button disabled={busy} className={button} onClick={() => act('/' + j.id + '/cancel')}>
                  Cancel research
                </button>
              )}
            </p>
          ))}
        {runs.studies.map(
          ({
            study,
            id,
            status,
            decisionId,
            decisionStatus,
            version,
            shareUrl,
            token,
            renewable,
            canAuthorize,
            responses,
            recommendation,
            delivery,
          }) => (
            <article key={id} className="mt-3 space-y-2 border-t border-border py-3">
              <h3 className="font-semibold">{study.objective}</h3>
              <p>
                {decisionStatus} · {recommendation} · {responses} response(s)
              </p>
              <button className={button} onClick={() => navigateToDecision(decisionId)}>
                Review {decisionId}
              </button>
              {activeScreen === 'decisions' && (
                <>
                  <p>Hypothesis · {study.proposal.hypothesis}</p>
                  <p>Uncertainty · {study.uncertainty}</p>
                  <p>
                    {study.context.industry} · {study.context.geography} · Budget {study.context.budget} ·{' '}
                    {study.context.constraints}
                  </p>
                </>
              )}
              {['decisions', 'monitor'].includes(activeScreen) &&
                study.facts.map((f) => (
                  <div key={f.excerptHash}>
                    <a className="underline" href={f.url} target="_blank" rel="noopener noreferrer">
                      {f.organization} · {f.kind} · {f.retrieved.slice(0, 10)}
                    </a>
                    <blockquote>“{f.excerpt}”</blockquote>
                    <p>
                      Interpretation · {f.stance} · {f.relevance}
                    </p>
                  </div>
                ))}
              {activeScreen === 'experiments' && (
                <>
                  <p>Target · {study.context.profile}</p>
                  <p>
                    {study.proposal.question} · Target signal in one consented interview — {study.proposal.signal}
                  </p>
                  {study.drafts.map((d) => (
                    <div key={d.source + d.organization}>
                      <a className="underline" href={d.source} target="_blank" rel="noopener noreferrer">
                        {d.organization} · {d.channel || 'Contact unverified'}
                      </a>
                      <p>
                        Qualification ·{' '}
                        {
                          study.facts.find((f) => f.kind === 'prospect' && f.organization === d.organization)
                            ?.relevance
                        }
                      </p>
                      <p>
                        {d.body} {study.authorized && !renewable && shareUrl}
                      </p>
                    </div>
                  ))}
                  {(!token || renewable) && (
                    <button className={button} disabled={busy} onClick={() => act('launch/' + id)}>
                      Approve study and issue interview link
                    </button>
                  )}
                  {token && canAuthorize && !study.authorized && (
                    <button
                      className={button}
                      disabled={busy}
                      onClick={() => act('/' + id + '/authorize', { authorize: true, version, token })}
                    >
                      Authorize outreach drafts
                    </button>
                  )}
                  <p>
                    {study.authorized ? 'Authorized for this version' : 'No active authorization'} · Email delivery{' '}
                    {delivery} · No email integration. Nothing sent.
                  </p>
                </>
              )}
            </article>
          ),
        )}
      </details>
    </section>
  );
}
