import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  FlaskConical,
  GitFork,
  Loader2,
  Plus,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { formatINR, useFounderOps } from '../context/FounderOpsContext';
import { DecisionStatusBadge } from '../components/StatusBadge';
import { EvidenceStatus } from '../types';

type LeftWorkspaceTab = 'assessment' | 'review';
type MobileWorkspacePane = 'assessment' | 'evidence' | 'review';

function matchesCriterionToken(affects: string | undefined, criterionId: string): boolean {
  if (!affects || !criterionId) return false;
  return affects
    .split(/[\s,;|/]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .includes(criterionId);
}

export const DecisionWorkspaceView: React.FC = () => {
  const {
    decisions,
    selectedDecisionId,
    setSelectedDecisionId,
    setActiveScreen,
    navigateToExperiment,
    reclassifyEvidence,
    challengeEvidence,
    toggleEvidenceAccepted,
    applyFounderJudgment,
    authToken,
    getAuthHeaders,
    refreshFromBackend,
    apiError,
  } = useFounderOps();

  const prefersReduced = useReducedMotion();
  const [leftTab, setLeftTab] = useState<LeftWorkspaceTab>('assessment');
  const [mobilePane, setMobilePane] = useState<MobileWorkspacePane>('assessment');
  const [selectedCriterionId, setSelectedCriterionId] = useState<string | null>(null);
  const [highlightedCriterionFilter, setHighlightedCriterionFilter] = useState<string | null>(null);
  const [showOverrideBox, setShowOverrideBox] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [showReviseBox, setShowReviseBox] = useState(false);
  const [reviseBudget, setReviseBudget] = useState('');
  const [reviseTimeline, setReviseTimeline] = useState('');
  const [challengeTargetId, setChallengeTargetId] = useState<string | null>(null);
  const [challengeNote, setChallengeNote] = useState('');
  const [reclassifyOpenId, setReclassifyOpenId] = useState<string | null>(null);

  const [disagreements, setDisagreements] = useState<
    Array<{
      decisionId: string;
      decisionTitle: string;
      decisionBudget: number;
      decisionVersionHash: string;
      evidenceId: string;
      evidenceTitle: string;
      evidenceStatus: string;
      severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
      disagreementReason: string;
    }>
  >([]);
  const [disagreementReason, setDisagreementReason] = useState<Record<string, string>>({});
  const [disagreementBusyId, setDisagreementBusyId] = useState<string | null>(null);

  const [falsificationReport, setFalsificationReport] = useState<{
    decisionId: string;
    totalExposedBudget: number;
    singlePointOfFailureEvidence: Array<{
      evidenceId: string;
      criterionId: string;
      impactSummary: string;
      cascadingBudgetAtRisk: number;
    }>;
    adversarialTests: Array<{
      assumptionId: string;
      assumptionTitle: string;
      currentStatus: string;
      falsificationCondition: string;
      adversarialProbeQuestion: string;
    }>;
  } | null>(null);
  const [falsificationLoading, setFalsificationLoading] = useState(false);

  const [whatIfResult, setWhatIfResult] = useState<{
    persistedStateMutated: boolean;
    deltaBudgetAtRisk: number;
    simulatedAffectedDecisions: string[];
    preservedUnaffectedDecisions: string[];
  } | null>(null);
  const [whatIfLoading, setWhatIfLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showAddEvidence, setShowAddEvidence] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evExcerpt, setEvExcerpt] = useState('');
  const [evSourceContent, setEvSourceContent] = useState('');
  const [evSourceUrl, setEvSourceUrl] = useState('');
  const [evSourceLabel, setEvSourceLabel] = useState('');
  const [evAffects, setEvAffects] = useState('');
  const [evSubmitting, setEvSubmitting] = useState(false);
  const [evError, setEvError] = useState<string | null>(null);
  const [evNotice, setEvNotice] = useState<string | null>(null);
  const [isXlDesktop, setIsXlDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1280px)').matches
      : true
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 1280px)');
    const update = () => setIsXlDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const selectedDecision = decisions.find((d) => d.id === selectedDecisionId) ?? decisions[0];

  useEffect(() => {
    setSelectedCriterionId(null);
    setHighlightedCriterionFilter(null);
    setShowOverrideBox(false);
    setShowReviseBox(false);
    setChallengeTargetId(null);
    setReclassifyOpenId(null);
    setFalsificationReport(null);
    setWhatIfResult(null);
    setActionError(null);
    setShowAddEvidence(false);
    setEvError(null);
    setEvNotice(null);
    const defaultCrit =
      selectedDecision?.acceptanceCriteria.find((c) => c.status === 'FAIL')?.id ??
      selectedDecision?.acceptanceCriteria[0]?.id ??
      '';
    setEvAffects(defaultCrit);
  }, [selectedDecision?.id]);

  useEffect(() => {
    if (!authToken) return;
    let active = true;
    const loadDisagreements = async () => {
      try {
        const res = await fetch('/api/v1/disagreements', {
          headers: getAuthHeaders(),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data.items)) {
          setDisagreements(data.items);
        }
      } catch {
        // Non-fatal background sync
      }
    };
    void loadDisagreements();
    return () => {
      active = false;
    };
  }, [decisions, authToken, getAuthHeaders]);

  if (!selectedDecision) {
    return (
      <main className="flex-1 p-6 max-w-4xl mx-auto">
        <h1 className="font-headline text-[28px] lg:text-[31px] font-bold text-text-primary mb-4">
          Decision Workspace
        </h1>
        <div className="bg-surface border border-border rounded-xl p-8 text-center">
          <h2 className="font-headline text-[19px] font-semibold text-text-primary">
            No commitments in this workspace yet
          </h2>
          <p className="font-body text-[15px] text-text-secondary mt-1.5">
            Use New decision in the top bar to extract assumptions and deterministic acceptance rules.
          </p>
        </div>
      </main>
    );
  }

  const handleResolveDisagreement = async (
    decisionId: string,
    evidenceId: string,
    versionHash: string,
    resolution: 'CONFIRM_SUPPORTING' | 'CONFIRM_CONTRADICTORY' | 'KEEP_AMBIGUOUS'
  ) => {
    const key = `${decisionId}:${evidenceId}`;
    const reason = (disagreementReason[key] || '').trim();
    if (!reason) return;
    setDisagreementBusyId(key);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/v1/disagreements/${encodeURIComponent(decisionId)}/${encodeURIComponent(evidenceId)}/resolve`,
        {
          method: 'POST',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ resolution, reason, expectedVersionHash: versionHash }),
        }
      );
      if (res.ok) {
        setDisagreementReason((prev) => ({ ...prev, [key]: '' }));
        await refreshFromBackend();
      } else {
        const errData = await res.json().catch(() => ({}));
        setActionError(errData.error || 'Failed to resolve disagreement item.');
        if (res.status === 409) await refreshFromBackend();
      }
    } catch {
      setActionError('Network error resolving disagreement item.');
    } finally {
      setDisagreementBusyId(null);
    }
  };

  const handleRunFalsification = async () => {
    setFalsificationLoading(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/v1/decisions/${encodeURIComponent(selectedDecision.id)}/falsify`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      });
      if (res.ok) {
        const data = await res.json();
        setFalsificationReport(data);
      } else {
        const errData = await res.json().catch(() => ({}));
        setActionError(errData.error || 'Failed to run adversarial falsification audit.');
      }
    } catch {
      setActionError('Network error running adversarial falsification audit.');
    } finally {
      setFalsificationLoading(false);
    }
  };

  const handleSimulateImpact = async () => {
    const targetEv =
      selectedDecision.evidence.find((e) => e.status === 'VERIFIED') ??
      selectedDecision.evidence[0];
    if (!targetEv) return;
    setWhatIfLoading(true);
    setActionError(null);
    try {
      const res = await fetch('/api/v1/monitor/simulate', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          mutations: [
            {
              targetType: 'EVIDENCE',
              decisionId: selectedDecision.id,
              targetId: targetEv.id,
              simulatedStatus: 'WITHDRAWN',
            },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setWhatIfResult({
          persistedStateMutated: Boolean(data.persistedStateMutated),
          deltaBudgetAtRisk: Number(data.deltaBudgetAtRisk ?? 0),
          simulatedAffectedDecisions: data.simulatedAffectedDecisions ?? [],
          preservedUnaffectedDecisions: data.preservedUnaffectedDecisions ?? [],
        });
      } else {
        const errData = await res.json().catch(() => ({}));
        setActionError(errData.error || 'Failed to simulate what-if impact.');
      }
    } catch {
      setActionError('Network error running what-if simulation.');
    } finally {
      setWhatIfLoading(false);
    }
  };

  const passCount = selectedDecision.acceptanceCriteria.filter((c) => c.status === 'PASS').length;
  const failCount = selectedDecision.acceptanceCriteria.filter((c) => c.status === 'FAIL').length;
  const reviewCount = selectedDecision.acceptanceCriteria.filter(
    (c) => c.status === 'REVIEW' || c.status === 'UNKNOWN'
  ).length;
  const totalCriteria = Math.max(selectedDecision.acceptanceCriteria.length, 1);

  const selectedCriterion = selectedCriterionId
    ? selectedDecision.acceptanceCriteria.find((c) => c.id === selectedCriterionId) ?? null
    : null;

  const matchingEvidenceForSelectedCriterion = selectedCriterion
    ? selectedDecision.evidence.filter((ev) => matchesCriterionToken(ev.affects, selectedCriterion.id))
    : [];

  const handleSelectCriterion = (criterionId: string) => {
    setSelectedCriterionId((cur) => {
      const next = cur === criterionId ? null : criterionId;
      setHighlightedCriterionFilter(next);
      return next;
    });
  };

  const handleTraceToEvidence = (criterionId: string) => {
    setHighlightedCriterionFilter(criterionId);
    setMobilePane('evidence');
  };

  const handleConfirmOverride = () => {
    if (!overrideReason.trim()) return;
    applyFounderJudgment(selectedDecision.id, 'override', { reason: overrideReason.trim() });
    setShowOverrideBox(false);
    setOverrideReason('');
  };

  const handleConfirmRevise = () => {
    const sanitizedBudget = reviseBudget.replace(/[^\d.,]/g, '').replace(/,/g, '');
    const parsedBudget = Math.round(Number(sanitizedBudget));
    applyFounderJudgment(selectedDecision.id, 'revise', {
      revisedBudget: sanitizedBudget && Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : undefined,
      revisedTimeline: reviseTimeline.trim() || undefined,
      reason: `Revised scope: ${reviseBudget || formatINR(selectedDecision.budget)} / ${
        reviseTimeline || selectedDecision.timeline
      }`,
    });
    setShowReviseBox(false);
    setReviseBudget('');
    setReviseTimeline('');
  };

  const handleSubmitChallenge = (evidenceId: string) => {
    if (!challengeNote.trim()) return;
    challengeEvidence(selectedDecision.id, evidenceId, challengeNote.trim());
    setChallengeTargetId(null);
    setChallengeNote('');
  };

  const handleIngestEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDecision) return;
    const targetCriterion =
      evAffects.trim() ||
      selectedDecision.acceptanceCriteria[0]?.id ||
      'AC-01';
    if (!evSourceContent.trim() && !evSourceUrl.trim()) {
      setEvError('Provide source transcript text or a public HTTPS source URL for provenance verification.');
      return;
    }
    setEvSubmitting(true);
    setEvError(null);
    setEvNotice(null);
    try {
      const payload: Record<string, unknown> = {
        title: evTitle.trim(),
        excerpt: evExcerpt.trim(),
        affects: targetCriterion,
      };
      if (evSourceContent.trim()) payload.sourceContent = evSourceContent.trim();
      if (evSourceUrl.trim()) payload.sourceUrl = evSourceUrl.trim();
      if (evSourceLabel.trim()) payload.sourceLabel = evSourceLabel.trim();

      const res = await fetch(`/api/v1/decisions/${encodeURIComponent(selectedDecision.id)}/evidence`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEvError(data.error || 'Failed to verify and ingest evidence.');
        return;
      }
      setEvTitle('');
      setEvExcerpt('');
      setEvSourceContent('');
      setEvSourceUrl('');
      setEvSourceLabel('');
      setShowAddEvidence(false);
      setEvNotice(
        data.routedToDisagreementQueue
          ? `Added ${data.evidenceId} as DISPUTED (${data.classification?.classification || 'REVIEW'}) and queued for founder review.`
          : `Verified ${data.evidenceId} against source offsets [${data.provenance?.startOffset ?? 0}..${data.provenance?.endOffset ?? 0}].`
      );
      await refreshFromBackend();
    } catch {
      setEvError('Network error while verifying evidence.');
    } finally {
      setEvSubmitting(false);
    }
  };

  const decompositionStages = [
    {
      step: '01',
      label: 'Commitment',
      detail: `${formatINR(selectedDecision.budget)} · ${selectedDecision.timeline}`,
      done: Boolean(selectedDecision.commitment),
      accent: 'border-t-primary',
      badge: 'text-primary',
    },
    {
      step: '02',
      label: 'Assumptions',
      detail: `${selectedDecision.assumptions.length} falsifiable extracted`,
      done: selectedDecision.assumptions.length > 0,
      accent: selectedDecision.assumptions.some((a) => a.status === 'AT RISK')
        ? 'border-t-critical'
        : 'border-t-primary',
      badge: selectedDecision.assumptions.some((a) => a.status === 'AT RISK')
        ? 'text-critical'
        : 'text-primary',
    },
    {
      step: '03',
      label: 'Deterministic Rules',
      detail: `${passCount}/${selectedDecision.acceptanceCriteria.length} PASS${
        failCount > 0 ? ` · ${failCount} FAIL` : ''
      }`,
      done:
        failCount === 0 &&
        passCount === selectedDecision.acceptanceCriteria.length &&
        passCount > 0,
      accent:
        failCount > 0
          ? 'border-t-critical'
          : passCount === selectedDecision.acceptanceCriteria.length && passCount > 0
            ? 'border-t-success'
            : 'border-t-warning',
      badge:
        failCount > 0
          ? 'text-critical'
          : passCount === selectedDecision.acceptanceCriteria.length && passCount > 0
            ? 'text-success'
            : 'text-warning',
    },
  ];

  // Source-Linked Verbatim Evidence Stream
  const renderEvidencePane = () => (
    <section
      aria-label="Source-linked customer evidence"
      className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-border">
        <div>
          <span className="font-mono text-[12px] font-semibold tracking-[0.04em] text-primary uppercase block">
            Source-Linked Evidence ({selectedDecision.evidence.length})
          </span>
          <h3 className="font-headline text-[19px] font-semibold text-text-primary mt-0.5">
            Verbatim quotes &amp; provenance
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {highlightedCriterionFilter && (
            <button
              type="button"
              onClick={() => {
                setHighlightedCriterionFilter(null);
                setSelectedCriterionId(null);
              }}
              className="font-label text-[14px] font-semibold text-primary underline shrink-0"
            >
              Showing all ({selectedDecision.evidence.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowAddEvidence((open) => !open);
              setEvError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg border border-border bg-surface hover:bg-surface-secondary font-label text-[14px] font-medium text-text-primary transition-colors"
          >
            {showAddEvidence ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Cancel</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 text-primary-interaction" aria-hidden="true" />
                <span>Add evidence</span>
              </>
            )}
          </button>
        </div>
      </div>

      {evNotice && (
        <div role="status" className="px-3.5 py-2.5 rounded-lg bg-success-container text-on-success-container text-[14px] font-medium">
          {evNotice}
        </div>
      )}

      {showAddEvidence && (
        <form
          onSubmit={handleIngestEvidence}
          className="p-4 rounded-xl bg-surface-secondary/50 border border-border flex flex-col gap-3.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ev-title" className="block font-label text-[13px] font-medium text-text-primary mb-1">
                Evidence title
              </label>
              <input
                id="ev-title"
                type="text"
                required
                minLength={2}
                maxLength={200}
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="e.g., Customer discovery call #4"
                className="w-full min-h-[40px] rounded-lg border border-border bg-surface px-3 py-1.5 text-[14px] text-text-primary"
              />
            </div>
            <div>
              <label htmlFor="ev-affects" className="block font-label text-[13px] font-medium text-text-primary mb-1">
                Target acceptance rule
              </label>
              {selectedDecision.acceptanceCriteria.length > 0 ? (
                <select
                  id="ev-affects"
                  value={evAffects}
                  onChange={(e) => setEvAffects(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-border bg-surface px-3 py-1.5 text-[14px] text-text-primary"
                >
                  {selectedDecision.acceptanceCriteria.map((ac) => (
                    <option key={ac.id} value={ac.id}>
                      {ac.id} · {ac.label.slice(0, 48)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="ev-affects"
                  type="text"
                  required
                  value={evAffects}
                  onChange={(e) => setEvAffects(e.target.value)}
                  placeholder="AC-01"
                  className="w-full min-h-[40px] rounded-lg border border-border bg-surface px-3 py-1.5 text-[14px] text-text-primary"
                />
              )}
            </div>
          </div>

          <div>
            <label htmlFor="ev-source-content" className="block font-label text-[13px] font-medium text-text-primary mb-1">
              Source transcript / document text
            </label>
            <textarea
              id="ev-source-content"
              rows={3}
              value={evSourceContent}
              onChange={(e) => setEvSourceContent(e.target.value)}
              placeholder="Paste the email, interview transcript, or call note containing the exact quote..."
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-text-primary"
            />
          </div>

          <div>
            <label htmlFor="ev-excerpt" className="block font-label text-[13px] font-medium text-text-primary mb-1">
              Verbatim quote / excerpt
            </label>
            <textarea
              id="ev-excerpt"
              required
              minLength={8}
              rows={2}
              value={evExcerpt}
              onChange={(e) => setEvExcerpt(e.target.value)}
              placeholder="Exact substring present inside the source text or URL above..."
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[14px] text-text-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ev-source-url" className="block font-label text-[13px] font-medium text-text-primary mb-1">
                Source URL (optional if text pasted)
              </label>
              <input
                id="ev-source-url"
                type="url"
                value={evSourceUrl}
                onChange={(e) => setEvSourceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[40px] rounded-lg border border-border bg-surface px-3 py-1.5 text-[14px] text-text-primary"
              />
            </div>
            <div>
              <label htmlFor="ev-source-label" className="block font-label text-[13px] font-medium text-text-primary mb-1">
                Source label (optional)
              </label>
              <input
                id="ev-source-label"
                type="text"
                maxLength={300}
                value={evSourceLabel}
                onChange={(e) => setEvSourceLabel(e.target.value)}
                placeholder="e.g., Founder interview recording"
                className="w-full min-h-[40px] rounded-lg border border-border bg-surface px-3 py-1.5 text-[14px] text-text-primary"
              />
            </div>
          </div>

          {evError && (
            <div role="alert" className="p-3 rounded-lg bg-critical-container text-on-critical-container text-[13px]">
              {evError}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAddEvidence(false);
                setEvError(null);
              }}
              className="px-3.5 py-2 min-h-[40px] rounded-lg border border-border bg-surface hover:bg-surface-hover font-label text-[14px] font-medium text-text-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={evSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] bg-primary-interaction hover:bg-primary disabled:opacity-60 text-on-primary-interaction rounded-lg font-label text-[14px] font-semibold"
            >
              {evSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>Verify &amp; add evidence</span>
            </button>
          </div>
        </form>
      )}

      {highlightedCriterionFilter && (
        <div className="px-3.5 py-2.5 rounded-lg bg-primary-container/70 border border-primary/25 flex items-center justify-between gap-2">
          <span className="font-mono text-[12px] text-on-primary-container font-medium">
            Spotlighting excerpts mapped to {highlightedCriterionFilter}
          </span>
          <button
            type="button"
            onClick={() => setHighlightedCriterionFilter(null)}
            className="font-label text-[14px] font-semibold text-primary hover:underline shrink-0"
          >
            Clear
          </button>
        </div>
      )}

      {selectedDecision.evidence.length === 0 ? (
        <div className="p-6 text-center bg-surface-secondary/45 rounded-lg border border-border flex flex-col items-center gap-2.5">
          <p className="font-headline text-[18px] font-semibold text-text-primary">
            No customer evidence recorded yet
          </p>
          <p className="font-body text-[15px] text-text-secondary max-w-sm">
            Approve and run a validation experiment or add verified interview notes manually.
          </p>
          {!showAddEvidence && (
            <button
              type="button"
              onClick={() => setShowAddEvidence(true)}
              className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[14px] font-semibold"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add verified evidence</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-border">
          {selectedDecision.evidence.map((ev) => {
            const isWithdrawn = ev.status === 'WITHDRAWN';
            const isDisputed = ev.status === 'DISPUTED';
            const isHighlighted =
              highlightedCriterionFilter !== null &&
              matchesCriterionToken(ev.affects, highlightedCriterionFilter);

            return (
              <article
                key={ev.id}
                className={`py-4 first:pt-1 last:pb-1 flex flex-col gap-3 rounded-lg transition-colors ${
                  isHighlighted ? 'bg-primary-container/25 px-3 -mx-3' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[12px] font-semibold ${
                        isWithdrawn
                          ? 'bg-critical-container text-on-critical-container'
                          : isDisputed
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-success-container text-on-success-container'
                      }`}
                    >
                      {ev.status}
                    </span>
                    <span className="font-title text-[15px] font-semibold text-text-primary truncate">
                      {ev.title}
                    </span>
                  </div>
                  <span className="font-mono text-[12px] text-text-muted tabular-nums break-words">
                    {ev.affects} · {ev.timestamp}
                  </span>
                </div>

                {/* Exact highlighted source quotation */}
                <blockquote className="p-3.5 bg-surface-secondary/65 border border-border rounded-lg text-[15px] leading-[1.6] text-text-primary">
                  <mark
                    className={`rounded px-1.5 py-0.5 transition-colors ${
                      isHighlighted
                        ? isWithdrawn
                          ? 'bg-critical-container text-on-critical-container'
                          : 'bg-primary-container text-on-primary-container'
                        : isWithdrawn
                          ? 'bg-critical-container/60 text-text-primary'
                          : 'bg-warning-container/45 text-text-primary'
                    }`}
                  >
                    {ev.quote}
                  </mark>
                </blockquote>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="font-body text-text-secondary truncate">{ev.source}</span>
                  {ev.versionHash && (
                    <code className="font-mono text-[12px] text-text-muted">
                      sha256:{ev.versionHash.substring(0, 12)}
                    </code>
                  )}
                </div>

                {ev.challengeNote && (
                  <div className="px-3.5 py-2.5 rounded-md bg-warning-container/60 border border-warning/25 text-on-warning-container text-[14px]">
                    <strong>Challenge note:</strong> {ev.challengeNote}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setReclassifyOpenId((cur) => (cur === ev.id ? null : ev.id))
                    }
                    className="px-3 py-1.5 border border-border rounded-lg bg-surface hover:bg-surface-hover text-[14px] font-medium text-text-secondary hover:text-text-primary"
                  >
                    Reclassify
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setChallengeTargetId((cur) => (cur === ev.id ? null : ev.id))
                    }
                    className="px-3 py-1.5 border border-border rounded-lg bg-surface hover:bg-surface-hover text-[14px] font-medium text-text-secondary hover:text-text-primary"
                  >
                    Challenge
                  </button>
                  <button
                    type="button"
                    disabled={isWithdrawn}
                    title={isWithdrawn ? 'Withdrawn evidence cannot be marked accepted' : undefined}
                    onClick={() => toggleEvidenceAccepted(selectedDecision.id, ev.id)}
                    className={`px-3 py-1.5 border border-border rounded-lg text-[14px] font-medium disabled:opacity-50 disabled:cursor-not-allowed ${
                      ev.accepted
                        ? 'bg-success-container/60 text-on-success-container border-success/30'
                        : 'bg-surface text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {ev.accepted ? 'Accepted' : 'Mark accepted'}
                  </button>
                </div>

                {reclassifyOpenId === ev.id && (
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <span className="text-[12px] font-medium text-text-secondary">Set status:</span>
                    {(['VERIFIED', 'WITHDRAWN', 'DISPUTED'] as EvidenceStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          reclassifyEvidence(selectedDecision.id, ev.id, st);
                          setReclassifyOpenId(null);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[12px] font-mono font-semibold border ${
                          ev.status === st
                            ? 'bg-primary-container text-on-primary-container border-primary/30'
                            : 'bg-surface hover:bg-surface-secondary text-text-primary border-border'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}

                {challengeTargetId === ev.id && (
                  <div className="pt-2 flex flex-col gap-2">
                    <label
                      htmlFor={`challenge-${ev.id}`}
                      className="text-[14px] font-medium text-text-primary"
                    >
                      Record challenge or contradiction
                    </label>
                    <div className="flex gap-2">
                      <input
                        id={`challenge-${ev.id}`}
                        type="text"
                        value={challengeNote}
                        onChange={(e) => setChallengeNote(e.target.value)}
                        placeholder="Why does this evidence need verification?"
                        className="flex-1 rounded-lg border border-border px-3 py-2 text-[15px] text-text-primary bg-surface"
                      />
                      <button
                        type="button"
                        onClick={() => handleSubmitChallenge(ev.id)}
                        className="px-3.5 py-2 bg-primary-interaction text-on-primary-interaction rounded-lg text-[14px] font-medium"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );

  const renderAssessmentSection = () => (
    <div className="flex flex-col gap-5">
      <div className="bg-surface border border-border rounded-xl p-5">
        <h3 className="font-headline text-[18px] font-semibold text-text-primary mb-2">
          Original commitment
        </h3>
        <p className="font-body text-[15px] leading-[1.6] text-text-secondary max-w-prose">
          {selectedDecision.commitment}
        </p>
      </div>

      <div className="bg-surface border border-border rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div>
            <h3 className="font-headline text-[18px] font-semibold text-text-primary">
              Acceptance criteria (Deterministic)
            </h3>
            <p className="font-body text-[15px] text-text-secondary mt-0.5">
              Select any rule to spotlight its exact source excerpts in the evidence pane.
            </p>
          </div>
          <span
            className={`font-mono text-[12px] font-semibold tabular-nums ${
              failCount > 0 ? 'text-critical' : 'text-success'
            }`}
          >
            {passCount} PASS
            {failCount > 0 ? ` · ${failCount} FAIL` : ''}
            {reviewCount > 0 ? ` · ${reviewCount} REVIEW` : ''}
          </span>
        </div>

        <ul className="divide-y divide-border">
          {selectedDecision.acceptanceCriteria.map((ac, idx) => {
            const isCriterionSelected = selectedCriterionId === ac.id;
            const pct = Math.min(
              100,
              Math.round((ac.currentCount / Math.max(ac.requiredCount, 1)) * 100)
            );
            return (
              <li
                key={ac.id}
                className={`py-3.5 px-3 -mx-3 rounded-lg transition-colors ${
                  isCriterionSelected ? 'bg-primary-container/45' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSelectCriterion(ac.id)}
                    className={`text-left text-[15px] font-medium text-text-primary transition-colors duration-150 ${
                      ac.status === 'FAIL'
                        ? 'hover:text-critical'
                        : 'hover:text-primary-interaction'
                    }`}
                  >
                    <span className="font-mono text-[12px] font-semibold text-text-secondary mr-2">
                      {ac.id}
                    </span>
                    {ac.label}
                  </button>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded font-mono text-[12px] font-semibold shrink-0 tabular-nums ${
                      ac.status === 'PASS'
                        ? 'bg-success-container text-on-success-container'
                        : ac.status === 'FAIL'
                          ? 'bg-critical-container text-on-critical-container'
                          : ac.status === 'REVIEW'
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-surface-secondary text-text-secondary'
                    }`}
                  >
                    {ac.currentCount}/{ac.requiredCount} · {ac.status}
                  </span>
                </div>
                <div className="mt-2.5 w-full h-2 bg-surface-secondary rounded-full overflow-hidden">
                  <motion.div
                    initial={prefersReduced ? false : { width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={
                      prefersReduced
                        ? { duration: 0 }
                        : { duration: 0.45, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }
                    }
                    className={`h-full rounded-full ${
                      ac.status === 'PASS'
                        ? 'bg-success'
                        : ac.status === 'FAIL'
                          ? 'bg-critical'
                          : 'bg-warning'
                    }`}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        <AnimatePresence>
          {selectedCriterion && (
            <motion.div
              key={`trace-${selectedCriterion.id}`}
              initial={prefersReduced ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="mt-4 p-4 rounded-lg bg-primary-container/65 border border-primary/25 text-on-primary-container flex flex-col gap-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[12px] font-semibold">
                  <FileSearch className="w-4 h-4" aria-hidden="true" />
                  CAUSAL TRACE · {selectedCriterion.id}
                </span>
                <button
                  type="button"
                  onClick={() => handleTraceToEvidence(selectedCriterion.id)}
                  className="inline-flex items-center gap-1 font-label text-[14px] font-semibold underline hover:text-primary shrink-0"
                >
                  <span>
                    {matchingEvidenceForSelectedCriterion.length} linked source
                    {matchingEvidenceForSelectedCriterion.length === 1 ? '' : 's'} highlighted
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <p className="font-body text-[15px] text-text-primary leading-relaxed">
                {selectedCriterion.causalSummary}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Falsifiable Assumptions */}
      <div className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-3">
        <h3 className="font-headline text-[18px] font-semibold text-text-primary">
          Extracted assumptions
        </h3>
        {selectedDecision.assumptions.map((asm, index) => (
          <details
            key={asm.id}
            open={index === 0}
            className="group border border-border rounded-lg p-3.5 bg-surface hover:border-border-strong transition-colors"
          >
            <summary className="cursor-pointer font-label text-[15px] font-semibold text-text-primary flex items-center justify-between gap-2">
              <span>{asm.title}</span>
              <span
                className={`font-mono text-[12px] font-semibold shrink-0 px-2 py-0.5 rounded ${
                  asm.status === 'AT RISK'
                    ? 'bg-critical-container text-on-critical-container'
                    : asm.status === 'VALID'
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-surface-secondary text-text-secondary'
                }`}
              >
                {asm.status}
              </span>
            </summary>
            <p className="text-[15px] leading-relaxed text-text-secondary mt-2.5 pt-2.5 border-t border-border">
              {asm.detail}
            </p>
          </details>
        ))}
      </div>

      {passCount < totalCriteria && selectedDecision.missingInfo && (
        <div className="bg-surface-secondary/70 border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block font-label text-[15px] font-semibold text-text-primary">
              Missing validation proof
            </span>
            <span className="font-body text-[15px] text-text-secondary">
              {selectedDecision.missingInfo.summary}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {selectedDecision.missingInfo.linkedExperimentId && (
              <button
                type="button"
                onClick={() =>
                  navigateToExperiment(selectedDecision.missingInfo!.linkedExperimentId!)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-surface hover:bg-surface-hover border border-border rounded-lg font-label text-[14px] font-semibold text-primary-interaction whitespace-nowrap"
              >
                <FlaskConical className="w-4 h-4" aria-hidden="true" />
                <span>Open {selectedDecision.missingInfo.linkedExperimentId}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setLeftTab('review');
                setMobilePane('review');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[14px] font-medium whitespace-nowrap"
            >
              <span>Founder judgment &amp; queue</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const renderReviewSection = () => (
    <div className="flex flex-col gap-5">
      <div className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-warning shrink-0" aria-hidden="true" />
          <h3 className="font-headline text-[18px] font-semibold text-text-primary">
            Consequences of proceeding now
          </h3>
        </div>
        <p className="font-body text-[15px] leading-[1.6] text-text-secondary max-w-prose">
          This commitment covers {formatINR(selectedDecision.budget)} over {selectedDecision.timeline}.
          {' '}{passCount} of {selectedDecision.acceptanceCriteria.length} criteria pass.
          {' '}Decision status: {selectedDecision.status}.
        </p>
      </div>

      {selectedDecision.judgmentRecord && (
        <div className="bg-primary-container/55 border border-primary/20 rounded-xl p-4 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-label text-[15px] font-semibold text-on-primary-container">
              Last recorded judgment: {selectedDecision.judgmentRecord.action}
            </span>
            <span className="font-mono text-[12px] text-text-secondary tabular-nums">
              {selectedDecision.judgmentRecord.timestamp}
            </span>
          </div>
          {selectedDecision.judgmentRecord.reason && (
            <p className="text-[15px] text-text-primary">
              Reason: {selectedDecision.judgmentRecord.reason}
            </p>
          )}
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-headline text-[18px] font-semibold text-text-primary">
              Version-bound founder judgment
            </h3>
            <p className="font-body text-[15px] text-text-secondary mt-0.5">
              No option is preselected. Overriding a failed gate binds to the current evidence hash.
            </p>
          </div>
          <span className="font-mono text-[12px] px-2.5 py-1 rounded bg-surface-secondary border border-border text-text-secondary">
            Version: {selectedDecision.versionHash ? selectedDecision.versionHash.slice(0, 12) : 'live'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            className="px-4 py-2 border border-border rounded-lg text-[14px] font-medium bg-surface hover:bg-surface-hover text-text-primary disabled:opacity-50"
            disabled={
              !selectedDecision.versionHash ||
              !selectedDecision.acceptanceCriteria.length ||
              selectedDecision.acceptanceCriteria.some((c) => c.status !== 'PASS') ||
              selectedDecision.evidence.some((e) => e.status === 'DISPUTED') ||
              selectedDecision.status === 'APPROVED'
            }
            onClick={() => applyFounderJudgment(selectedDecision.id, 'approve')}
          >
            Approve decision
          </button>
          <button
            type="button"
            onClick={() => {
              setShowOverrideBox(false);
              setShowReviseBox(false);
              applyFounderJudgment(selectedDecision.id, 'defer');
            }}
            className="px-4 py-2 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[14px] font-medium"
          >
            Defer until revalidated
          </button>
          <button
            type="button"
            onClick={() => {
              setShowOverrideBox(false);
              setShowReviseBox((v) => !v);
            }}
            className="px-4 py-2 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[14px] font-medium"
          >
            Revise commitment
          </button>
          <button
            type="button"
            onClick={() => {
              setShowOverrideBox(false);
              setShowReviseBox(false);
              applyFounderJudgment(selectedDecision.id, 'reject');
            }}
            className="px-4 py-2 bg-critical hover:bg-on-critical-container text-on-critical rounded-lg font-label text-[14px] font-medium"
          >
            Reject commitment
          </button>
          <button
            type="button"
            onClick={() => {
              setShowReviseBox(false);
              setShowOverrideBox((v) => !v);
            }}
            className="px-4 py-2 bg-warning-container text-on-warning-container border border-warning/30 rounded-lg font-label text-[14px] font-medium"
          >
            Override gate with reason
          </button>
        </div>

        {showReviseBox && (
          <div className="pt-3.5 border-t border-border flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="revise-budget"
                  className="block font-label text-[14px] font-medium text-text-primary mb-1"
                >
                  Revised investment
                </label>
                <input
                  id="revise-budget"
                  type="text"
                  value={reviseBudget}
                  onChange={(e) => setReviseBudget(e.target.value)}
                  placeholder={formatINR(selectedDecision.budget)}
                  className="w-full rounded-lg border border-border px-3 py-2 font-mono text-[15px]"
                />
              </div>
              <div>
                <label
                  htmlFor="revise-timeline"
                  className="block font-label text-[14px] font-medium text-text-primary mb-1"
                >
                  Revised timeline
                </label>
                <input
                  id="revise-timeline"
                  type="text"
                  value={reviseTimeline}
                  onChange={(e) => setReviseTimeline(e.target.value)}
                  placeholder={selectedDecision.timeline}
                  className="w-full rounded-lg border border-border px-3 py-2 font-mono text-[15px]"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleConfirmRevise}
                className="px-4 py-2 bg-primary-interaction text-on-primary-interaction rounded-lg font-label text-[14px] font-medium"
              >
                Save revision
              </button>
            </div>
          </div>
        )}

        {showOverrideBox && (
          <div className="pt-3.5 border-t border-border flex flex-col gap-2">
            <label
              htmlFor="override-reason"
              className="font-label text-[14px] font-medium text-text-primary"
            >
              Required override reason
            </label>
            <textarea
              id="override-reason"
              rows={2}
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="Document why you are proceeding despite failed acceptance gate..."
              className="w-full rounded-lg border border-border px-3 py-2 text-[15px] text-text-primary focus:border-primary-interaction focus:outline-none focus:ring-2 focus:ring-primary-interaction/20"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleConfirmOverride}
                disabled={!overrideReason.trim()}
                className="px-4 py-2 bg-primary-interaction disabled:opacity-50 text-on-primary-interaction rounded-lg font-label text-[14px] font-medium"
              >
                Confirm override
              </button>
            </div>
          </div>
        )}
      </div>

      {/* RedAgent Adversarial Falsification & Non-Destructive What-If Preview */}
      <div className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="font-headline text-[18px] font-semibold text-text-primary">
              Adversarial falsification &amp; pre-commitment simulation
            </h3>
            <p className="font-body text-[15px] text-text-secondary mt-0.5">
              Stress-test single-point-of-failure evidence and simulate blast radius safely.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSimulateImpact}
              disabled={whatIfLoading || selectedDecision.evidence.length === 0}
              className="px-3.5 py-2 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[14px] font-medium disabled:opacity-50"
            >
              {whatIfLoading ? 'Simulating...' : 'Simulate what-if loss'}
            </button>
            <button
              type="button"
              onClick={handleRunFalsification}
              disabled={falsificationLoading}
              className="px-3.5 py-2 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[14px] font-medium disabled:opacity-50"
            >
              {falsificationLoading ? 'Auditing...' : 'Run falsification audit'}
            </button>
          </div>
        </div>

        {whatIfResult && (
          <div className="p-3.5 rounded-lg bg-surface-secondary/60 border border-border text-[14px] flex flex-col gap-1">
            <span className="font-mono text-[13px] font-semibold text-text-primary">
              Non-destructive simulation (persisted state mutated: {String(whatIfResult.persistedStateMutated)})
            </span>
            <span className="font-mono text-[12px] text-text-secondary tabular-nums">
              Additional capital at risk: {formatINR(whatIfResult.deltaBudgetAtRisk)} · Affected:{' '}
              {whatIfResult.simulatedAffectedDecisions.join(', ') || 'None'} · Unaffected:{' '}
              {whatIfResult.preservedUnaffectedDecisions.join(', ') || 'None'}
            </span>
          </div>
        )}

        {falsificationReport && falsificationReport.decisionId === selectedDecision.id && (
          <div className="pt-3.5 border-t border-border flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-4 font-mono text-[12px] text-text-secondary">
              <span>Exposed capital: {formatINR(falsificationReport.totalExposedBudget)}</span>
              <span>
                Single-point failures:{' '}
                {falsificationReport.singlePointOfFailureEvidence?.length ?? 0}
              </span>
            </div>
            {(falsificationReport.adversarialTests ?? []).slice(0, 3).map((t) => (
              <div
                key={t.assumptionId}
                className="p-3.5 rounded-lg bg-surface-secondary/50 border border-border"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[12px] font-semibold text-text-primary">
                    {t.assumptionId} · {t.assumptionTitle}
                  </span>
                  <span className="font-mono text-[12px] font-semibold text-critical">
                    {t.currentStatus}
                  </span>
                </div>
                <p className="font-body text-[15px] text-text-secondary mt-1.5">
                  {t.adversarialProbeQuestion}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* DocSync Human Disagreement Queue */}
      <div className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-3.5">
        <div>
          <h3 className="font-headline text-[18px] font-semibold text-text-primary">
            Human disagreement queue ({disagreements.length})
          </h3>
          <p className="font-body text-[15px] text-text-secondary mt-0.5">
            Contested, disputed, or withdrawn evidence prioritized by severity and capital at risk.
          </p>
        </div>

        {disagreements.length === 0 ? (
          <p className="font-body text-[15px] text-text-secondary">
            No contested evidence awaiting founder adjudication.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {disagreements.slice(0, 4).map((item) => {
              const key = `${item.decisionId}:${item.evidenceId}`;
              const reasonVal = disagreementReason[key] || '';
              const busy = disagreementBusyId === key;
              return (
                <div
                  key={key}
                  className="p-3.5 rounded-lg bg-surface-secondary/45 border border-border flex flex-col gap-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-semibold text-text-primary">
                      {item.decisionId} · {item.evidenceId} ({item.evidenceStatus})
                    </span>
                    <span className="font-mono text-[12px] font-semibold text-critical tabular-nums">
                      {item.severity} · {formatINR(item.decisionBudget ?? 0)} at risk
                    </span>
                  </div>
                  <p className="font-body text-[15px] text-text-secondary">
                    {item.disagreementReason}
                  </p>
                  <input
                    type="text"
                    value={reasonVal}
                    onChange={(e) =>
                      setDisagreementReason((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    placeholder="Required adjudication reason..."
                    className="w-full rounded-lg border border-border px-3 py-2 text-[15px] text-text-primary bg-surface"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy || !reasonVal.trim()}
                      onClick={() =>
                        handleResolveDisagreement(
                          item.decisionId,
                          item.evidenceId,
                          item.decisionVersionHash,
                          'CONFIRM_SUPPORTING'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-border bg-surface text-[14px] font-label font-medium text-success disabled:opacity-50"
                    >
                      Confirm supporting
                    </button>
                    <button
                      type="button"
                      disabled={busy || !reasonVal.trim()}
                      onClick={() =>
                        handleResolveDisagreement(
                          item.decisionId,
                          item.evidenceId,
                          item.decisionVersionHash,
                          'CONFIRM_CONTRADICTORY'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-border bg-surface text-[14px] font-label font-medium text-critical disabled:opacity-50"
                    >
                      Confirm contradictory
                    </button>
                    <button
                      type="button"
                      disabled={busy || !reasonVal.trim()}
                      onClick={() =>
                        handleResolveDisagreement(
                          item.decisionId,
                          item.evidenceId,
                          item.decisionVersionHash,
                          'KEEP_AMBIGUOUS'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-border bg-surface text-[14px] font-label font-medium text-text-secondary disabled:opacity-50"
                    >
                      Keep ambiguous
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-w-0 overflow-x-hidden">
      {/* Left Commitment Master Selector */}
      <section
        aria-label="Decision list"
        className="w-full lg:w-64 shrink-0 bg-surface border-b lg:border-b-0 lg:border-r border-border p-4 flex flex-col gap-2.5"
      >
        <div className="flex items-center justify-between px-1 pb-1">
          <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.04em] text-text-secondary">
            Commitments ({decisions.length})
          </span>
        </div>

        {decisions.map((dec) => {
          const isSelected = dec.id === selectedDecision.id;
          return (
            <button
              key={dec.id}
              type="button"
              aria-current={isSelected ? 'true' : undefined}
              onClick={() => setSelectedDecisionId(dec.id)}
              className={`w-full text-left block rounded-lg p-3.5 transition-colors duration-150 ${
                isSelected
                  ? 'bg-primary-container/55 border border-primary/30'
                  : 'bg-surface hover:bg-surface-hover border border-border'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 mb-1.5">
                <span
                  className={`font-mono text-[12px] font-semibold ${
                    isSelected ? 'text-primary' : 'text-text-secondary'
                  }`}
                >
                  {dec.id}
                </span>
                <span
                  className={`px-2 py-0.5 rounded font-mono text-[12px] font-semibold ${
                    dec.status === 'REVALIDATION' || dec.status === 'REJECTED'
                      ? 'bg-critical-container text-on-critical-container'
                      : dec.status === 'NEEDS REVIEW' || dec.status === 'OVERRIDDEN'
                        ? 'bg-warning-container text-on-warning-container'
                        : dec.status === 'APPROVED'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-surface-secondary text-text-secondary'
                  }`}
                >
                  {dec.status}
                </span>
              </div>
              <h2 className="font-title text-[15px] font-semibold text-text-primary text-balance leading-snug">
                {dec.shortTitle}
              </h2>
              <p className="font-mono text-[12px] text-text-secondary mt-1.5 tabular-nums">
                {formatINR(dec.budget)} · {dec.timeline}
              </p>
            </button>
          );
        })}
      </section>

      {/* Split-Pane Investigation Workspace */}
      <main className="flex-1 min-w-0 p-4 lg:p-6 max-w-[1400px] flex flex-col gap-5">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-headline text-[28px] lg:text-[31px] leading-[1.18] tracking-[-0.025em] font-bold text-text-primary">
              Decision Workspace
            </h1>
            <p className="font-body text-[15px] text-text-secondary mt-1">
              Inspect AI-extracted assumptions, deterministic gates, source provenance, and version-bound founder judgment.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveScreen('monitor')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border bg-surface hover:bg-surface-hover font-label text-[14px] font-semibold text-text-primary shrink-0 self-start sm:self-auto"
          >
            <GitFork className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>Trace in Monitor</span>
          </button>
        </header>

        {(apiError || actionError) && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-critical-container border border-critical/25 text-on-critical-container text-[15px]"
          >
            {actionError || apiError}
          </div>
        )}

        {/* Decision Dossier Header */}
        <section className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5 mb-2">
              <span className="font-mono text-[12px] font-semibold text-text-secondary">
                {selectedDecision.id}
              </span>
              <DecisionStatusBadge status={selectedDecision.status} />
              <span className="font-mono text-[12px] text-text-muted tabular-nums">
                {formatINR(selectedDecision.budget)} · {selectedDecision.timeline} · Updated{' '}
                {selectedDecision.lastUpdated}
              </span>
            </div>
            <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.25] tracking-[-0.02em] font-semibold text-text-primary text-balance">
              {selectedDecision.fullTitle}
            </h2>
          </div>

          <div className="pt-3.5 border-t border-border">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[12px] font-semibold tracking-[0.04em] text-text-secondary uppercase">
                <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                Decomposition trace
              </span>
              <span className="font-mono text-[12px] text-text-secondary tabular-nums">
                {Math.round((passCount / totalCriteria) * 100)}% verified
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {decompositionStages.map((stage) => (
                <div
                  key={`${selectedDecision.id}-${stage.step}`}
                  className={`rounded-lg border border-border border-t-2 bg-surface-secondary/35 px-3.5 py-2.5 flex items-center justify-between gap-2 ${stage.accent}`}
                >
                  <div className="min-w-0">
                    <span className={`block font-mono text-[12px] font-semibold ${stage.badge}`}>
                      {stage.step} · {stage.label.toUpperCase()}
                    </span>
                    <span className="block font-label text-[14px] font-medium text-text-primary truncate mt-0.5">
                      {stage.detail}
                    </span>
                  </div>
                  {stage.done ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-success" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="w-4 h-4 shrink-0 text-text-muted" aria-hidden="true" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Responsive Navigation: Compact 3-Tab View (<1280px) vs Desktop Split-Pane (>=1280px) */}
        {!isXlDesktop ? (
          <div>
            <div
              role="tablist"
              aria-label="Decision workspace sections (compact)"
              className="flex items-center gap-5 border-b border-border mb-4 overflow-x-auto"
            >
              {(
                [
                  { id: 'assessment', label: 'Assessment & Rules' },
                  { id: 'evidence', label: `Evidence (${selectedDecision.evidence.length})` },
                  { id: 'review', label: 'Review & Falsification' },
                ] as Array<{ id: MobileWorkspacePane; label: string }>
              ).map((tab) => {
                const active = mobilePane === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMobilePane(tab.id)}
                    className={`pb-2.5 font-label text-[14px] font-medium border-b-2 transition-colors whitespace-nowrap ${
                      active
                        ? 'border-primary-interaction text-text-primary'
                        : 'border-transparent text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            {mobilePane === 'assessment' && renderAssessmentSection()}
            {mobilePane === 'evidence' && renderEvidencePane()}
            {mobilePane === 'review' && renderReviewSection()}
          </div>
        ) : (
          <div className="grid grid-cols-12 gap-5 items-start">
            <div className="col-span-7 flex flex-col gap-4 min-w-0">
              <div
                role="tablist"
                aria-label="Decision workspace left sections"
                className="flex items-center gap-6 border-b border-border"
              >
                {(
                  [
                    { id: 'assessment', label: 'Assessment & Criteria' },
                    {
                      id: 'review',
                      label: `Judgment, Falsification & Queue (${disagreements.length})`,
                    },
                  ] as Array<{ id: LeftWorkspaceTab; label: string }>
                ).map((tab) => {
                  const isSelected = leftTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setLeftTab(tab.id)}
                      className={`relative pb-2.5 font-label text-[15px] font-medium transition-colors whitespace-nowrap ${
                        isSelected
                          ? 'text-text-primary'
                          : 'text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {isSelected && (
                        <motion.span
                          layoutId="workspace-left-tab-underline"
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                          className="absolute left-0 right-0 bottom-0 h-[2px] bg-primary-interaction rounded-full"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {leftTab === 'assessment' ? renderAssessmentSection() : renderReviewSection()}
            </div>

            <div className="col-span-5 sticky top-20 min-w-0">
              {renderEvidencePane()}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
