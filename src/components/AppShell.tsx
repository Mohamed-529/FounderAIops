import React, { useState } from 'react';
import {
  Bell,
  ChevronsUpDown,
  FlaskConical,
  GitFork,
  HelpCircle,
  LayoutDashboard,
  Menu,
  Monitor,
  Plus,
  RotateCcw,
  Scale,
  Shuffle,
  Smartphone,
  X,
} from 'lucide-react';
import { useFounderOps } from '../context/FounderOpsContext';
import { ScreenView } from '../types';

const SCREEN_TITLES: Record<Exclude<ScreenView, 'interview'>, string> = {
  overview: 'Command Center',
  decisions: 'Decision Workspace',
  experiments: 'Experiment Lab',
  monitor: 'Decision Monitor',
};

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const {
    activeScreen,
    setActiveScreen,
    setIsNewDecisionOpen,
    decisions,
    experiments,
    alerts,
    navigateToDecision,
    resetDemoData,
  } = useFounderOps();

  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [compactDevicePreview, setCompactDevicePreview] = useState(false);
  const [remixFeedback, setRemixFeedback] = useState(false);
  const [infoModal, setInfoModal] = useState<'controls' | 'help' | null>(null);

  const pendingDecisionCount = decisions.filter(
    (d) => d.status === 'REVALIDATION' || d.status === 'NEEDS REVIEW'
  ).length;
  const awaitingExperimentCount = experiments.filter(
    (e) => e.status === 'AWAITING APPROVAL'
  ).length;
  const hasActiveRegression = decisions.some((d) => d.status === 'REVALIDATION');

  const navItems: Array<{
    id: Exclude<ScreenView, 'interview'>;
    label: string;
    icon: React.ReactNode;
    badgeCount?: number;
    hasRegressionDot?: boolean;
  }> = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'decisions',
      label: 'Decisions',
      icon: <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />,
      badgeCount: pendingDecisionCount,
    },
    {
      id: 'experiments',
      label: 'Experiments',
      icon: <FlaskConical className="w-4 h-4 shrink-0" aria-hidden="true" />,
      badgeCount: awaitingExperimentCount,
    },
    {
      id: 'monitor',
      label: 'Monitor',
      icon: <GitFork className="w-4 h-4 shrink-0" aria-hidden="true" />,
      hasRegressionDot: hasActiveRegression,
    },
  ];

  const handleNavClick = (id: Exclude<ScreenView, 'interview'>) => {
    setActiveScreen(id);
    setMobileNavOpen(false);
  };

  const handleRemixScenario = () => {
    resetDemoData();
    setRemixFeedback(true);
    window.setTimeout(() => setRemixFeedback(false), 1800);
  };

  const pageTitle =
    activeScreen === 'interview'
      ? 'Customer Interview'
      : SCREEN_TITLES[activeScreen];

  const renderSidebarContent = () => (
    <>
      <div>
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-border">
          <svg className="w-6 h-6 shrink-0" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect width="28" height="28" rx="6" fill="#0F172A" />
            <rect x="6" y="7" width="16" height="3.2" rx="1.2" fill="#FFFFFF" />
            <rect x="6" y="12.4" width="11" height="3.2" rx="1.2" fill="#A5B4FC" />
            <rect x="6" y="17.8" width="16" height="3.2" rx="1.2" fill="#4F46E5" />
          </svg>
          <div className="min-w-0">
            <span className="block font-headline text-[14px] font-semibold text-text-primary leading-tight tracking-[-0.015em]">
              FounderOps
            </span>
            <span className="block font-mono text-[10px] font-medium tracking-[0.03em] text-text-secondary truncate">
              DentalOps · Workspace
            </span>
          </div>
        </div>

        <nav aria-label="Primary navigation" className="p-2.5 flex flex-col gap-1">
          {navItems.map((item) => {
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg font-label text-[13px] font-medium transition-colors duration-150 whitespace-nowrap border ${
                  isActive
                    ? 'bg-primary-container/80 border-primary-interaction/20 text-primary'
                    : 'border-transparent text-text-secondary hover:bg-surface-secondary hover:text-text-primary'
                }`}
              >
                <span className="flex items-center gap-2">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span
                    role="status"
                    className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded bg-surface text-text-primary border border-border font-mono text-[10px] font-semibold tabular-nums"
                  >
                    {item.badgeCount}
                  </span>
                )}
                {item.hasRegressionDot && (
                  <span
                    role="status"
                    aria-label="Regression alert active"
                    className="inline-block w-1.5 h-1.5 rounded-full bg-critical"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-2.5 border-t border-border">
        <button
          type="button"
          onClick={() => setProfileOpen((o) => !o)}
          className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-surface-secondary transition-colors duration-150 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-full bg-primary-interaction text-on-primary-interaction flex items-center justify-center font-label text-[11px] font-semibold shrink-0">
              AM
            </div>
            <div className="min-w-0">
              <span className="block font-label text-[12px] font-semibold text-text-primary truncate">
                Aarav Mehta
              </span>
              <span className="block font-label text-[11px] text-text-secondary truncate">
                Founder · Workspace
              </span>
            </div>
          </div>
          <ChevronsUpDown className="w-3.5 h-3.5 text-text-secondary shrink-0" aria-hidden="true" />
        </button>

        {profileOpen && (
          <div className="mt-1 p-1 bg-surface border border-border rounded-lg shadow-md flex flex-col gap-0.5">
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setInfoModal('controls');
              }}
              className="text-left px-2.5 py-1.5 rounded hover:bg-surface-secondary text-[12px] text-text-primary"
            >
              Workspace controls
            </button>
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                resetDemoData();
              }}
              className="text-left px-2.5 py-1.5 rounded hover:bg-surface-secondary text-[12px] text-text-primary flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5 text-text-secondary" aria-hidden="true" />
              <span>Reset demo scenario</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setInfoModal('help');
              }}
              className="text-left px-2.5 py-1.5 rounded hover:bg-surface-secondary text-[12px] text-text-secondary"
            >
              Help &amp; documentation
            </button>
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex bg-background">
      {/* Persistent Desktop Sidebar */}
      <aside className="hidden lg:flex w-56 shrink-0 min-h-screen bg-surface border-r border-border flex-col justify-between sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-text-primary/30"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-surface min-h-screen border-r border-border flex flex-col justify-between shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 px-4 lg:px-6 bg-surface border-b border-border flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30">
          {/* Left-aligned Title + Illustrative Scenario Pill */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface hover:bg-surface-secondary text-text-primary shrink-0"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <h1 className="font-headline text-[16px] font-semibold tracking-[-0.02em] text-text-primary whitespace-nowrap shrink-0">
              {pageTitle}
            </h1>
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full bg-surface-secondary border border-border font-mono text-[11px] font-medium text-text-secondary whitespace-nowrap shrink-0">
              Illustrative scenario
            </span>
          </div>

          {/* Right-aligned Primary CTA (+ New decision) + Utility Controls */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => setIsNewDecisionOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[12px] font-semibold shadow-2xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>New decision</span>
            </button>

            <div className="hidden md:flex items-center gap-1 pl-1.5 border-l border-border">
              <button
                type="button"
                onClick={handleRemixScenario}
                title="Reset & remix scenario data"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-hover text-text-secondary hover:text-text-primary font-label text-[12px] font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Shuffle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{remixFeedback ? 'Reset' : 'Remix'}</span>
              </button>

              <button
                type="button"
                onClick={() => setCompactDevicePreview((v) => !v)}
                aria-pressed={compactDevicePreview}
                title={compactDevicePreview ? 'Switch to full desktop width' : 'Preview compact viewport width'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-label text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  compactDevicePreview
                    ? 'bg-primary-container border-primary-interaction/30 text-primary'
                    : 'bg-surface border-border text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                }`}
              >
                {compactDevicePreview ? (
                  <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Monitor className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>Device</span>
              </button>
            </div>

            {/* Notification Bell (Wired to Live Alerts) */}
            <button
              type="button"
              onClick={() => setAlertsOpen((o) => !o)}
              aria-label="Open decision alerts"
              aria-expanded={alertsOpen}
              className="relative inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {hasActiveRegression && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-critical"
                />
              )}
            </button>

            {/* Help Button (Wired to Workflow Guide Modal) */}
            <button
              type="button"
              onClick={() => setInfoModal('help')}
              aria-label="Open help and workflow guide"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction"
            >
              <HelpCircle className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Live Alerts Popover */}
            {alertsOpen && (
              <div
                role="region"
                aria-label="Recent decision notifications"
                className="absolute right-0 top-11 w-80 bg-surface border border-border rounded-xl shadow-lg p-3 z-40"
              >
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-border">
                  <span className="font-headline text-[12px] font-semibold text-text-primary">
                    Evidence &amp; Regression Alerts
                  </span>
                  <button
                    type="button"
                    onClick={() => setAlertsOpen(false)}
                    aria-label="Close alerts"
                    className="text-text-muted hover:text-text-primary"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex flex-col divide-y divide-border">
                  {alerts.slice(0, 4).map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => {
                        setAlertsOpen(false);
                        navigateToDecision('DEC-01');
                      }}
                      className="py-2 text-left hover:bg-surface-hover rounded px-1.5 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-body text-[12px] font-medium text-text-primary truncate">
                          {al.title}
                        </span>
                        <span className="font-mono text-[10px] text-text-muted shrink-0 tabular-nums">
                          {al.timeAgo}
                        </span>
                      </div>
                      <p className="font-body text-[11px] text-text-secondary truncate mt-0.5">
                        {al.meta}
                      </p>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAlertsOpen(false);
                    setActiveScreen('monitor');
                  }}
                  className="mt-2 w-full py-1.5 rounded-lg bg-surface-secondary hover:bg-border/60 font-label text-[11px] font-semibold text-text-primary transition-colors"
                >
                  Open Decision Monitor
                </button>
              </div>
            )}
          </div>
        </header>

        <div className={compactDevicePreview ? 'max-w-[768px] mx-auto w-full flex-1 flex flex-col border-x border-border bg-background shadow-sm' : 'flex-1 flex flex-col min-w-0'}>
          {children}
        </div>
      </div>

      {/* Info / Workspace Controls Modal */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-text-primary/30"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-surface border border-border rounded-xl shadow-xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h2 className="font-headline text-[17px] font-semibold text-text-primary">
                {infoModal === 'controls' ? 'Workspace controls' : 'FounderOps workflow guide'}
              </h2>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label="Close modal"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-border text-text-secondary hover:bg-surface-secondary"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {infoModal === 'controls' ? (
              <div className="flex flex-col gap-3 text-[13px] text-text-secondary">
                <p>
                  Workspace: <strong className="text-text-primary">DentalOps · Demo</strong>
                </p>
                <p>
                  Evidence classifications, founder judgments, and experiment approvals sync directly
                  with the FounderOps backend API.
                </p>
                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      resetDemoData();
                      setInfoModal(null);
                    }}
                    className="px-3.5 py-1.5 bg-surface hover:bg-surface-hover border border-border rounded-lg text-[12px] font-medium text-text-primary"
                  >
                    Reset to initial scenario
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoModal(null)}
                    className="px-3.5 py-1.5 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg text-[12px] font-medium"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 text-[13px] text-text-secondary">
                <p>
                  <strong className="text-text-primary">1. Commit &amp; Extract:</strong> Use New
                  decision in the header to capture a commitment and extract testable criteria.
                </p>
                <p>
                  <strong className="text-text-primary">2. Monitor Regressions:</strong> Inspect
                  how withdrawn evidence invalidates acceptance criteria and downstream decisions.
                </p>
                <p>
                  <strong className="text-text-primary">3. Revalidate via Experiments:</strong>{' '}
                  Approve targeted customer interviews and feed verified pilot commitments back into
                  the decision gate.
                </p>
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setInfoModal(null)}
                    className="px-3.5 py-1.5 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg text-[12px] font-medium"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
