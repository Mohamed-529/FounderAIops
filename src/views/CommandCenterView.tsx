import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle,
  GitBranch,
  IndianRupee,
  Layers,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { formatINR, useFounderOps } from '../context/FounderOpsContext';
import { DecisionStatusBadge } from '../components/StatusBadge';
import { DecisionExposureCanvas } from '../components/DecisionExposureCanvas';
import { Decision, ScreenView } from '../types';

type DecisionFilter = 'ALL' | 'REVALIDATION' | 'NEEDS REVIEW' | 'OTHER';

const PIPELINE_STAGES: Array<{
  id: string;
  label: string;
  target: Exclude<ScreenView, 'interview'>;
}> = [
  { id: 'commit', label: 'Commit', target: 'decisions' },
  { id: 'investigate', label: 'Investigate', target: 'decisions' },
  { id: 'verify', label: 'Verify', target: 'experiments' },
  { id: 'decide', label: 'Decide', target: 'decisions' },
  { id: 'monitor', label: 'Monitor', target: 'monitor' },
  { id: 'revalidate', label: 'Revalidate', target: 'monitor' },
];

export const CommandCenterView: React.FC = () => {
  const {
    decisions,
    experiments,
    alerts,
    activity,
    lastSynced,
    setActiveScreen,
    navigateToDecision,
    navigateToExperiment,
  } = useFounderOps();

  const [selectedDecisionId, setSelectedDecisionId] = useState<string>('');
  const [hoveredDecision, setHoveredDecision] = useState<Decision | null>(null);
  const [statusFilter, setStatusFilter] = useState<DecisionFilter>('ALL');

  const activeCount = decisions.filter((d) => d.status !== 'REJECTED').length;
  const reopenedCount = decisions.filter((d) => d.status === 'REVALIDATION').length;
  const evaluationCount = Math.max(0, activeCount - reopenedCount);
  const pendingDecisionGates = decisions.filter(
    (d) => d.status === 'REVALIDATION' || d.status === 'NEEDS REVIEW'
  ).length;
  const pendingExperiments = experiments.filter((e) => e.status === 'AWAITING APPROVAL').length;
  const pendingReviewsTotal = pendingDecisionGates + pendingExperiments;

  const totalExposure = decisions
    .filter((d) => d.status !== 'REJECTED')
    .reduce((sum, d) => sum + d.budget, 0);
  const regressionExposure = decisions
    .filter((d) => d.status === 'REVALIDATION' || d.status === 'PAUSED')
    .reduce((sum, d) => sum + d.budget, 0);
  const safeExposure = Math.max(0, totalExposure - regressionExposure);
  const riskExposurePct =
    totalExposure > 0 ? Math.round((regressionExposure / totalExposure) * 100) : 0;

  const regressionDecisions = decisions.filter((d) => d.status === 'REVALIDATION');
  const pausedDecisions = decisions.filter((d) => d.status === 'PAUSED');
  const approvalExperiments = experiments.filter((e) => e.status === 'AWAITING APPROVAL');

  const filteredDecisions = decisions.filter((d) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'REVALIDATION') return d.status === 'REVALIDATION';
    if (statusFilter === 'NEEDS REVIEW') return d.status === 'NEEDS REVIEW';
    return d.status !== 'REVALIDATION' && d.status !== 'NEEDS REVIEW';
  });

  const selectedDecision =
    hoveredDecision ??
    decisions.find((d) => d.id === selectedDecisionId) ??
    regressionDecisions[0] ??
    decisions[0];

  const isSelectedRegression = selectedDecision?.status === 'REVALIDATION';
  const isSelectedPaused =
    selectedDecision?.status === 'PAUSED' || selectedDecision?.status === 'DEFERRED';
  const isSelectedHealthy = selectedDecision?.status === 'APPROVED';

  const dependentChildren = selectedDecision
    ? decisions.filter((d) => d.dependentOn === selectedDecision.id)
    : [];

  const dependencyMeta = !selectedDecision
    ? 'No active dependencies'
    : selectedDecision.dependentOn
      ? `Dependent on ${selectedDecision.dependentOn}`
      : dependentChildren.length > 0
        ? `Blocks ${dependentChildren.map((c) => c.id).join(', ')} (${formatINR(
            dependentChildren.reduce((s, c) => s + c.budget, 0)
          )})`
        : 'Independent branch';

  const linkedExp = selectedDecision
    ? experiments.find((e) => e.linkedDecisionId === selectedDecision.id)
    : undefined;
  const resourceMeta = linkedExp
    ? `${linkedExp.id} (${linkedExp.responsesCurrent}/${linkedExp.responsesTarget} responses)`
    : selectedDecision?.missingInfo
      ? selectedDecision.missingInfo.summary
      : `${selectedDecision?.acceptanceCriteria.filter((c) => c.status === 'PASS').length ?? 0}/${
          selectedDecision?.acceptanceCriteria.length ?? 0
        } criteria verified`;

  const triageHeadline = isSelectedRegression
    ? 'Decision Regression Alert'
    : isSelectedPaused
      ? 'Dependent Decision Paused'
      : isSelectedHealthy
        ? 'Commitment Validated'
        : 'Evidence Review Required';

  const activeStageId = isSelectedRegression
    ? 'revalidate'
    : isSelectedPaused
      ? 'monitor'
      : isSelectedHealthy
        ? 'monitor'
        : 'decide';

  const failingCriterion = selectedDecision?.acceptanceCriteria.find((c) => c.status === 'FAIL');
  const firstCriterionWithdrawnNote = selectedDecision?.evidence.find(
    (e) => e.status === 'WITHDRAWN' || e.status === 'DISPUTED'
  );

  return (
    <main className="flex-1 p-4 lg:p-6 max-w-[1360px] w-full mx-auto flex flex-col gap-5 min-w-0">
      {/* Page Title & Live Regression Summary Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-headline text-[28px] lg:text-[31px] leading-[1.18] tracking-[-0.025em] font-bold text-text-primary">
            Command Center
          </h1>
          <p className="font-body text-[15px] text-text-secondary mt-1 max-w-2xl">
            Live regression triage, affected decision exposure, and autonomous agent audit stream.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-[12px] font-semibold tabular-nums ${
              reopenedCount > 0
                ? 'bg-critical-container/70 border-critical/30 text-on-critical-container'
                : 'bg-success-container/70 border-success/30 text-on-success-container'
            }`}
          >
            {reopenedCount > 0 ? (
              <AlertOctagon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {reopenedCount} reopened · {pausedDecisions.length} paused · {formatINR(regressionExposure)} exposed
            </span>
          </span>
          <span className="font-mono text-[12px] text-text-secondary tabular-nums px-2.5 py-1.5 rounded-lg bg-surface border border-border">
            Synced {lastSynced}
          </span>
        </div>
      </header>

      {/* Risk-First Split Hero: Left Commitment Triage + Right Portfolio Risk & Readiness Matrix */}
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        aria-label="Decision Risk Triage and Exposure Matrix"
        className="bg-surface border border-border rounded-xl overflow-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Panel (7 cols): Triage Summary & Lifecycle Stage */}
          <div className="lg:col-span-7 p-5 lg:p-6 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-[12px] font-medium text-text-secondary tabular-nums">
                  <span className="font-semibold tracking-[0.06em] text-primary uppercase">
                    DECISION READINESS
                  </span>
                  <span className="text-border-strong" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    {selectedDecision ? `${selectedDecision.id} active focus` : 'Workspace triage'}
                  </span>
                </div>

                {selectedDecision && (
                  <span className="font-mono text-[12px] font-semibold text-text-primary tabular-nums">
                    {formatINR(selectedDecision.budget)} · {selectedDecision.timeline}
                  </span>
                )}
              </div>

              <div>
                <h2 className="font-headline text-[20px] lg:text-[22px] leading-[1.22] tracking-[-0.02em] font-bold text-text-primary text-balance">
                  {triageHeadline}
                </h2>
              </div>

              {selectedDecision && (
                <div
                  className={`rounded-lg border p-4 transition-colors duration-150 ${
                    isSelectedRegression
                      ? 'bg-critical-container/65 border-critical/25'
                      : isSelectedPaused
                        ? 'bg-warning-container/65 border-warning/25'
                        : isSelectedHealthy
                          ? 'bg-success-container/65 border-success/25'
                          : 'bg-surface-secondary/60 border-border'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[12px] font-semibold text-text-primary shrink-0">
                        {selectedDecision.id}:
                      </span>
                      <span className="font-title text-[16px] font-semibold text-text-primary truncate">
                        {selectedDecision.shortTitle}
                      </span>
                    </div>

                    <DecisionStatusBadge status={selectedDecision.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] font-mono text-text-secondary mb-2.5">
                    <span className="inline-flex items-center gap-1.5">
                      <GitBranch className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
                      <strong className="font-semibold text-text-primary">Dependency:</strong>
                      <span>{dependencyMeta}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
                      <strong className="font-semibold text-text-primary">Validation:</strong>
                      <span>{resourceMeta}</span>
                    </span>
                  </div>

                  <p className="font-body text-[15px] leading-[1.55] text-text-primary/90 line-clamp-2">
                    {failingCriterion?.causalSummary ??
                      firstCriterionWithdrawnNote?.quote ??
                      selectedDecision.consequencesSummary}
                  </p>
                </div>
              )}

              {/* Lifecycle Stage Bar */}
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[12px] font-semibold tracking-[0.05em] text-text-muted uppercase">
                  Decision Lifecycle Stage
                </span>
                <div
                  role="navigation"
                  aria-label="Decision lifecycle pipeline"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {PIPELINE_STAGES.map((stage, index) => {
                    const isActiveStage = stage.id === activeStageId;
                    const isCrimsonAlertStage = isActiveStage && isSelectedRegression;
                    return (
                      <React.Fragment key={stage.id}>
                        <button
                          type="button"
                          onClick={() => {
                            if (stage.target === 'decisions' && selectedDecision) {
                              navigateToDecision(selectedDecision.id);
                            } else {
                              setActiveScreen(stage.target);
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-label text-[14px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction ${
                            isCrimsonAlertStage
                              ? 'bg-critical-container border-critical/40 text-on-critical-container font-semibold'
                              : isActiveStage
                                ? 'bg-primary-container border-primary-interaction/35 text-primary font-semibold'
                                : 'bg-surface border-border text-text-secondary hover:bg-surface-secondary hover:text-text-primary'
                          }`}
                        >
                          <span>{stage.label}</span>
                        </button>
                        {index < PIPELINE_STAGES.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="font-mono text-[12px] text-border-strong select-none"
                          >
                            →
                          </span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-3.5 border-t border-border flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveScreen('monitor')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-text-primary hover:bg-text-primary/90 text-on-primary rounded-lg font-label text-[14px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
              >
                <span>Inspect regression cascade</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              {selectedDecision && (
                <button
                  type="button"
                  onClick={() => navigateToDecision(selectedDecision.id)}
                  className="px-3.5 py-2 rounded-lg border border-border bg-surface hover:bg-surface-hover font-label text-[14px] font-semibold text-primary-interaction hover:text-primary transition-colors whitespace-nowrap"
                >
                  Open {selectedDecision.id} dossier
                </button>
              )}
            </div>
          </div>

          {/* Right Panel (5 cols): Light-First Portfolio Exposure & Criterion Readiness Canvas */}
          <div className="lg:col-span-5 lg:border-l border-t lg:border-t-0 border-border flex flex-col">
            <DecisionExposureCanvas
              decisions={decisions}
              selectedDecisionId={selectedDecision?.id ?? null}
              onHoverDecision={setHoveredDecision}
              onSelectDecision={(dec) => setSelectedDecisionId(dec.id)}
              onOpenDecisionWorkspace={navigateToDecision}
            />
          </div>
        </div>
      </motion.section>

      {/* 4-Column Risk & Exposure KPI Strip */}
      <section
        aria-label="Decision summary metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch"
      >
        <article className="bg-surface border border-border rounded-xl p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-[14px] font-semibold text-text-secondary">
              Active decisions
            </h2>
            <Layers className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
          </header>
          <div>
            <p className="font-headline text-[34px] lg:text-[36px] leading-[1.1] font-bold text-text-primary tabular-nums">
              {activeCount}
            </p>
            <p className="font-mono text-[12px] text-text-secondary mt-1.5 tabular-nums">
              {reopenedCount} reopened · {evaluationCount} in evaluation
            </p>
          </div>
          <div
            className="flex items-center gap-1 h-2 w-full rounded-full overflow-hidden bg-surface-secondary"
            aria-hidden="true"
          >
            {reopenedCount > 0 && (
              <div
                className="h-full bg-critical rounded-full"
                style={{
                  width: `${Math.max(15, (reopenedCount / Math.max(activeCount, 1)) * 100)}%`,
                }}
              />
            )}
            {evaluationCount > 0 && (
              <div
                className="h-full bg-primary-interaction rounded-full"
                style={{
                  width: `${Math.max(15, (evaluationCount / Math.max(activeCount, 1)) * 100)}%`,
                }}
              />
            )}
          </div>
        </article>

        <article className="bg-surface border border-border rounded-xl p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-[14px] font-semibold text-text-secondary">
              Pending human gates
            </h2>
            <UserCheck className="w-4 h-4 text-warning shrink-0" aria-hidden="true" />
          </header>
          <div>
            <p className="font-headline text-[34px] lg:text-[36px] leading-[1.1] font-bold text-text-primary tabular-nums">
              {pendingReviewsTotal}
            </p>
            <p className="font-mono text-[12px] text-text-secondary mt-1.5 tabular-nums">
              {pendingDecisionGates} {pendingDecisionGates === 1 ? 'decision' : 'decisions'} ·{' '}
              {pendingExperiments} {pendingExperiments === 1 ? 'experiment' : 'experiments'}
            </p>
          </div>
          <div
            className="flex items-center gap-1 h-2 w-full rounded-full overflow-hidden bg-surface-secondary"
            aria-hidden="true"
          >
            {pendingDecisionGates > 0 && <div className="h-full flex-1 bg-warning rounded-full" />}
            {pendingExperiments > 0 && (
              <div className="h-full flex-1 bg-primary-interaction rounded-full" />
            )}
            {pendingReviewsTotal === 0 && <div className="h-full w-full bg-success rounded-full" />}
          </div>
        </article>

        <article
          className={`rounded-xl p-5 flex flex-col justify-between gap-3 transition-colors ${
            reopenedCount > 0
              ? 'bg-critical-container/45 border border-critical/35'
              : 'bg-surface border border-border'
          }`}
        >
          <header className="flex items-center justify-between gap-2">
            <h2
              className={`font-label text-[14px] font-semibold ${
                reopenedCount > 0 ? 'text-critical' : 'text-text-secondary'
              }`}
            >
              Requiring revalidation
            </h2>
            <AlertOctagon
              className={`w-4 h-4 shrink-0 ${
                reopenedCount > 0 ? 'text-critical' : 'text-success'
              }`}
              aria-hidden="true"
            />
          </header>
          <div>
            <p
              className={`font-headline text-[34px] lg:text-[36px] leading-[1.1] font-bold tabular-nums ${
                reopenedCount > 0 ? 'text-critical' : 'text-success'
              }`}
            >
              {reopenedCount}
            </p>
            <p
              className={`font-mono text-[12px] mt-1.5 ${
                reopenedCount > 0 ? 'text-on-critical-container font-medium' : 'text-text-secondary'
              }`}
            >
              {reopenedCount > 0
                ? 'Failing evidence gate active'
                : 'All tracked commitments verified'}
            </p>
          </div>
          <div
            className="flex items-center gap-1 h-2 w-full rounded-full overflow-hidden bg-surface-secondary"
            aria-hidden="true"
          >
            <div
              className={`h-full rounded-full w-full ${reopenedCount > 0 ? 'bg-critical' : 'bg-success'}`}
            />
          </div>
        </article>

        <article className="bg-surface border border-border rounded-xl p-5 flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-[14px] font-semibold text-text-secondary">
              Capital exposure
            </h2>
            <IndianRupee className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
          </header>
          <div>
            <p className="font-headline text-[32px] lg:text-[35px] leading-[1.1] font-bold text-text-primary tabular-nums">
              {formatINR(totalExposure)}
            </p>
            <p className="font-mono text-[12px] text-text-secondary mt-1.5 tabular-nums">
              {formatINR(regressionExposure)} exposed or paused
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <div
              className="flex h-2 w-full rounded-full overflow-hidden bg-surface-secondary"
              role="img"
              aria-label={`${formatINR(regressionExposure)} at risk, ${formatINR(safeExposure)} unaffected`}
            >
              {regressionExposure > 0 && (
                <div className="h-full bg-critical" style={{ width: `${riskExposurePct}%` }} />
              )}
              {safeExposure > 0 && (
                <div
                  className="h-full bg-border-strong"
                  style={{ width: `${100 - riskExposurePct}%` }}
                />
              )}
            </div>
            <div className="flex items-center justify-between font-mono text-[12px] text-text-secondary tabular-nums">
              <span className="text-on-critical-container font-semibold">
                {formatINR(regressionExposure)} at risk
              </span>
              <span>{formatINR(safeExposure)} safe</span>
            </div>
          </div>
        </article>
      </section>

      {/* Urgency-Ranked Attention Queue */}
      <section
        aria-label="Attention queue"
        className="bg-surface border border-border rounded-xl overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-surface border-b border-border flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="font-headline text-[19px] font-semibold text-text-primary">
              Attention queue
            </h2>
            <span className="font-mono text-[12px] text-text-secondary">Ranked by urgency</span>
          </div>
          <span className="font-mono text-[12px] font-semibold text-text-secondary tabular-nums">
            {regressionDecisions.length + approvalExperiments.length} open
          </span>
        </div>

        <div className="divide-y divide-border">
          {regressionDecisions.map((dec) => {
            const failNote =
              dec.acceptanceCriteria.find((c) => c.status === 'FAIL')?.causalSummary ??
              dec.consequencesSummary;
            return (
              <div
                key={dec.id}
                className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-critical-container/30"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span
                    role="status"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-critical-container text-on-critical-container border border-critical/25 font-mono text-[12px] font-semibold shrink-0 mt-0.5"
                  >
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>REGRESSION</span>
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="font-title text-[16px] font-semibold text-text-primary">
                        {dec.shortTitle}
                      </h3>
                      <span className="font-mono text-[12px] text-text-secondary tabular-nums">
                        {dec.id} · {formatINR(dec.budget)} · {dec.timeline}
                      </span>
                    </div>
                    <p className="font-body text-[15px] leading-[1.55] text-text-secondary mt-1 max-w-prose">
                      {failNote}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveScreen('monitor')}
                    className="inline-flex items-center justify-center px-3.5 py-2 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[14px] font-medium transition-colors whitespace-nowrap shrink-0"
                  >
                    Inspect impact
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToDecision(dec.id)}
                    className="inline-flex items-center justify-center px-3.5 py-2 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[14px] font-medium transition-colors whitespace-nowrap shrink-0"
                  >
                    Review decision
                  </button>
                </div>
              </div>
            );
          })}

          {approvalExperiments.map((exp) => (
            <div
              key={exp.id}
              className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-surface"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span
                  role="status"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-warning-container text-on-warning-container border border-warning/25 font-mono text-[12px] font-semibold shrink-0 mt-0.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>APPROVAL</span>
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="font-title text-[16px] font-semibold text-text-primary">
                      {exp.title}
                    </h3>
                    <span className="font-mono text-[12px] text-text-secondary tabular-nums">
                      {exp.id} · {exp.budgetCap} · {exp.duration}
                    </span>
                  </div>
                  <p className="font-body text-[15px] leading-[1.55] text-text-secondary mt-1 max-w-prose">
                    {exp.description} Requires founder approval before activating participant link.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => navigateToExperiment(exp.id)}
                  className="inline-flex items-center justify-center px-3.5 py-2 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[14px] font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  Approve experiment
                </button>
              </div>
            </div>
          ))}

          {regressionDecisions.length === 0 && approvalExperiments.length === 0 && (
            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 bg-success-container/35">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-success shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-title text-[16px] font-semibold text-text-primary">
                    No urgent regressions or pending approvals
                  </p>
                  <p className="font-body text-[15px] text-text-secondary">
                    All active commitments and experiments are up to date.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveScreen('decisions')}
                className="px-3.5 py-2 bg-surface hover:bg-surface-hover border border-border rounded-lg text-[14px] font-medium text-text-primary whitespace-nowrap"
              >
                Open workspace
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Active Decisions Table with Segmented Filter */}
      <section aria-label="Active decisions">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="font-headline text-[19px] font-semibold text-text-primary">
              Active decisions
            </h2>
            <div
              role="tablist"
              aria-label="Filter decisions by status"
              className="inline-flex flex-wrap items-center p-1 bg-surface-secondary rounded-lg border border-border gap-0.5"
            >
              {(
                [
                  { id: 'ALL', label: `All (${decisions.length})` },
                  { id: 'REVALIDATION', label: 'Revalidation' },
                  { id: 'NEEDS REVIEW', label: 'Needs review' },
                  { id: 'OTHER', label: 'Paused / Approved' },
                ] as Array<{ id: DecisionFilter; label: string }>
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`relative px-3 py-1.5 rounded-md font-label text-[14px] font-medium transition-colors whitespace-nowrap ${
                      active ? 'text-text-primary' : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="overview-decision-filter"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 bg-surface rounded-md border border-border"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveScreen('decisions')}
            className="px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-hover font-label text-[14px] font-semibold text-primary-interaction hover:text-primary"
          >
            Open workspace
          </button>
        </div>

        <div className="bg-surface border border-border rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead className="bg-surface-secondary/70 border-b border-border">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-[12px] font-semibold uppercase tracking-[0.04em] text-text-secondary"
                >
                  Decision
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-[12px] font-semibold uppercase tracking-[0.04em] text-text-secondary"
                >
                  Acceptance tests
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-[12px] font-semibold uppercase tracking-[0.04em] text-text-secondary"
                >
                  Status
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-[12px] font-semibold uppercase tracking-[0.04em] text-text-secondary text-right"
                >
                  Exposure
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-[12px] font-semibold uppercase tracking-[0.04em] text-text-secondary text-right"
                >
                  Next action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredDecisions.map((dec) => {
                const passCount = dec.acceptanceCriteria.filter((c) => c.status === 'PASS').length;
                const failCount = dec.acceptanceCriteria.filter((c) => c.status === 'FAIL').length;
                const reviewCount = dec.acceptanceCriteria.filter(
                  (c) => c.status === 'REVIEW'
                ).length;
                const unknownCount = dec.acceptanceCriteria.filter(
                  (c) => c.status === 'UNKNOWN'
                ).length;
                const total = dec.acceptanceCriteria.length;

                let testSummary = `${passCount}/${total} PASS`;
                if (failCount > 0) testSummary += ` · ${failCount} FAIL`;
                if (reviewCount > 0) testSummary += ` · ${reviewCount} REVIEW`;
                if (unknownCount > 0) testSummary += ` · ${unknownCount} UNKNOWN`;

                return (
                  <tr
                    key={dec.id}
                    onMouseEnter={() => setHoveredDecision(dec)}
                    onMouseLeave={() => setHoveredDecision(null)}
                    onClick={() => setSelectedDecisionId(dec.id)}
                    className={`cursor-pointer transition-colors duration-150 ${
                      selectedDecision?.id === dec.id
                        ? 'bg-primary-container/30'
                        : 'hover:bg-surface-hover'
                    }`}
                  >
                    <td className="px-4 py-3.5">
                      <span className="block text-[15px] font-semibold text-text-primary">
                        {dec.shortTitle}
                      </span>
                      <span className="font-mono text-[12px] text-text-secondary">
                        {dec.id} · {dec.subtitle}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums">
                      <div className="flex items-center gap-2.5">
                        <div className="flex items-center gap-1" aria-hidden="true">
                          {dec.acceptanceCriteria.map((ac) => (
                            <span
                              key={ac.id}
                              className={`w-3 h-2 rounded-[2px] ${
                                ac.status === 'PASS'
                                  ? 'bg-success'
                                  : ac.status === 'FAIL'
                                    ? 'bg-critical'
                                    : ac.status === 'REVIEW'
                                      ? 'bg-warning'
                                      : 'bg-border-strong'
                              }`}
                            />
                          ))}
                        </div>
                        <span
                          className={`text-[12px] font-medium ${
                            dec.status === 'PAUSED' ? 'text-text-secondary' : 'text-text-primary'
                          }`}
                        >
                          {testSummary}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <DecisionStatusBadge status={dec.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-[14px] font-semibold text-text-primary tabular-nums">
                      {formatINR(dec.budget)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (dec.nextActionTarget === 'monitor') {
                            setActiveScreen('monitor');
                          } else {
                            navigateToDecision(dec.id);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-hover font-label text-[14px] font-semibold text-primary-interaction hover:text-primary whitespace-nowrap"
                      >
                        {dec.nextActionLabel}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom 2-Column Audit & Alerts Feed */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 bg-surface border border-border rounded-xl p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
            <h2 className="font-headline text-[18px] font-semibold text-text-primary">
              Recent evidence-change alerts
            </h2>
            <button
              type="button"
              onClick={() => setActiveScreen('monitor')}
              className="px-3 py-1 rounded-lg border border-border bg-surface hover:bg-surface-hover font-label text-[14px] font-semibold text-primary-interaction hover:text-primary shrink-0"
            >
              Open monitor
            </button>
          </div>
          <ul className="divide-y divide-border">
            {alerts.map((alert) => (
              <li
                key={alert.id}
                className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="font-body text-[15px] font-medium text-text-primary">
                    {alert.title}
                  </p>
                  <p className="font-body text-[14px] text-text-secondary mt-0.5">{alert.meta}</p>
                </div>
                <span className="font-mono text-[12px] text-text-muted shrink-0 tabular-nums pt-0.5">
                  {alert.timeAgo}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-6 bg-surface border border-border rounded-xl p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
            <h2 className="font-headline text-[18px] font-semibold text-text-primary flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span>Autonomous agent activity</span>
            </h2>
            <span className="font-mono text-[12px] text-text-secondary shrink-0">
              {activity.length} events
            </span>
          </div>
          <ul className="divide-y divide-border">
            {activity.slice(0, 5).map((item, idx) => (
              <li
                key={`${item.id}-${idx}`}
                className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="font-body text-[15px] font-medium text-text-primary truncate">
                    {item.title}
                  </p>
                  <p className="font-mono text-[12px] text-text-secondary truncate mt-0.5">
                    {item.meta}
                  </p>
                </div>
                <span className="font-mono text-[12px] text-text-muted tabular-nums shrink-0 pt-0.5">
                  {item.timestamp}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
};
