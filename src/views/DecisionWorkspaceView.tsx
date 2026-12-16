import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CheckCircle2, FileSearch, ShieldAlert, Sparkles } from 'lucide-react';
import { formatINR, useFounderOps } from '../context/FounderOpsContext';
import { DecisionStatusBadge } from '../components/StatusBadge';
import { EvidenceStatus } from '../types';

type WorkspaceTab = 'assessment' | 'evidence' | 'review';

export const DecisionWorkspaceView: React.FC = () => {
  const {
    decisions,
    selectedDecisionId,
    setSelectedDecisionId,
    navigateToExperiment,
    reclassifyEvidence,
    challengeEvidence,
    toggleEvidenceAccepted,
    applyFounderJudgment,
    apiError,
  } = useFounderOps();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('assessment');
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

  const selectedDecision =
    decisions.find((d) => d.id === selectedDecisionId) ?? decisions[0];

  useEffect(() => {
    setSelectedCriterionId(null);
    setHighlightedCriterionFilter(null);
    setShowOverrideBox(false);
    setShowReviseBox(false);
    setChallengeTargetId(null);
    setReclassifyOpenId(null);
  }, [selectedDecision.id]);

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
    ? selectedDecision.evidence.filter((ev) => ev.affects.includes(selectedCriterion.id))
    : [];

  const handleConfirmOverride = () => {
    if (!overrideReason.trim()) return;
    applyFounderJudgment(selectedDecision.id, 'override', { reason: overrideReason.trim() });
    setShowOverrideBox(false);
    setOverrideReason('');
  };

  const handleConfirmRevise = () => {
    const parsedBudget = Number(reviseBudget.replace(/[^\d]/g, ''));
    applyFounderJudgment(selectedDecision.id, 'revise', {
      revisedBudget: Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : undefined,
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

  const handleTraceToEvidence = (criterionId: string) => {
    setHighlightedCriterionFilter(criterionId);
    setActiveTab('evidence');
  };

  // Decomposition stage indicators derived strictly from authoritative decision data
  const decompositionStages = [
    {
      step: '01',
      label: 'Commitment',
      detail: `${formatINR(selectedDecision.budget)} · ${selectedDecision.timeline}`,
      done: Boolean(selectedDecision.commitment),
      accent: 'border-t-primary text-text-primary',
      badge: 'text-primary',
    },
    {
      step: '02',
      label: 'Assumptions',
      detail: `${selectedDecision.assumptions.length} falsifiable extracted`,
      done: selectedDecision.assumptions.length > 0,
      accent: selectedDecision.assumptions.some((a) => a.status === 'AT RISK')
        ? 'border-t-critical text-text-primary'
        : 'border-t-primary text-text-primary',
      badge: selectedDecision.assumptions.some((a) => a.status === 'AT RISK')
        ? 'text-critical'
        : 'text-primary',
    },
    {
      step: '03',
      label: 'Deterministic Rules',
      detail: `${passCount}/${selectedDecision.acceptanceCriteria.length} PASS${failCount > 0 ? ` · ${failCount} FAIL` : ''}`,
      done: failCount === 0 && passCount === selectedDecision.acceptanceCriteria.length && passCount > 0,
      accent:
        failCount > 0
          ? 'border-t-critical text-text-primary'
          : passCount === selectedDecision.acceptanceCriteria.length && passCount > 0
            ? 'border-t-success text-text-primary'
            : 'border-t-warning text-text-primary',
      badge:
        failCount > 0
          ? 'text-critical'
          : passCount === selectedDecision.acceptanceCriteria.length && passCount > 0
            ? 'text-success'
            : 'text-warning',
    },
  ];

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-w-0">
      {/* Decision List (Master) */}
      <section
        aria-label="Decision list"
        className="w-full lg:w-72 shrink-0 bg-surface border-b lg:border-b-0 lg:border-r border-border p-3.5 flex flex-col gap-2"
      >
        <div className="flex items-center justify-between px-1 pb-1">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-text-secondary">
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
                  {dec.id}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold ${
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
              <h2 className="font-title text-[14px] font-semibold text-text-primary text-balance">
                {dec.shortTitle}
              </h2>
              <p className="font-mono text-[11px] text-text-secondary mt-1 tabular-nums">
                {formatINR(dec.budget)} · {dec.timeline}
              </p>
            </button>
          );
        })}
      </section>

      {/* Focused Decision Workspace (Detail) */}
      <main className="flex-1 min-w-0 p-4 lg:p-6 max-w-4xl flex flex-col gap-5">
        {apiError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-critical-container border border-critical/25 text-on-critical-container text-[13px]"
          >
            {apiError}
          </div>
        )}
        <motion.div
          key={`header-${selectedDecision.id}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
          className="bg-surface border border-border rounded-xl p-5 shadow-2xs flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="font-mono text-[11px] font-medium text-text-secondary">
                  {selectedDecision.id}
                </span>
                <DecisionStatusBadge status={selectedDecision.status} />
              </div>
              <h2 className="font-headline text-[21px] lg:text-[24px] leading-[1.24] tracking-[-0.02em] font-semibold text-text-primary text-balance">
                {selectedDecision.fullTitle}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3.5 border-t border-border">
            <div>
              <span className="block font-label text-[11px] font-medium text-text-secondary">
                Proposed investment
              </span>
              <span className="font-mono text-[13px] font-semibold text-text-primary tabular-nums">
                {formatINR(selectedDecision.budget)}
              </span>
            </div>
            <div>
              <span className="block font-label text-[11px] font-medium text-text-secondary">
                Timeline
              </span>
              <span className="font-mono text-[13px] font-semibold text-text-primary tabular-nums">
                {selectedDecision.timeline}
              </span>
            </div>
            <div>
              <span className="block font-label text-[11px] font-medium text-text-secondary">
                Last updated
              </span>
              <span className="font-mono text-[13px] font-medium text-text-primary tabular-nums">
                {selectedDecision.lastUpdated}
              </span>
            </div>
          </div>

          {/* Signature Hook 02: Intelligent Transformation Strip (Architectural Cards) */}
          <div className="pt-3.5 border-t border-border">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.05em] text-text-secondary uppercase">
                <Sparkles className="w-3 h-3 text-primary" aria-hidden="true" />
                Decomposition trace
              </span>
              <span className="font-mono text-[11px] text-text-secondary tabular-nums">
                {Math.round((passCount / totalCriteria) * 100)}% verified
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {decompositionStages.map((stage, idx) => (
                <motion.div
                  key={`${selectedDecision.id}-${stage.step}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.36,
                    delay: idx * 0.09,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className={`rounded-lg border border-border border-t-2 bg-surface-secondary/35 px-3.5 py-2.5 flex items-center justify-between gap-2 ${stage.accent}`}
                >
                  <div className="min-w-0">
                    <span className={`block font-mono text-[10px] font-semibold ${stage.badge}`}>
                      {stage.step} · {stage.label.toUpperCase()}
                    </span>
                    <span className="block font-label text-[12px] font-medium text-text-primary truncate mt-0.5">
                      {stage.detail}
                    </span>
                  </div>
                  {stage.done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-success" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-text-muted" aria-hidden="true" />
                  )}
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Workspace Tabs with Shared layoutId Indicator */}
        <div>
          <div
            role="tablist"
            aria-label="Decision workspace sections"
            className="flex items-center gap-6 border-b border-border mb-5 overflow-x-auto"
          >
            {(
              [
                { id: 'assessment', label: 'Assessment' },
                { id: 'evidence', label: `Evidence (${selectedDecision.evidence.length})` },
                { id: 'review', label: 'Review & Judgment' },
              ] as Array<{ id: WorkspaceTab; label: string }>
            ).map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative pb-2.5 font-label text-[13px] font-medium transition-colors duration-150 shrink-0 whitespace-nowrap ${
                    isSelected
                      ? 'text-text-primary'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <span>{tab.label}</span>
                  {isSelected && (
                    <motion.span
                      layoutId="workspace-tab-underline"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute left-0 right-0 bottom-0 h-[2px] bg-primary-interaction rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {/* Panel 1: Assessment */}
            {activeTab === 'assessment' && (
              <motion.div
                key={`panel-assessment-${selectedDecision.id}`}
                role="tabpanel"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
                className="flex flex-col gap-6"
              >
                <div className="bg-surface border border-border rounded-lg p-6 shadow-sm">
                  <h3 className="font-headline text-[15px] font-semibold text-text-primary mb-2">
                    Original commitment
                  </h3>
                  <p className="font-body text-[14px] text-text-secondary max-w-prose">
                    {selectedDecision.commitment}
                  </p>
                </div>

                <div className="bg-surface border border-border rounded-lg p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="font-headline text-[15px] font-semibold text-text-primary">
                        Acceptance criteria (Deterministic)
                      </h3>
                      <p className="font-body text-[13px] text-text-secondary">
                        Select any criterion to trace its exact contributing source excerpts.
                      </p>
                    </div>
                    <span
                      className={`font-mono text-[12px] font-medium tabular-nums ${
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
                      const pct = Math.min(100, Math.round((ac.currentCount / Math.max(ac.requiredCount, 1)) * 100));
                      return (
                        <motion.li
                          key={ac.id}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.35, delay: idx * 0.07, ease: [0.22, 1, 0.36, 1] }}
                          className={`py-3 px-2 -mx-2 rounded-lg transition-colors ${
                            isCriterionSelected ? 'bg-primary-container/40' : ''
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedCriterionId((cur) => (cur === ac.id ? null : ac.id))
                              }
                              className={`text-left text-[14px] font-medium text-text-primary transition-colors duration-150 ${
                                ac.status === 'FAIL'
                                  ? 'hover:text-critical'
                                  : 'hover:text-primary-interaction'
                              }`}
                            >
                              <span className="font-mono text-[12px] text-text-secondary mr-2">
                                {ac.id}
                              </span>
                              {ac.label}
                            </button>
                            <span
                              className={`inline-flex items-center px-2 py-1 rounded-sm font-mono text-[11px] font-semibold shrink-0 tabular-nums ${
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
                          <div className="mt-2 w-full h-1.5 bg-surface-secondary rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.55, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                              className={`h-full rounded-full ${
                                ac.status === 'PASS'
                                  ? 'bg-success'
                                  : ac.status === 'FAIL'
                                    ? 'bg-critical'
                                    : 'bg-warning'
                              }`}
                            />
                          </div>
                        </motion.li>
                      );
                    })}
                  </ul>

                  <AnimatePresence>
                    {selectedCriterion && (
                      <motion.div
                        key={`trace-${selectedCriterion.id}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.22 }}
                        className="mt-4 p-4 rounded-lg bg-primary-container/70 border border-primary/25 text-on-primary-container flex flex-col gap-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold">
                            <FileSearch className="w-3.5 h-3.5" aria-hidden="true" />
                            CAUSAL EVIDENCE TRACE · {selectedCriterion.id}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleTraceToEvidence(selectedCriterion.id)}
                            className="inline-flex items-center gap-1 font-label text-[12px] font-semibold underline hover:text-primary shrink-0"
                          >
                            <span>Highlight {matchingEvidenceForSelectedCriterion.length} linked source{matchingEvidenceForSelectedCriterion.length === 1 ? '' : 's'}</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <p className="font-body text-[13px] text-text-primary">
                          {selectedCriterion.causalSummary}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Expandable Assumptions */}
                <div className="bg-surface border border-border rounded-lg p-6 shadow-sm flex flex-col gap-2.5">
                  <h3 className="font-headline text-[15px] font-semibold text-text-primary mb-1">
                    Extracted assumptions
                  </h3>
                  {selectedDecision.assumptions.map((asm, index) => (
                    <motion.details
                      key={asm.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.38, delay: 0.1 + index * 0.08, ease: [0.22, 1, 0.36, 1] }}
                      open={index === 0}
                      className="group border border-border rounded-lg p-3.5 bg-surface hover:border-border-strong transition-colors"
                    >
                      <summary className="cursor-pointer font-label text-[13px] font-medium text-text-primary flex items-center justify-between gap-2">
                        <span>{asm.title}</span>
                        <span
                          className={`font-mono text-[11px] font-semibold shrink-0 px-1.5 py-0.5 rounded-sm ${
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
                      <p className="text-[13px] text-text-secondary mt-2 pt-2 border-t border-border">
                        {asm.detail}
                      </p>
                    </motion.details>
                  ))}
                </div>

                {selectedDecision.missingInfo && (
                  <div className="bg-surface-secondary border border-border rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <span className="block font-label text-[12px] font-medium text-text-primary">
                        Missing information
                      </span>
                      <span className="font-body text-[13px] text-text-secondary">
                        {selectedDecision.missingInfo.summary}
                      </span>
                    </div>
                    {selectedDecision.missingInfo.linkedExperimentId && (
                      <button
                        type="button"
                        onClick={() =>
                          navigateToExperiment(selectedDecision.missingInfo!.linkedExperimentId!)
                        }
                        className="px-4 py-2 bg-surface hover:bg-surface-hover border border-border rounded-lg font-label text-[13px] font-medium text-primary-interaction shrink-0 whitespace-nowrap"
                      >
                        View {selectedDecision.missingInfo.linkedExperimentId}
                      </button>
                    )}
                  </div>
                )}
              </motion.div>
            )}

            {/* Panel 2: Evidence */}
            {activeTab === 'evidence' && (
              <motion.div
                key={`panel-evidence-${selectedDecision.id}`}
                role="tabpanel"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
                className="flex flex-col gap-4"
              >
                {highlightedCriterionFilter && (
                  <div className="px-4 py-2.5 rounded-lg bg-primary-container border border-primary/25 flex items-center justify-between gap-3">
                    <span className="font-mono text-[12px] text-on-primary-container font-medium">
                      Highlighting exact source excerpts affecting {highlightedCriterionFilter}
                    </span>
                    <button
                      type="button"
                      onClick={() => setHighlightedCriterionFilter(null)}
                      className="font-label text-[12px] font-semibold text-primary underline"
                    >
                      Clear highlight
                    </button>
                  </div>
                )}

                {selectedDecision.evidence.length === 0 ? (
                  <div className="bg-surface border border-border rounded-lg p-8 text-center flex flex-col items-center gap-3">
                    <p className="font-headline text-[15px] font-semibold text-text-primary">
                      No customer evidence recorded yet
                    </p>
                    <p className="font-body text-[13px] text-text-secondary max-w-md">
                      Launch a validation experiment to collect verified customer responses for this
                      commitment.
                    </p>
                  </div>
                ) : (
                  selectedDecision.evidence.map((ev) => {
                    const isWithdrawn = ev.status === 'WITHDRAWN';
                    const isDisputed = ev.status === 'DISPUTED';
                    const isHighlighted =
                      highlightedCriterionFilter !== null &&
                      ev.affects.includes(highlightedCriterionFilter);

                    return (
                      <motion.article
                        layout
                        key={ev.id}
                        className={`bg-surface border rounded-lg p-6 shadow-sm flex flex-col gap-3 transition-all ${
                          isHighlighted
                            ? 'ring-2 ring-primary-interaction border-primary-interaction'
                            : isWithdrawn
                              ? 'border-critical/35'
                              : isDisputed
                                ? 'border-warning/35'
                                : 'border-border'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-1 rounded-sm font-mono text-[11px] font-semibold ${
                                isWithdrawn
                                  ? 'bg-critical-container text-on-critical-container'
                                  : isDisputed
                                    ? 'bg-warning-container text-on-warning-container'
                                    : 'bg-success-container text-on-success-container'
                              }`}
                            >
                              {ev.status}
                            </span>
                            <span className="font-title text-[15px] font-semibold text-text-primary">
                              {ev.title}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-surface-secondary font-mono text-[10px] font-semibold text-text-secondary">
                              {ev.affects}
                            </span>
                          </div>
                          <span className="font-mono text-[12px] text-text-secondary tabular-nums">
                            {ev.timestamp}
                          </span>
                        </div>

                        <blockquote className="p-4 bg-surface-secondary rounded-lg text-[14px] text-text-primary border-l-3 border-primary/40">
                          <mark
                            className={`rounded px-1 py-0.5 transition-colors ${
                              isHighlighted
                                ? isWithdrawn
                                  ? 'bg-critical-container text-on-critical-container'
                                  : 'bg-primary-container text-on-primary-container'
                                : 'bg-transparent text-text-primary'
                            }`}
                          >
                            {ev.quote}
                          </mark>
                        </blockquote>

                        {ev.versionHash && (
                          <div className="font-mono text-[11px] text-text-secondary flex items-center gap-2">
                            <span>SHA-256 provenance:</span>
                            <code className="px-1.5 py-0.5 rounded bg-surface-secondary text-text-primary">
                              {ev.versionHash.substring(0, 16)}…
                            </code>
                          </div>
                        )}

                        {ev.challengeNote && (
                          <div className="px-3 py-2 rounded bg-warning-container/60 text-on-warning-container text-[13px]">
                            <strong>Founder challenge note:</strong> {ev.challengeNote}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="font-body text-[13px] text-text-secondary">
                            {ev.source}
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setReclassifyOpenId((cur) => (cur === ev.id ? null : ev.id))
                              }
                              className="px-2.5 py-1 border border-border rounded text-[12px] font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover"
                            >
                              Reclassify
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setChallengeTargetId((cur) => (cur === ev.id ? null : ev.id))
                              }
                              className="px-2.5 py-1 border border-border rounded text-[12px] font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover"
                            >
                              Challenge
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleEvidenceAccepted(selectedDecision.id, ev.id)}
                              className={`px-2.5 py-1 border border-border rounded text-[12px] font-medium ${
                                ev.accepted
                                  ? 'bg-surface-secondary text-text-primary'
                                  : 'bg-surface text-text-secondary hover:text-text-primary'
                              }`}
                            >
                              {ev.accepted ? 'Accepted' : 'Mark accepted'}
                            </button>
                          </div>
                        </div>

                        {reclassifyOpenId === ev.id && (
                          <div className="pt-3 border-t border-border flex flex-wrap items-center gap-2">
                            <span className="text-[12px] text-text-secondary">Set status:</span>
                            {(['VERIFIED', 'WITHDRAWN', 'DISPUTED'] as EvidenceStatus[]).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => {
                                  reclassifyEvidence(selectedDecision.id, ev.id, st);
                                  setReclassifyOpenId(null);
                                }}
                                className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold border ${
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
                          <div className="pt-3 border-t border-border flex flex-col gap-2">
                            <label
                              htmlFor={`challenge-${ev.id}`}
                              className="text-[12px] font-medium text-text-primary"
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
                                className="flex-1 rounded border border-border px-3 py-1.5 text-[13px] text-text-primary"
                              />
                              <button
                                type="button"
                                onClick={() => handleSubmitChallenge(ev.id)}
                                className="px-3 py-1.5 bg-primary-interaction text-on-primary-interaction rounded text-[12px] font-medium"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        )}
                      </motion.article>
                    );
                  })
                )}
              </motion.div>
            )}

            {/* Panel 3: Review & Judgment */}
            {activeTab === 'review' && (
              <motion.div
                key={`panel-review-${selectedDecision.id}`}
                role="tabpanel"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
                className="flex flex-col gap-6"
              >
                <div className="bg-surface border border-border rounded-lg p-6 shadow-sm flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-warning shrink-0" aria-hidden="true" />
                    <h3 className="font-headline text-[15px] font-semibold text-text-primary">
                      Consequences of proceeding now
                    </h3>
                  </div>
                  <p className="font-body text-[14px] text-text-secondary max-w-prose">
                    {selectedDecision.consequencesSummary}
                  </p>
                </div>

                {selectedDecision.judgmentRecord && (
                  <div className="bg-primary-container/60 border border-primary/20 rounded-lg p-4 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-[13px] font-semibold text-on-primary-container">
                        Recorded judgment: {selectedDecision.judgmentRecord.action}
                      </span>
                      <span className="font-mono text-[12px] text-text-secondary tabular-nums">
                        {selectedDecision.judgmentRecord.timestamp}
                      </span>
                    </div>
                    {selectedDecision.judgmentRecord.reason && (
                      <p className="text-[13px] text-text-primary">
                        Reason: {selectedDecision.judgmentRecord.reason}
                      </p>
                    )}
                  </div>
                )}

                <div className="bg-surface border border-border rounded-lg p-6 shadow-sm flex flex-col gap-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-headline text-[15px] font-semibold text-text-primary">
                        Version-bound founder judgment
                      </h3>
                      <p className="font-body text-[13px] text-text-secondary">
                        No option is preselected. Overriding a failed acceptance gate requires a
                        recorded reason and binds to the current evidence snapshot.
                      </p>
                    </div>
                    <span className="font-mono text-[11px] px-2 py-1 rounded bg-surface-secondary text-text-secondary">
                      Version: {selectedDecision.versionHash ? selectedDecision.versionHash.slice(0, 12) : 'live'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowOverrideBox(false);
                        setShowReviseBox(false);
                        applyFounderJudgment(selectedDecision.id, 'defer');
                      }}
                      className="px-4 py-2 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[13px] font-medium"
                    >
                      Defer until revalidated
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowOverrideBox(false);
                        setShowReviseBox((v) => !v);
                      }}
                      className="px-4 py-2 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[13px] font-medium"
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
                      className="px-4 py-2 bg-critical hover:bg-on-critical-container text-on-critical rounded-lg font-label text-[13px] font-medium"
                    >
                      Reject commitment
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowReviseBox(false);
                        setShowOverrideBox((v) => !v);
                      }}
                      className="px-4 py-2 bg-warning-container text-on-warning-container border border-warning/30 rounded-lg font-label text-[13px] font-medium"
                    >
                      Override gate with reason
                    </button>
                  </div>

                  {showReviseBox && (
                    <div className="pt-4 border-t border-border flex flex-col gap-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="revise-budget"
                            className="block font-label text-[12px] font-medium text-text-primary mb-1"
                          >
                            Revised investment
                          </label>
                          <input
                            id="revise-budget"
                            type="text"
                            value={reviseBudget}
                            onChange={(e) => setReviseBudget(e.target.value)}
                            placeholder={formatINR(selectedDecision.budget)}
                            className="w-full rounded border border-border px-3 py-1.5 font-mono text-[13px]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="revise-timeline"
                            className="block font-label text-[12px] font-medium text-text-primary mb-1"
                          >
                            Revised timeline
                          </label>
                          <input
                            id="revise-timeline"
                            type="text"
                            value={reviseTimeline}
                            onChange={(e) => setReviseTimeline(e.target.value)}
                            placeholder={selectedDecision.timeline}
                            className="w-full rounded border border-border px-3 py-1.5 font-mono text-[13px]"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleConfirmRevise}
                          className="px-4 py-2 bg-primary-interaction text-on-primary-interaction rounded-lg font-label text-[13px] font-medium"
                        >
                          Save revision
                        </button>
                      </div>
                    </div>
                  )}

                  {showOverrideBox && (
                    <div className="pt-4 border-t border-border flex flex-col gap-2">
                      <label
                        htmlFor="override-reason"
                        className="font-label text-[12px] font-medium text-text-primary"
                      >
                        Required override reason
                      </label>
                      <textarea
                        id="override-reason"
                        rows={2}
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        placeholder="Document why you are proceeding despite failed acceptance gate..."
                        className="w-full rounded border border-border px-3 py-2 text-[13px] text-text-primary focus:border-primary-interaction focus:outline-none focus:ring-2 focus:ring-primary-interaction/20"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleConfirmOverride}
                          disabled={!overrideReason.trim()}
                          className="px-4 py-2 bg-primary-interaction disabled:opacity-50 text-on-primary-interaction rounded-lg font-label text-[13px] font-medium"
                        >
                          Confirm override
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
};
