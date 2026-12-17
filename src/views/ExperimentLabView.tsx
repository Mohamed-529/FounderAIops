import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Link,
  Loader2,
  MessageSquareQuote,
  Play,
  Plus,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useFounderOps } from '../context/FounderOpsContext';
import { ExperimentStatusBadge, EvidenceStatusBadge } from '../components/StatusBadge';

function matchesCriterionToken(affects: string | undefined, criterionId: string): boolean {
  if (!affects || !criterionId) return false;
  return affects
    .split(/[\s,;|/]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .includes(criterionId);
}

export const ExperimentLabView: React.FC = () => {
  const {
    decisions,
    experiments,
    activity,
    authUser,
    selectedExperimentId,
    setSelectedExperimentId,
    approveAndLaunchExperiment,
    navigateToDecision,
    navigateToInterview,
    getAuthHeaders,
    refreshFromBackend,
  } = useFounderOps();

  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const [launchLoading, setLaunchLoading] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);

  // Inline Draft Revalidation Experiment State
  const [isDraftOpen, setIsDraftOpen] = useState(false);
  const [draftDecisionId, setDraftDecisionId] = useState<string>(decisions[0]?.id ?? 'DEC-01');
  const [draftCriterionId, setDraftCriterionId] = useState<string>(
    decisions[0]?.acceptanceCriteria[0]?.id ?? 'AC-04'
  );
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftSuccessCriteria, setDraftSuccessCriteria] = useState('');
  const [draftTarget, setDraftTarget] = useState(3);
  const [draftSubmitting, setDraftSubmitting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);

  useEffect(() => {
    const dec = decisions.find((d) => d.id === draftDecisionId) ?? decisions[0];
    if (dec && !dec.acceptanceCriteria.some((c) => c.id === draftCriterionId)) {
      const failing = dec.acceptanceCriteria.find((c) => c.status === 'FAIL') ?? dec.acceptanceCriteria[0];
      if (failing) setDraftCriterionId(failing.id);
    }
  }, [decisions, draftDecisionId, draftCriterionId]);

  const selectedExp =
    experiments.find((e) => e.id === selectedExperimentId) ?? experiments[0] ?? null;

  const linkedDecision = selectedExp
    ? decisions.find((d) => d.id === selectedExp.linkedDecisionId)
    : undefined;
  const linkedCriterion =
    selectedExp && linkedDecision
      ? linkedDecision.acceptanceCriteria.find((c) => c.id === selectedExp.linkedCriterionId)
      : undefined;

  const recordedResponses = useMemo(() => {
    if (!selectedExp || !linkedDecision) return [];
    return linkedDecision.evidence.filter((ev) => matchesCriterionToken(ev.affects, selectedExp.linkedCriterionId));
  }, [linkedDecision, selectedExp]);

  const recurringSignals = useMemo(() => {
    const verified = recordedResponses.filter((ev) => ev.status === 'VERIFIED' && ev.accepted).length;
    const withdrawn = recordedResponses.filter((ev) => ev.status === 'WITHDRAWN').length;
    const disputed = recordedResponses.filter((ev) => ev.status === 'DISPUTED').length;
    return { verified, withdrawn, disputed };
  }, [recordedResponses]);

  const recentExpEvents = useMemo(() => {
    if (!selectedExp) return [];
    return activity
      .filter(
        (item) =>
          item.meta.includes(selectedExp.id) ||
          (linkedDecision && item.meta.includes(linkedDecision.id))
      )
      .slice(0, 4);
  }, [activity, linkedDecision, selectedExp]);

  const isApprovedOrRunning =
    selectedExp?.status === 'RUNNING' || selectedExp?.status === 'COMPLETED';
  const needsApproval =
    selectedExp?.status === 'AWAITING APPROVAL' || selectedExp?.status === 'DRAFT';
  const criterionPassed = linkedCriterion?.status === 'PASS';

  const handleCopyLink = async () => {
    if (!selectedExp?.shareUrl) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(selectedExp.shareUrl);
        setCopyState('copied');
      } else {
        const temp = document.createElement('textarea');
        temp.value = selectedExp.shareUrl;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(temp);
        setCopyState(ok ? 'copied' : 'error');
      }
    } catch {
      setCopyState('error');
    }
    window.setTimeout(() => setCopyState('idle'), 2400);
  };

  const handleLaunch = async () => {
    if (!selectedExp) return;
    setLaunchLoading(true);
    setLaunchError(null);
    const result = await approveAndLaunchExperiment(selectedExp.id);
    if (!result.ok) {
      setLaunchError(result.error || 'Unable to approve and launch experiment.');
    }
    setLaunchLoading(false);
  };

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim() || !draftDescription.trim() || !draftSuccessCriteria.trim()) {
      setDraftError('Title, study description, and measurable success criteria are required.');
      return;
    }
    setDraftSubmitting(true);
    setDraftError(null);
    try {
      const res = await fetch('/api/v1/experiments', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          linkedDecisionId: draftDecisionId,
          linkedCriterionId: draftCriterionId,
          title: draftTitle.trim(),
          description: draftDescription.trim(),
          successCriteria: draftSuccessCriteria.trim(),
          responsesTarget: Number(draftTarget) || 3,
          method: 'AI-guided interview',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to draft validation experiment.');
      }
      await refreshFromBackend();
      if (data.id) {
        setSelectedExperimentId(data.id);
      }
      setDraftTitle('');
      setDraftDescription('');
      setDraftSuccessCriteria('');
      setIsDraftOpen(false);
    } catch (err: unknown) {
      setDraftError(err instanceof Error ? err.message : 'Unable to save draft experiment.');
    } finally {
      setDraftSubmitting(false);
    }
  };

  const pipelineStages = selectedExp
    ? [
        {
          index: 1,
          code: '01 · GAP',
          value: linkedCriterion
            ? `${linkedCriterion.id} (${linkedCriterion.currentCount}/${linkedCriterion.requiredCount})`
            : selectedExp.linkedCriterionId,
          sub: linkedCriterion?.status ?? 'OPEN',
          active: true,
          accent:
            linkedCriterion?.status === 'FAIL'
              ? 'border-t-critical'
              : linkedCriterion?.status === 'PASS'
                ? 'border-t-success'
                : 'border-t-warning',
          codeColor:
            linkedCriterion?.status === 'FAIL'
              ? 'text-critical'
              : linkedCriterion?.status === 'PASS'
                ? 'text-success'
                : 'text-warning',
        },
        {
          index: 2,
          code: '02 · APPROVAL',
          value: isApprovedOrRunning ? 'Approved' : 'Awaiting gate',
          sub: selectedExp.approvedBy ?? 'Version-bound signature',
          active: isApprovedOrRunning,
          accent: isApprovedOrRunning ? 'border-t-primary' : 'border-t-warning',
          codeColor: isApprovedOrRunning ? 'text-primary' : 'text-warning',
        },
        {
          index: 3,
          code: '03 · RESPONSES',
          value: `${selectedExp.responsesCurrent} / ${selectedExp.responsesTarget}`,
          sub: selectedExp.responsesCurrent > 0 ? 'Persisted completions' : 'Awaiting interviews',
          active: selectedExp.responsesCurrent > 0,
          accent:
            selectedExp.responsesCurrent >= selectedExp.responsesTarget
              ? 'border-t-success'
              : selectedExp.responsesCurrent > 0
                ? 'border-t-info'
                : 'border-t-border-strong',
          codeColor:
            selectedExp.responsesCurrent >= selectedExp.responsesTarget
              ? 'text-success'
              : selectedExp.responsesCurrent > 0
                ? 'text-info'
                : 'text-text-secondary',
        },
        {
          index: 4,
          code: '04 · VERIFY',
          value: recurringSignals.verified > 0 ? 'SHA-256 Verified' : 'Pending',
          sub: `${recurringSignals.verified} verified · ${recurringSignals.withdrawn} withdrawn`,
          active: recurringSignals.verified > 0,
          accent: recurringSignals.verified > 0 ? 'border-t-success' : 'border-t-border-strong',
          codeColor: recurringSignals.verified > 0 ? 'text-success' : 'text-text-secondary',
        },
        {
          index: 5,
          code: '05 · GATE',
          value: linkedCriterion ? `${linkedCriterion.id}: ${linkedCriterion.status}` : 'Pending',
          sub: linkedDecision?.status ?? 'Unchanged',
          active: criterionPassed,
          accent: criterionPassed
            ? 'border-t-success'
            : linkedCriterion?.status === 'FAIL'
              ? 'border-t-critical'
              : 'border-t-border-strong',
          codeColor: criterionPassed
            ? 'text-success'
            : linkedCriterion?.status === 'FAIL'
              ? 'text-critical'
              : 'text-text-secondary',
        },
      ]
    : [];

  const criterionProgressPct = linkedCriterion
    ? Math.min(100, Math.round((linkedCriterion.currentCount / Math.max(1, linkedCriterion.requiredCount)) * 100))
    : 0;

  const responseProgressPct = selectedExp
    ? Math.min(100, Math.round((selectedExp.responsesCurrent / Math.max(1, selectedExp.responsesTarget)) * 100))
    : 0;

  const selectedDecisionForDraft = decisions.find((d) => d.id === draftDecisionId) ?? decisions[0];

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-w-0">
      {/* Left Rail: Study Inventory + Quick Draft Trigger */}
      <section
        aria-label="Validation studies"
        className="w-full lg:w-80 shrink-0 bg-surface border-b lg:border-b-0 lg:border-r border-border p-4 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.04em] text-text-secondary">
            Studies ({experiments.length})
          </span>
          <button
            type="button"
            onClick={() => {
              setIsDraftOpen((v) => !v);
              setDraftError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-secondary text-text-primary font-label text-[14px] font-medium transition-colors"
          >
            <Plus className="w-4 h-4 text-primary-interaction" aria-hidden="true" />
            <span>Draft revalidation</span>
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          {experiments.map((exp) => {
            const isSelected = selectedExp?.id === exp.id;
            return (
              <button
                key={exp.id}
                type="button"
                aria-current={isSelected ? 'true' : undefined}
                onClick={() => {
                  setSelectedExperimentId(exp.id);
                  setLaunchError(null);
                }}
                className={`w-full text-left block rounded-lg p-3.5 transition-colors duration-150 ${
                  isSelected
                    ? 'bg-primary-container/50 border border-primary/35 shadow-2xs'
                    : 'bg-surface hover:bg-surface-hover border border-border'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={`font-mono text-[12px] font-semibold ${
                      isSelected ? 'text-primary' : 'text-text-secondary'
                    }`}
                  >
                    {exp.id}
                  </span>
                  <ExperimentStatusBadge status={exp.status} />
                </div>
                <h2 className="font-title text-[15px] font-semibold text-text-primary leading-snug">
                  {exp.title}
                </h2>
                <div className="flex items-center justify-between gap-2 mt-2 font-mono text-[12px] text-text-secondary tabular-nums">
                  <span>
                    {exp.linkedDecisionId} · {exp.linkedCriterionId}
                  </span>
                  <span>
                    {exp.responsesCurrent}/{exp.responsesTarget}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 lg:p-6 max-w-5xl flex flex-col gap-5">
        <header>
          <h1 className="font-headline text-[28px] lg:text-[31px] leading-[1.18] tracking-[-0.025em] font-bold text-text-primary">
            Experiment Lab
          </h1>
          <p className="font-body text-[15px] text-text-secondary mt-1">
            Close failing evidence gaps with founder-approved adaptive interviews and verifiable participant provenance.
          </p>
        </header>

        {/* Inline Draft Revalidation Form */}
        {isDraftOpen && (
          <form
            onSubmit={handleCreateDraft}
            className="bg-surface border border-primary/30 rounded-xl p-5 shadow-xs flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.05em] text-primary">
                  Targeted Revalidation Builder
                </span>
                <h2 className="font-headline text-[19px] font-semibold text-text-primary mt-0.5">
                  Draft validation study
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsDraftOpen(false)}
                className="px-3 py-1.5 text-[14px] font-medium text-text-secondary hover:text-text-primary rounded-lg border border-border"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="draft-decision" className="block font-label text-[14px] font-medium text-text-secondary mb-1.5">
                  Linked decision
                </label>
                <select
                  id="draft-decision"
                  value={draftDecisionId}
                  onChange={(e) => setDraftDecisionId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[15px] text-text-primary"
                >
                  {decisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.id} · {d.shortTitle}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="draft-criterion" className="block font-label text-[14px] font-medium text-text-secondary mb-1.5">
                  Target acceptance criterion
                </label>
                <select
                  id="draft-criterion"
                  value={draftCriterionId}
                  onChange={(e) => setDraftCriterionId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[15px] text-text-primary"
                >
                  {(selectedDecisionForDraft?.acceptanceCriteria ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id} ({c.status} · {c.currentCount}/{c.requiredCount})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="draft-target" className="block font-label text-[14px] font-medium text-text-secondary mb-1.5">
                  Response target
                </label>
                <input
                  id="draft-target"
                  type="number"
                  min={1}
                  max={25}
                  value={draftTarget}
                  onChange={(e) => setDraftTarget(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[15px] font-mono tabular-nums text-text-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="draft-title" className="block font-label text-[14px] font-medium text-text-secondary mb-1.5">
                  Study title
                </label>
                <input
                  id="draft-title"
                  type="text"
                  required
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="e.g., Operator workflow revalidation study"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[15px] text-text-primary"
                />
              </div>
              <div>
                <label htmlFor="draft-criteria" className="block font-label text-[14px] font-medium text-text-secondary mb-1.5">
                  Deterministic pass threshold
                </label>
                <input
                  id="draft-criteria"
                  type="text"
                  required
                  value={draftSuccessCriteria}
                  onChange={(e) => setDraftSuccessCriteria(e.target.value)}
                  placeholder="e.g., At least 3 verified participants commit with SHA-256 provenance"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[15px] text-text-primary"
                />
              </div>
            </div>

            <div>
              <label htmlFor="draft-desc" className="block font-label text-[14px] font-medium text-text-secondary mb-1.5">
                Hypothesis &amp; study scope
              </label>
              <textarea
                id="draft-desc"
                rows={2}
                required
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                placeholder="Describe what evidence gap this study closes before capital is committed."
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[15px] text-text-primary"
              />
            </div>

            {draftError && (
              <div role="alert" className="p-3 rounded-lg bg-critical-container text-on-critical-container text-[14px]">
                {draftError}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="submit"
                disabled={draftSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary-interaction hover:bg-primary disabled:opacity-60 text-on-primary-interaction rounded-lg font-label text-[14px] font-medium"
              >
                {draftSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>Create awaiting-approval study</span>
              </button>
            </div>
          </form>
        )}

        {!selectedExp ? (
          <section className="bg-surface border border-border rounded-xl p-8 text-center">
            <FlaskConical className="w-6 h-6 text-text-muted mx-auto mb-2" aria-hidden="true" />
            <h2 className="font-headline text-[19px] font-semibold text-text-primary">
              No validation studies drafted yet
            </h2>
            <p className="font-body text-[15px] text-text-secondary mt-1.5">
              Draft a targeted validation study to test an open or failing decision criterion.
            </p>
          </section>
        ) : (
          <>
            {/* Study Overview Header + Dual Progress Rails */}
            <section className="bg-surface border border-border rounded-xl p-5 shadow-2xs flex flex-col gap-4">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="font-mono text-[12px] font-semibold text-primary">
                      {selectedExp.id}
                    </span>
                    <ExperimentStatusBadge status={selectedExp.status} />
                    <span className="font-mono text-[12px] text-text-secondary">
                      · Linked to {selectedExp.linkedDecisionId} ({selectedExp.linkedCriterionId})
                    </span>
                  </div>
                  <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.24] tracking-[-0.02em] font-semibold text-text-primary text-balance">
                    {selectedExp.title}
                  </h2>
                  <p className="font-body text-[15px] text-text-secondary mt-1.5 leading-relaxed">
                    {selectedExp.description}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                  <button
                    type="button"
                    onClick={() => navigateToDecision(selectedExp.linkedDecisionId)}
                    className="px-3.5 py-2 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[14px] font-medium transition-colors"
                  >
                    Inspect {selectedExp.linkedDecisionId}
                  </button>
                  <button
                    type="button"
                    disabled={!isApprovedOrRunning || !selectedExp.shareUrl}
                    onClick={() => navigateToInterview(selectedExp.shareUrl)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary-interaction hover:bg-primary disabled:opacity-50 disabled:cursor-not-allowed text-on-primary-interaction rounded-lg font-label text-[14px] font-medium transition-colors whitespace-nowrap"
                  >
                    <span>
                      {isApprovedOrRunning && selectedExp.shareUrl ? 'Open live interview' : 'Approval required'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Dual Quantitative Progress Bars (Criterion Readiness + Participant Completions) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-border">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-[14px]">
                    <span className="font-label font-medium text-text-secondary">
                      Linked gate readiness ({selectedExp.linkedCriterionId})
                    </span>
                    <span className="font-mono text-[13px] font-semibold text-text-primary tabular-nums">
                      {linkedCriterion
                        ? `${linkedCriterion.currentCount} / ${linkedCriterion.requiredCount} (${linkedCriterion.status})`
                        : 'Pending'}
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-surface-secondary rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        criterionPassed ? 'bg-success' : 'bg-warning'
                      }`}
                      style={{ width: `${criterionProgressPct}%` }}
                    />
                  </div>
                  {linkedCriterion && (
                    <span className="font-body text-[14px] text-text-secondary truncate">
                      {linkedCriterion.label}
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-[14px]">
                    <span className="font-label font-medium text-text-secondary">
                      Participant interview target
                    </span>
                    <span className="font-mono text-[13px] font-semibold text-text-primary tabular-nums">
                      {selectedExp.responsesCurrent} / {selectedExp.responsesTarget} recorded
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-surface-secondary rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary-interaction rounded-full transition-all duration-300"
                      style={{ width: `${responseProgressPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[12px] text-text-secondary">
                    {selectedExp.method} · Cap {selectedExp.budgetCap} · Horizon {selectedExp.duration}
                  </span>
                </div>
              </div>
            </section>

            {/* Living Evidence Pipeline */}
            <section
              aria-label="Living evidence pipeline"
              className="bg-surface border border-border rounded-xl p-5 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <span className="font-mono text-[12px] font-semibold tracking-[0.05em] text-text-secondary uppercase">
                    Living Evidence Pipeline
                  </span>
                  <h2 className="font-headline text-[19px] font-semibold text-text-primary mt-0.5">
                    {selectedExp.id} End-to-End Verification Rail
                  </h2>
                </div>
                <span className="font-mono text-[12px] text-text-secondary">
                  Deterministic criterion feedback
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                {pipelineStages.map((stage, idx) => (
                  <motion.div
                    key={`${selectedExp.id}-${stage.code}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.24,
                      delay: idx * 0.04,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`p-3.5 rounded-lg bg-surface-secondary/40 border border-border border-t-2 flex flex-col justify-between gap-2 ${stage.accent}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className={`font-mono text-[12px] font-semibold tracking-[0.03em] ${stage.codeColor}`}>
                        {stage.code}
                      </span>
                      {stage.active && (
                        <CheckCircle2 className={`w-4 h-4 shrink-0 ${stage.codeColor}`} aria-hidden="true" />
                      )}
                    </div>
                    <span className="font-mono text-[14px] font-semibold text-text-primary tabular-nums">
                      {stage.value}
                    </span>
                    <span className="font-body text-[12px] text-text-secondary truncate">
                      {stage.sub}
                    </span>
                  </motion.div>
                ))}
              </div>
            </section>

            {/* Founder-Gated Share URL & Approval Controls */}
            <section className="bg-surface border border-border rounded-xl p-5 shadow-2xs flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-headline text-[19px] font-semibold text-text-primary">
                    Shareable customer interview link &amp; version-bound approval
                  </h3>
                  <p className="font-body text-[15px] text-text-secondary mt-1">
                    Expiring cryptographic token activates after founder signature. External respondents see zero internal workspace data.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 p-3.5 bg-surface-secondary/70 border border-border rounded-lg">
                <Link className="w-4 h-4 text-text-secondary shrink-0" aria-hidden="true" />
                <code className="flex-1 font-mono text-[13px] text-text-primary truncate min-w-0 select-all">
                  {isApprovedOrRunning && selectedExp.shareUrl
                    ? selectedExp.shareUrl
                    : 'Not activated — approve & launch below to issue expiring interview token'}
                </code>
                <button
                  type="button"
                  disabled={!isApprovedOrRunning || !selectedExp.shareUrl}
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed border border-border rounded-lg text-[14px] font-medium text-text-primary shrink-0 transition-colors"
                >
                  {copyState === 'copied' && <Check className="w-4 h-4 text-success" aria-hidden="true" />}
                  <span>
                    {copyState === 'copied'
                      ? 'Copied'
                      : copyState === 'error'
                        ? 'Copy blocked'
                        : 'Copy link'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!isApprovedOrRunning || !selectedExp.shareUrl}
                  onClick={() => navigateToInterview(selectedExp.shareUrl)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed border border-border rounded-lg text-[14px] font-medium text-primary-interaction shrink-0"
                >
                  <span>Preview public view</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {copyState === 'error' && (
                <p role="alert" className="text-[14px] text-warning font-body flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Browser blocked clipboard access — select the URL above to copy manually.</span>
                </p>
              )}

              {launchError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-critical-container border border-critical/25 text-on-critical-container text-[15px]"
                >
                  {launchError}
                </div>
              )}

              <div className="pt-3.5 border-t border-border flex flex-wrap items-center justify-between gap-4">
                <span className="font-body text-[15px] text-text-secondary">
                  {isApprovedOrRunning
                    ? `Approved by ${selectedExp.approvedBy ?? authUser?.founderName ?? 'Founder'} · Public interview token active.`
                    : 'Requires explicit version-bound founder approval before external sharing.'}
                </span>
                {needsApproval ? (
                  <button
                    type="button"
                    onClick={handleLaunch}
                    disabled={launchLoading}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-interaction hover:bg-primary disabled:opacity-60 text-on-primary-interaction rounded-lg font-label text-[14px] font-medium transition-colors"
                  >
                    {launchLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    ) : (
                      <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{launchLoading ? 'Activating token...' : 'Approve & launch'}</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-2 px-3.5 py-2 bg-success-container text-on-success-container border border-success/25 rounded-lg font-label text-[14px] font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{selectedExp.status === 'COMPLETED' ? 'Experiment completed' : 'Experiment running'}</span>
                  </span>
                )}
              </div>
            </section>

            {/* Response-Level Synthesis & Recurring Signal Audit (Strictly Grounded) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <section className="lg:col-span-8 bg-surface border border-border rounded-xl p-5 shadow-2xs flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
                  <div>
                    <h3 className="font-headline text-[19px] font-semibold text-text-primary flex items-center gap-2">
                      <MessageSquareQuote className="w-5 h-5 text-primary" aria-hidden="true" />
                      <span>Response-level evidence &amp; recurring signals ({selectedExp.linkedCriterionId})</span>
                    </h3>
                    <p className="font-body text-[14px] text-text-secondary mt-1">
                      Derived strictly from persisted SHA-256 verified records linked to {selectedExp.linkedDecisionId}.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[12px] tabular-nums">
                    <span className="inline-flex items-center gap-1 text-success font-semibold">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      {recurringSignals.verified} verified
                    </span>
                    <span className="inline-flex items-center gap-1 text-critical font-semibold">
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      {recurringSignals.withdrawn} withdrawn
                    </span>
                    <span className="inline-flex items-center gap-1 text-warning font-semibold">
                      <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                      {recurringSignals.disputed} disputed
                    </span>
                  </div>
                </div>

                {recordedResponses.length === 0 ? (
                  <div className="p-5 rounded-lg bg-surface-secondary/50 border border-border text-center">
                    <p className="font-body text-[15px] text-text-secondary">
                      No recorded participant responses for {selectedExp.linkedCriterionId} yet. Approve, launch, and complete an interview to capture grounded quotes.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {recordedResponses.map((ev) => (
                      <li key={ev.id} className="py-4 first:pt-0 last:pb-0 flex flex-col gap-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[12px] font-semibold text-text-secondary">
                              {ev.id}
                            </span>
                            <span className="font-title text-[15px] font-semibold text-text-primary truncate">
                              {ev.title}
                            </span>
                          </div>
                          <EvidenceStatusBadge status={ev.status} />
                        </div>
                        <blockquote className="font-body text-[15px] leading-relaxed text-text-primary bg-surface-secondary/45 rounded-lg px-3.5 py-2.5 border border-border">
                          “{ev.quote}”
                        </blockquote>
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[12px] text-text-muted">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <ShieldCheck className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                            {ev.source}
                          </span>
                          <span className="tabular-nums">
                            {ev.timestamp}
                            {ev.versionHash ? ` · SHA ${ev.versionHash.slice(0, 8)}` : ''}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Criteria & Channels Reference Rail */}
              <aside className="lg:col-span-4 flex flex-col gap-4">
                <div className="bg-surface border border-border rounded-xl p-5 shadow-2xs flex flex-col gap-2">
                  <h3 className="font-headline text-[18px] font-semibold text-text-primary">
                    Measurable success criteria
                  </h3>
                  <p className="font-body text-[15px] text-text-secondary leading-relaxed">
                    {selectedExp.successCriteria}
                  </p>
                </div>

                <div className="bg-surface border border-border rounded-xl p-5 shadow-2xs flex flex-col gap-3">
                  <h3 className="font-headline text-[18px] font-semibold text-text-primary">
                    Execution channels
                  </h3>
                  <ul className="divide-y divide-border">
                    {selectedExp.channels.map((ch, idx) => (
                      <li key={idx} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-[14px]">
                        <span
                          className={
                            ch.status === 'SUPPORTED' ? 'text-text-primary font-medium' : 'text-text-secondary'
                          }
                        >
                          {ch.label}
                        </span>
                        <span
                          className={`font-mono text-[12px] font-semibold shrink-0 ${
                            ch.status === 'SUPPORTED' ? 'text-success' : 'text-text-muted'
                          }`}
                        >
                          {ch.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {recentExpEvents.length > 0 && (
                  <div className="bg-surface border border-border rounded-xl p-5 shadow-2xs flex flex-col gap-2.5">
                    <h3 className="font-headline text-[18px] font-semibold text-text-primary">
                      Recent audit trace
                    </h3>
                    <ul className="divide-y divide-border">
                      {recentExpEvents.map((evt) => (
                        <li key={evt.id} className="py-2.5 first:pt-0 last:pb-0 flex flex-col gap-1">
                          <span className="font-mono text-[12px] font-semibold text-primary">
                            {evt.title} · {evt.timestamp}
                          </span>
                          <span className="font-body text-[14px] text-text-secondary wrap-anywhere">
                            {evt.meta}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
};
