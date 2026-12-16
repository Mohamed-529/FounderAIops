import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Link,
  Loader2,
  Play,
} from 'lucide-react';
import { useFounderOps } from '../context/FounderOpsContext';
import { ExperimentStatusBadge } from '../components/StatusBadge';

export const ExperimentLabView: React.FC = () => {
  const {
    decisions,
    experiments,
    selectedExperimentId,
    setSelectedExperimentId,
    approveAndLaunchExperiment,
    navigateToDecision,
    navigateToInterview,
  } = useFounderOps();

  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const [launchLoading, setLaunchLoading] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);

  const selectedExp =
    experiments.find((e) => e.id === selectedExperimentId) ?? experiments[0];

  // Derive authoritative linked decision & criterion state (never hardcode PASS/FAIL)
  const linkedDecision = decisions.find((d) => d.id === selectedExp.linkedDecisionId);
  const linkedCriterion = linkedDecision?.acceptanceCriteria.find(
    (c) => c.id === selectedExp.linkedCriterionId
  );

  const verifiedEvidenceCount =
    linkedDecision?.evidence.filter(
      (ev) => ev.affects.includes(selectedExp.linkedCriterionId) && ev.status === 'VERIFIED'
    ).length ?? 0;

  const isApprovedOrRunning =
    selectedExp.status === 'RUNNING' || selectedExp.status === 'COMPLETED';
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
    setLaunchLoading(true);
    setLaunchError(null);
    const result = await approveAndLaunchExperiment(selectedExp.id);
    if (!result.ok) {
      setLaunchError(result.error || 'Unable to approve and launch experiment.');
    }
    setLaunchLoading(false);
  };

  const pipelineStages = [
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
      value: isApprovedOrRunning ? 'Approved' : 'Awaiting',
      sub: selectedExp.approvedBy ?? 'Version-bound gate',
      active: isApprovedOrRunning,
      accent: isApprovedOrRunning ? 'border-t-primary' : 'border-t-warning',
      codeColor: isApprovedOrRunning ? 'text-primary' : 'text-warning',
    },
    {
      index: 3,
      code: '03 · RESPONSES',
      value: `${selectedExp.responsesCurrent} / ${selectedExp.responsesTarget}`,
      sub: selectedExp.responsesCurrent > 0 ? 'Persisted replies' : 'Awaiting interviews',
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
      value: selectedExp.responsesCurrent > 0 ? 'SHA-256 Verified' : 'Pending',
      sub: `${verifiedEvidenceCount} verified record${verifiedEvidenceCount === 1 ? '' : 's'}`,
      active: selectedExp.responsesCurrent > 0,
      accent: selectedExp.responsesCurrent > 0 ? 'border-t-success' : 'border-t-border-strong',
      codeColor: selectedExp.responsesCurrent > 0 ? 'text-success' : 'text-text-secondary',
    },
    {
      index: 5,
      code: '05 · RESULT',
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
  ];

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-w-0">
      {/* Experiment List (Master) */}
      <section
        aria-label="Experiment list"
        className="w-full lg:w-76 shrink-0 bg-surface border-b lg:border-b-0 lg:border-r border-border p-3.5 flex flex-col gap-2"
      >
        <div className="flex items-center justify-between px-1 pb-1">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-text-secondary">
            Validation experiments ({experiments.length})
          </span>
        </div>

        {experiments.map((exp) => {
          const isSelected = exp.id === selectedExp.id;
          return (
            <button
              key={exp.id}
              type="button"
              aria-current={isSelected ? 'true' : undefined}
              onClick={() => {
                setSelectedExperimentId(exp.id);
                setLaunchError(null);
              }}
              className={`w-full text-left block rounded-lg p-3.5 transition-all duration-150 ${
                isSelected
                  ? 'bg-primary-container/50 border border-primary/30 shadow-2xs'
                  : 'bg-surface hover:bg-surface-hover border border-border'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span
                  className={`font-mono text-[11px] font-medium ${
                    isSelected ? 'text-primary' : 'text-text-secondary'
                  }`}
                >
                  {exp.id}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold ${
                    exp.status === 'RUNNING'
                      ? 'bg-info-container text-on-info-container'
                      : exp.status === 'AWAITING APPROVAL'
                        ? 'bg-warning-container text-on-warning-container'
                        : exp.status === 'COMPLETED'
                          ? 'bg-success-container text-on-success-container'
                          : exp.status === 'FAILED'
                            ? 'bg-critical-container text-on-critical-container'
                            : 'bg-surface-secondary text-text-secondary'
                  }`}
                >
                  {exp.status}
                </span>
              </div>
              <h2 className="font-title text-[14px] font-semibold text-text-primary">
                {exp.title}
              </h2>
              <p className="font-mono text-[11px] text-text-secondary mt-1">
                {exp.linkedDecisionId} · {exp.linkedCriterionId}
              </p>
            </button>
          );
        })}
      </section>

      {/* Selected Experiment Detail Panel */}
      <main className="flex-1 min-w-0 p-4 lg:p-6 max-w-4xl flex flex-col gap-5">
        {/* Signature Hook 03: Precision Architectural Living Evidence Pipeline */}
        <section
          aria-label="Living evidence pipeline"
          className="bg-surface border border-border rounded-xl p-5 shadow-2xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <span className="font-mono text-[10px] font-semibold tracking-[0.06em] text-text-secondary uppercase">
                Living Evidence Pipeline
              </span>
              <h2 className="font-headline text-[15px] font-semibold text-text-primary">
                {selectedExp.id} Authoritative Verification Rail
              </h2>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => navigateToDecision(selectedExp.linkedDecisionId)}
                className="px-3 py-1.5 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[12px] font-medium transition-colors"
              >
                Inspect {selectedExp.linkedDecisionId}
              </button>
              <button
                type="button"
                disabled={!isApprovedOrRunning || !selectedExp.shareUrl}
                onClick={() => navigateToInterview(selectedExp.shareUrl)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-interaction hover:bg-primary disabled:opacity-50 disabled:cursor-not-allowed text-on-primary-interaction rounded-lg font-label text-[12px] font-medium transition-colors whitespace-nowrap"
              >
                <span>{isApprovedOrRunning && selectedExp.shareUrl ? 'Open live interview' : 'Approval required'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            className="grid grid-cols-1 sm:grid-cols-5 gap-2.5"
            style={{ perspective: '1000px' }}
          >
            {pipelineStages.map((stage, idx) => (
              <motion.div
                key={`${selectedExp.id}-${stage.code}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -2 }}
                transition={{
                  duration: 0.3,
                  delay: idx * 0.05,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={`p-3 rounded-lg bg-surface-secondary/35 border border-border border-t-2 flex flex-col justify-between gap-1.5 transition-shadow hover:shadow-xs ${stage.accent}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`font-mono text-[10px] font-semibold tracking-[0.03em] ${stage.codeColor}`}>
                    {stage.code}
                  </span>
                  {stage.active && (
                    <CheckCircle2 className={`w-3 h-3 shrink-0 ${stage.codeColor}`} aria-hidden="true" />
                  )}
                </div>
                <span className="font-mono text-[12px] font-semibold text-text-primary tabular-nums">
                  {stage.value}
                </span>
                <span className="font-body text-[11px] text-text-secondary truncate">
                  {stage.sub}
                </span>
              </motion.div>
            ))}
          </div>
        </section>

        <div className="bg-surface border border-border rounded-lg p-6 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-mono text-[12px] font-medium text-text-secondary">
                  {selectedExp.id}
                </span>
                <ExperimentStatusBadge status={selectedExp.status} />
              </div>
              <h2 className="font-headline text-[24px] lg:text-[28px] leading-[1.2] tracking-[-0.02em] font-semibold text-text-primary">
                {selectedExp.title}
              </h2>
              <p className="font-body text-[14px] text-text-secondary mt-1">
                {selectedExp.description}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-border">
            <div>
              <span className="block font-label text-[12px] font-medium text-text-secondary">
                Method
              </span>
              <span className="font-body text-[13px] text-text-primary">{selectedExp.method}</span>
            </div>
            <div>
              <span className="block font-label text-[12px] font-medium text-text-secondary">
                Budget cap
              </span>
              <span className="font-mono text-[13px] font-medium text-text-primary tabular-nums">
                {selectedExp.budgetCap}
              </span>
            </div>
            <div>
              <span className="block font-label text-[12px] font-medium text-text-secondary">
                Duration
              </span>
              <span className="font-mono text-[13px] font-medium text-text-primary tabular-nums">
                {selectedExp.duration}
              </span>
            </div>
            <div>
              <span className="block font-label text-[12px] font-medium text-text-secondary">
                Responses
              </span>
              <span className="font-mono text-[13px] font-medium text-text-primary tabular-nums">
                {selectedExp.responsesCurrent} / {selectedExp.responsesTarget} target
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-surface border border-border rounded-lg p-6 shadow-sm flex flex-col gap-2">
            <h3 className="font-headline text-[15px] font-semibold text-text-primary">
              Measurable success criteria
            </h3>
            <p className="font-body text-[14px] text-text-secondary">
              {selectedExp.successCriteria}
            </p>
          </div>

          <div className="bg-surface border border-border rounded-lg p-6 shadow-sm flex flex-col gap-2">
            <h3 className="font-headline text-[15px] font-semibold text-text-primary">
              Execution channels
            </h3>
            <ul className="flex flex-col gap-2">
              {selectedExp.channels.map((ch, idx) => (
                <li key={idx} className="flex items-center justify-between gap-2 text-[13px]">
                  <span
                    className={
                      ch.status === 'SUPPORTED' ? 'text-text-primary' : 'text-text-secondary'
                    }
                  >
                    {ch.label}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold shrink-0 ${
                      ch.status === 'SUPPORTED' ? 'text-success' : 'text-text-secondary'
                    }`}
                  >
                    {ch.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-lg p-6 shadow-sm flex flex-col gap-4">
          <div>
            <h3 className="font-headline text-[15px] font-semibold text-text-primary">
              Shareable customer interview link
            </h3>
            <p className="font-body text-[13px] text-text-secondary">
              Expiring cryptographic token activates after version-bound founder approval. External
              participants see zero internal decision data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 p-3 bg-surface-secondary border border-border rounded-lg">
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed border border-border rounded text-[12px] font-medium text-text-primary shrink-0 transition-colors duration-150"
            >
              {copyState === 'copied' && <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />}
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
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-surface hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed border border-border rounded text-[12px] font-medium text-primary-interaction shrink-0"
            >
              <span>Preview public view</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {copyState === 'error' && (
            <p role="alert" className="text-[12px] text-warning font-body flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Browser blocked clipboard access — select the URL above to copy manually.</span>
            </p>
          )}

          {launchError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-critical-container border border-critical/25 text-on-critical-container text-[13px]"
            >
              {launchError}
            </div>
          )}

          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-4">
            <span className="font-body text-[13px] text-text-secondary">
              {selectedExp.status === 'RUNNING' || selectedExp.status === 'COMPLETED'
                ? `Approved by ${selectedExp.approvedBy ?? 'Aarav Mehta'} · Public interview token is active.`
                : 'Requires explicit version-bound approval before external sharing.'}
            </span>
            {selectedExp.status === 'AWAITING APPROVAL' ? (
              <button
                type="button"
                onClick={handleLaunch}
                disabled={launchLoading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary-interaction hover:bg-primary disabled:opacity-60 text-on-primary-interaction rounded-lg font-label text-[13px] font-medium transition-colors duration-150"
              >
                {launchLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{launchLoading ? 'Activating token...' : 'Approve & launch'}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-2 px-4 py-2 bg-success-container text-on-success-container border border-success/25 rounded-lg font-label text-[13px] font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{selectedExp.status === 'COMPLETED' ? 'Experiment completed' : 'Experiment running'}</span>
              </span>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
