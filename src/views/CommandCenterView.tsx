import React, { Component, Suspense, lazy, useState } from 'react';
import { motion } from 'motion/react';
import {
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
import { Decision, ScreenView } from '../types';

const LivingDecisionCore3D = lazy(() => import('../components/LivingDecisionCore3D'));

class Core3DErrorBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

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

  const [selectedDecisionId, setSelectedDecisionId] = useState<string>('DEC-01');
  const [hoveredDecision, setHoveredDecision] = useState<Decision | null>(null);
  const [statusFilter, setStatusFilter] = useState<DecisionFilter>('ALL');

  // Dynamic metrics derived from authoritative backend state
  const activeCount = decisions.filter((d) => d.status !== 'REJECTED').length;
  const reopenedCount = decisions.filter((d) => d.status === 'REVALIDATION').length;
  const evaluationCount = Math.max(0, activeCount - reopenedCount);
  const pendingDecisionGates = decisions.filter(
    (d) => d.status === 'REVALIDATION' || d.status === 'NEEDS REVIEW'
  ).length;
  const pendingExperiments = experiments.filter((e) => e.status === 'AWAITING APPROVAL').length;
  const pendingReviewsTotal = (pendingDecisionGates > 0 ? 1 : 0) + (pendingExperiments > 0 ? 1 : 0);

  const totalExposure = decisions
    .filter((d) => d.status !== 'REJECTED')
    .reduce((sum, d) => sum + d.budget, 0);
  const regressionExposure = decisions
    .filter((d) => d.status === 'REVALIDATION')
    .reduce((sum, d) => sum + d.budget, 0);
  const safeExposure = Math.max(0, totalExposure - regressionExposure);
  const riskExposurePct = totalExposure > 0 ? Math.round((regressionExposure / totalExposure) * 100) : 0;

  const regressionDecisions = decisions.filter((d) => d.status === 'REVALIDATION');
  const approvalExperiments = experiments.filter((e) => e.status === 'AWAITING APPROVAL');

  const filteredDecisions = decisions.filter((d) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'REVALIDATION') return d.status === 'REVALIDATION';
    if (statusFilter === 'NEEDS REVIEW') return d.status === 'NEEDS REVIEW';
    return d.status !== 'REVALIDATION' && d.status !== 'NEEDS REVIEW';
  });

  // Synced decision shown in the Left Triage Panel (updated when user clicks any 3D node)
  const selectedDecision =
    decisions.find((d) => d.id === selectedDecisionId) ??
    regressionDecisions[0] ??
    decisions[0];

  const isSelectedRegression = selectedDecision?.status === 'REVALIDATION';
  const isSelectedPaused = selectedDecision?.status === 'PAUSED' || selectedDecision?.status === 'DEFERRED';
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
    ? `${linkedExp.id} ready (${linkedExp.responsesCurrent}/${linkedExp.responsesTarget} responses)`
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

  const coreFallback = (
    <div
      className="w-full h-full min-h-[340px] flex flex-col items-center justify-center p-6 text-center rounded-xl border border-slate-800"
      style={{ background: 'radial-gradient(circle at 50% 45%, #1E293B 0%, #0F172A 70%)' }}
    >
      <span className="font-mono text-[11px] font-semibold text-slate-200 tracking-[0.06em]">
        DECISION SPACE · KINETIC RADAR
      </span>
      <span className="font-mono text-[10px] text-slate-400 mt-1.5">
        {activeCount} active commitments · {reopenedCount} alert
      </span>
    </div>
  );

  return (
    <main className="flex-1 p-4 lg:p-6 max-w-[1320px] w-full mx-auto flex flex-col gap-5 min-w-0">
      {/* Main Hero Split Workspace Card (60% Left Triage Panel / 40% Right Interactive 3D Spatial Viewport) */}
      <motion.section
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        aria-label="Decision Regression & Dependency Map"
        className="bg-surface border border-border rounded-2xl shadow-xs overflow-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Panel (~58-60%): Visual Storytelling & Actionable Triage */}
          <div className="lg:col-span-7 p-6 lg:p-7 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-4">
              {/* Header Eyebrow + Live Sync Indicator */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.08em] text-primary-interaction uppercase">
                    LIVING DECISION CORE
                  </span>
                  <span className="text-border-strong" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-text-secondary tabular-nums">
                    <span className="relative flex h-2 w-2" aria-hidden="true">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-60" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-success" />
                    </span>
                    <span>Synced {lastSynced}</span>
                  </span>
                </div>

                {selectedDecision && (
                  <span className="font-mono text-[11px] text-text-muted tabular-nums">
                    {formatINR(selectedDecision.budget)} · {selectedDecision.timeline}
                  </span>
                )}
              </div>

              {/* Actionable Triage Headline */}
              <div>
                <h2 className="font-headline text-[24px] lg:text-[26px] leading-[1.2] tracking-[-0.025em] font-bold text-text-primary text-balance">
                  {triageHeadline}
                </h2>
              </div>

              {/* Embedded Alert Callout Box (Synced with 3D Node Selection) */}
              {selectedDecision && (
                <div
                  className={`rounded-xl border p-4 transition-colors duration-150 ${
                    isSelectedRegression
                      ? 'bg-[#FEF2F2] border-[#FECACA]'
                      : isSelectedPaused
                        ? 'bg-[#FFFBEB] border-[#FDE68A]'
                        : isSelectedHealthy
                          ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                          : 'bg-surface-secondary/70 border-border'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[12px] font-semibold text-text-primary shrink-0">
                        {selectedDecision.id}:
                      </span>
                      <span className="font-title text-[14px] font-semibold text-text-primary truncate">
                        {selectedDecision.shortTitle}
                      </span>
                    </div>

                    <span
                      role="status"
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-mono text-[10px] font-semibold tracking-[0.04em] uppercase whitespace-nowrap shrink-0 ${
                        isSelectedRegression
                          ? 'bg-[#DC2626] text-white'
                          : isSelectedPaused
                            ? 'bg-[#D97706] text-white'
                            : isSelectedHealthy
                              ? 'bg-[#059669] text-white'
                              : 'bg-primary-interaction text-white'
                      }`}
                    >
                      {isSelectedRegression
                        ? 'REVALIDATION REQUIRED'
                        : isSelectedPaused
                          ? 'PAUSED · DEPENDENT'
                          : isSelectedHealthy
                            ? 'GATE VERIFIED'
                            : 'NEEDS REVIEW'}
                    </span>
                  </div>

                  {/* Sub-Metadata Row (Dependency & Resource Available) */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-text-secondary mb-2.5">
                    <span className="inline-flex items-center gap-1.5">
                      <GitBranch className="w-3 h-3 text-text-muted shrink-0" aria-hidden="true" />
                      <strong className="font-semibold text-text-primary">Dependency:</strong>
                      <span>{dependencyMeta}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-text-muted shrink-0" aria-hidden="true" />
                      <strong className="font-semibold text-text-primary">Resource available:</strong>
                      <span>{resourceMeta}</span>
                    </span>
                  </div>

                  {/* Concise 2-Line Operational Context */}
                  <p className="font-body text-[13px] leading-[1.5] text-text-secondary line-clamp-2">
                    FounderOps continuously verifies real-world evidence and detects invalidated
                    commitments in real time.{' '}
                    {selectedDecision.acceptanceCriteria.find((c) => c.status === 'FAIL')
                      ?.causalSummary ?? selectedDecision.consequencesSummary}
                  </p>
                </div>
              )}

              {/* Interactive 6-Stage Horizontal Pipeline Stepper */}
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[10px] font-medium tracking-[0.06em] text-text-muted uppercase">
                  Decision Lifecycle Pipeline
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
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction ${
                            isCrimsonAlertStage
                              ? 'bg-[#FEF2F2] border-[#DC2626] text-[#B91C1C] font-semibold shadow-2xs'
                              : isActiveStage
                                ? 'bg-primary-container border-primary-interaction text-primary font-semibold'
                                : 'bg-surface border-border text-text-secondary hover:bg-surface-secondary hover:text-text-primary'
                          }`}
                        >
                          {isCrimsonAlertStage && (
                            <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#DC2626] opacity-75" />
                              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#DC2626]" />
                            </span>
                          )}
                          <span>{stage.label}</span>
                        </button>
                        {index < PIPELINE_STAGES.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="font-mono text-[11px] text-border-strong select-none"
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

            {/* Single High-Contrast Primary Card CTA (No duplicate + New decision button) */}
            <div className="pt-2 border-t border-border/80 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveScreen('monitor')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0F172A] hover:bg-[#1E293B] text-white rounded-lg font-label text-[13px] font-semibold shadow-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
              >
                <span>Inspect regression cascade</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              {selectedDecision && (
                <button
                  type="button"
                  onClick={() => navigateToDecision(selectedDecision.id)}
                  className="font-label text-[12px] font-semibold text-primary-interaction hover:text-primary transition-colors whitespace-nowrap"
                >
                  Open {selectedDecision.id} dossier
                </button>
              )}
            </div>
          </div>

          {/* Right Panel (~40-42%): 10/10 Kinetic 3D Spatial Core */}
          <div className="lg:col-span-5 p-3 lg:p-4 bg-[#0B1120] lg:border-l border-t lg:border-t-0 border-border flex flex-col">
            <Core3DErrorBoundary fallback={coreFallback}>
              <Suspense fallback={coreFallback}>
                <LivingDecisionCore3D
                  decisions={decisions}
                  selectedDecisionId={selectedDecision?.id ?? null}
                  hoveredDecisionId={hoveredDecision?.id ?? null}
                  onHoverDecision={setHoveredDecision}
                  onSelectDecision={(dec) => setSelectedDecisionId(dec.id)}
                  onOpenDecisionWorkspace={navigateToDecision}
                />
              </Suspense>
            </Core3DErrorBoundary>
          </div>
        </div>
      </motion.section>

      {/* Bottom 4-Column KPI Strip with Embedded Micro-Visualizations & Alert Hierarchy */}
      <section
        aria-label="Decision summary metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch"
      >
        {/* 1. Active decisions */}
        <article className="bg-surface border border-border rounded-xl p-4 shadow-2xs flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-[12px] font-semibold text-text-secondary">
              Active decisions
            </h2>
            <Layers className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
          </header>
          <div>
            <p className="font-headline text-[28px] leading-[32px] font-bold text-text-primary tabular-nums">
              {activeCount}
            </p>
            <p className="font-mono text-[11px] text-text-secondary mt-1 tabular-nums">
              {reopenedCount} reopened, {evaluationCount} in evaluation
            </p>
          </div>
          {/* Segmented Horizontal Progress Bar */}
          <div className="flex items-center gap-1 h-1.5 w-full rounded-full overflow-hidden bg-surface-secondary" aria-hidden="true">
            {reopenedCount > 0 && (
              <div
                className="h-full bg-[#DC2626] rounded-full"
                style={{ width: `${Math.max(15, (reopenedCount / Math.max(activeCount, 1)) * 100)}%` }}
              />
            )}
            {evaluationCount > 0 && (
              <div
                className="h-full bg-primary-interaction rounded-full"
                style={{ width: `${Math.max(15, (evaluationCount / Math.max(activeCount, 1)) * 100)}%` }}
              />
            )}
          </div>
        </article>

        {/* 2. Pending reviews */}
        <article className="bg-surface border border-border rounded-xl p-4 shadow-2xs flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-[12px] font-semibold text-text-secondary">
              Pending reviews
            </h2>
            <UserCheck className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
          </header>
          <div>
            <p className="font-headline text-[28px] leading-[32px] font-bold text-text-primary tabular-nums">
              {pendingReviewsTotal}
            </p>
            <p className="font-mono text-[11px] text-text-secondary mt-1 tabular-nums">
              {pendingDecisionGates > 0 ? '1 decision gate' : '0 decision gates'}, {pendingExperiments}{' '}
              {pendingExperiments === 1 ? 'experiment' : 'experiments'}
            </p>
          </div>
          {/* Segmented Horizontal Progress Bar */}
          <div className="flex items-center gap-1 h-1.5 w-full rounded-full overflow-hidden bg-surface-secondary" aria-hidden="true">
            {pendingDecisionGates > 0 && <div className="h-full flex-1 bg-[#D97706] rounded-full" />}
            {pendingExperiments > 0 && <div className="h-full flex-1 bg-primary-interaction rounded-full" />}
            {pendingReviewsTotal === 0 && <div className="h-full w-full bg-[#059669] rounded-full" />}
          </div>
        </article>

        {/* 3. Requiring revalidation (Elevated Alert State) */}
        <article
          className={`rounded-xl p-4 shadow-2xs flex flex-col justify-between gap-3 transition-colors ${
            reopenedCount > 0
              ? 'bg-[#FEF2F2]/60 border-[1.5px] border-[#FCA5A5]'
              : 'bg-surface border border-border'
          }`}
        >
          <header className="flex items-center justify-between gap-2">
            <h2
              className={`font-label text-[12px] font-semibold ${
                reopenedCount > 0 ? 'text-[#DC2626]' : 'text-text-secondary'
              }`}
            >
              Requiring revalidation
            </h2>
            <AlertOctagon
              className={`w-4 h-4 shrink-0 ${
                reopenedCount > 0 ? 'text-[#DC2626]' : 'text-[#059669]'
              }`}
              aria-hidden="true"
            />
          </header>
          <div>
            <p
              className={`font-headline text-[28px] leading-[32px] font-bold tabular-nums ${
                reopenedCount > 0 ? 'text-[#DC2626]' : 'text-[#059669]'
              }`}
            >
              {reopenedCount}
            </p>
            <p
              className={`font-mono text-[11px] mt-1 ${
                reopenedCount > 0 ? 'text-[#B91C1C]' : 'text-text-secondary'
              }`}
            >
              {reopenedCount > 0 ? 'Pilot commitment withdrawn' : 'All criteria passing'}
            </p>
          </div>
          <div
            className="flex items-center gap-1 h-1.5 w-full rounded-full overflow-hidden bg-[#FECACA]/60"
            aria-hidden="true"
          >
            <div
              className={`h-full rounded-full ${reopenedCount > 0 ? 'bg-[#DC2626] w-full' : 'bg-[#059669] w-full'}`}
            />
          </div>
        </article>

        {/* 4. Capital exposure (Stacked Dual-Color Risk vs Safe Bar Chart) */}
        <article className="bg-surface border border-border rounded-xl p-4 shadow-2xs flex flex-col justify-between gap-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-label text-[12px] font-semibold text-text-secondary">
              Capital exposure
            </h2>
            <IndianRupee className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
          </header>
          <div>
            <p className="font-headline text-[28px] leading-[32px] font-bold text-text-primary tabular-nums">
              {formatINR(totalExposure)}
            </p>
            <p className="font-mono text-[11px] text-text-secondary mt-1 tabular-nums">
              {formatINR(regressionExposure)} linked to regression
            </p>
          </div>
          {/* Stacked Dual-Color Bar Chart: At Risk (Amber/Crimson) vs Safe (Slate) */}
          <div className="flex flex-col gap-1">
            <div
              className="flex h-1.5 w-full rounded-full overflow-hidden bg-slate-200"
              role="img"
              aria-label={`${formatINR(regressionExposure)} at risk, ${formatINR(safeExposure)} unaffected`}
            >
              {regressionExposure > 0 && (
                <div
                  className="h-full bg-[#DC2626]"
                  style={{ width: `${riskExposurePct}%` }}
                />
              )}
              {safeExposure > 0 && (
                <div
                  className="h-full bg-slate-400"
                  style={{ width: `${100 - riskExposurePct}%` }}
                />
              )}
            </div>
            <div className="flex items-center justify-between font-mono text-[10px] text-text-muted tabular-nums">
              <span className="text-[#B91C1C] font-medium">{formatINR(regressionExposure)} at risk</span>
              <span>{formatINR(safeExposure)} safe</span>
            </div>
          </div>
        </article>
      </section>

      {/* Attention Queue */}
      <section
        aria-label="Attention queue"
        className="bg-surface border border-border rounded-xl shadow-2xs overflow-hidden"
      >
        <div className="px-5 py-3 bg-surface border-b border-border flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <h2 className="font-headline text-[14px] font-semibold text-text-primary">
              Attention queue
            </h2>
            <span className="font-mono text-[11px] text-text-muted">Ranked by urgency</span>
          </div>
          <span className="font-mono text-[11px] text-text-secondary tabular-nums">
            {regressionDecisions.length + approvalExperiments.length} open
          </span>
        </div>

        <div className="divide-y divide-border">
          {regressionDecisions.map((dec) => (
            <div
              key={dec.id}
              className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#FEF2F2]/35"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span
                  role="status"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] font-mono text-[10px] font-semibold shrink-0 mt-0.5"
                >
                  <XCircle className="w-3 h-3" aria-hidden="true" />
                  <span>REGRESSION</span>
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-title text-[14px] font-semibold text-text-primary">
                      {dec.shortTitle}
                    </h3>
                    <span className="font-mono text-[11px] text-text-secondary tabular-nums">
                      {dec.id} · {formatINR(dec.budget)} · {dec.timeline}
                    </span>
                  </div>
                  <p className="font-body text-[13px] text-text-secondary mt-0.5 max-w-prose">
                    DentCare Clinic withdrew their pilot commitment. Verified pilot count dropped
                    from 3 to 2, failing acceptance criterion AC-04.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveScreen('monitor')}
                  className="inline-flex items-center justify-center px-3 py-1.5 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[12px] font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  Inspect impact
                </button>
                <button
                  type="button"
                  onClick={() => navigateToDecision(dec.id)}
                  className="inline-flex items-center justify-center px-3 py-1.5 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[12px] font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  Review decision
                </button>
              </div>
            </div>
          ))}

          {approvalExperiments.map((exp) => (
            <div
              key={exp.id}
              className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-surface"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span
                  role="status"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] font-mono text-[10px] font-semibold shrink-0 mt-0.5"
                >
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                  <span>APPROVAL</span>
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-title text-[14px] font-semibold text-text-primary">
                      {exp.title}
                    </h3>
                    <span className="font-mono text-[11px] text-text-secondary tabular-nums">
                      {exp.id} · {exp.budgetCap} · {exp.duration}
                    </span>
                  </div>
                  <p className="font-body text-[13px] text-text-secondary mt-0.5 max-w-prose">
                    Prepared to recover 1 verified dental clinic pilot commitment. Requires founder
                    approval before activating the public interview token.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => navigateToExperiment(exp.id)}
                  className="inline-flex items-center justify-center px-3 py-1.5 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[12px] font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  Approve experiment
                </button>
              </div>
            </div>
          ))}

          {regressionDecisions.length === 0 && approvalExperiments.length === 0 && (
            <div className="px-5 py-4 flex items-center justify-between gap-4 bg-[#ECFDF5]/40">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-title text-[14px] font-semibold text-text-primary">
                    No urgent regressions or pending approvals
                  </p>
                  <p className="font-body text-[12px] text-text-secondary">
                    All active commitments and experiments are up to date.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveScreen('decisions')}
                className="px-3 py-1.5 bg-surface hover:bg-surface-hover border border-border rounded-lg text-[12px] font-medium text-text-primary whitespace-nowrap"
              >
                Open workspace
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Active Decisions Table with Segmented Filter */}
      <section aria-label="Active decisions">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="font-headline text-[15px] font-semibold text-text-primary">
              Active decisions
            </h2>
            <div
              role="tablist"
              aria-label="Filter decisions by status"
              className="inline-flex items-center p-0.5 bg-surface-secondary rounded-lg border border-border"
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
                    className={`relative px-2.5 py-1 rounded-md font-label text-[11px] font-medium transition-colors whitespace-nowrap ${
                      active ? 'text-text-primary' : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="overview-decision-filter"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 bg-surface rounded-md shadow-2xs border border-border/80"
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
            className="font-label text-[12px] font-semibold text-primary-interaction hover:text-primary"
          >
            Open workspace
          </button>
        </div>

        <div className="bg-surface border border-border rounded-xl overflow-x-auto shadow-2xs">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead className="bg-surface-secondary/70 border-b border-border">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-label text-[11px] font-semibold uppercase tracking-[0.04em] text-text-secondary">
                  Decision
                </th>
                <th scope="col" className="px-4 py-2.5 font-label text-[11px] font-semibold uppercase tracking-[0.04em] text-text-secondary">
                  Acceptance tests
                </th>
                <th scope="col" className="px-4 py-2.5 font-label text-[11px] font-semibold uppercase tracking-[0.04em] text-text-secondary">
                  Status
                </th>
                <th scope="col" className="px-4 py-2.5 font-label text-[11px] font-semibold uppercase tracking-[0.04em] text-text-secondary text-right">
                  Exposure
                </th>
                <th scope="col" className="px-4 py-2.5 font-label text-[11px] font-semibold uppercase tracking-[0.04em] text-text-secondary text-right">
                  Next action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredDecisions.map((dec) => {
                const passCount = dec.acceptanceCriteria.filter((c) => c.status === 'PASS').length;
                const failCount = dec.acceptanceCriteria.filter((c) => c.status === 'FAIL').length;
                const reviewCount = dec.acceptanceCriteria.filter((c) => c.status === 'REVIEW').length;
                const unknownCount = dec.acceptanceCriteria.filter((c) => c.status === 'UNKNOWN').length;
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
                      selectedDecision?.id === dec.id ? 'bg-primary-container/25' : 'hover:bg-surface-hover'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <span className="block text-[13px] font-semibold text-text-primary">
                        {dec.shortTitle}
                      </span>
                      <span className="font-mono text-[11px] text-text-secondary">
                        {dec.id} · {dec.subtitle}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-0.5" aria-hidden="true">
                          {dec.acceptanceCriteria.map((ac) => (
                            <span
                              key={ac.id}
                              className={`w-2.5 h-1.5 rounded-[2px] ${
                                ac.status === 'PASS'
                                  ? 'bg-[#059669]'
                                  : ac.status === 'FAIL'
                                    ? 'bg-[#DC2626]'
                                    : ac.status === 'REVIEW'
                                      ? 'bg-[#D97706]'
                                      : 'bg-border-strong'
                              }`}
                            />
                          ))}
                        </div>
                        <span
                          className={`text-[11px] font-medium ${
                            dec.status === 'PAUSED' ? 'text-text-secondary' : 'text-text-primary'
                          }`}
                        >
                          {testSummary}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <DecisionStatusBadge status={dec.status} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[12px] font-semibold text-text-primary tabular-nums">
                      {formatINR(dec.budget)}
                    </td>
                    <td className="px-4 py-3 text-right">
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
                        className="font-label text-[12px] font-semibold text-primary-interaction hover:text-primary whitespace-nowrap"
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

      {/* Bottom 2-Column Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 bg-surface border border-border rounded-xl p-5 shadow-2xs flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-[14px] font-semibold text-text-primary">
              Recent evidence-change alerts
            </h2>
            <button
              type="button"
              onClick={() => setActiveScreen('monitor')}
              className="font-label text-[12px] font-semibold text-primary-interaction hover:text-primary shrink-0"
            >
              Open monitor
            </button>
          </div>
          <ul className="divide-y divide-border">
            {alerts.map((alert) => (
              <li
                key={alert.id}
                className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="font-body text-[13px] font-medium text-text-primary">
                    {alert.title}
                  </p>
                  <p className="font-body text-[12px] text-text-secondary">{alert.meta}</p>
                </div>
                <span className="font-mono text-[11px] text-text-muted shrink-0 tabular-nums">
                  {alert.timeAgo}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-6 bg-surface border border-border rounded-xl p-5 shadow-2xs flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-[14px] font-semibold text-text-primary">
              Recent agent activity
            </h2>
            <span className="font-mono text-[11px] text-text-muted shrink-0">
              Audit log
            </span>
          </div>
          <ul className="divide-y divide-border">
            {activity.slice(0, 4).map((item, idx) => (
              <li
                key={`${item.id}-${idx}`}
                className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="font-body text-[13px] text-text-primary truncate">{item.title}</p>
                  <p className="font-mono text-[11px] text-text-secondary truncate">{item.meta}</p>
                </div>
                <span className="font-mono text-[11px] text-text-muted tabular-nums shrink-0">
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
