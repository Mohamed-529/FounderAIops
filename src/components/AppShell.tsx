import React, { useEffect, useState } from 'react';
import {
  Bell,
  ChevronsUpDown,
  FlaskConical,
  GitFork,
  HelpCircle,
  LayoutDashboard,
  Menu,
  Plus,
  RotateCcw,
  Scale,
  Search,
  X,
} from 'lucide-react';
import { useFounderOps } from '../context/FounderOpsContext';
import { ScreenView } from '../types';
import { CommandPalette } from './CommandPalette';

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
    authUser,
    navigateToDecision,
    resetDemoData,
  } = useFounderOps();

  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<'controls' | 'help' | null>(null);

  // Global Cmd+K / Ctrl+K shortcut for Linear-style Command Palette
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'k' || e.code === 'KeyK')) {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', handleKey, { capture: true });
    return () => window.removeEventListener('keydown', handleKey, { capture: true });
  }, []);

  const pendingDecisionCount = decisions.filter(
    (d) => d.status === 'REVALIDATION' || d.status === 'NEEDS REVIEW'
  ).length;
  const awaitingExperimentCount = experiments.filter(
    (e) => e.status === 'AWAITING APPROVAL'
  ).length;
  const hasActiveRegression = decisions.some((d) => d.status === 'REVALIDATION');

  const workspaceLabel =
    authUser?.workspaceId === 'ws-medtech-isolated-02'
      ? 'MedTech Diagnostics'
      : 'DentalOps · Workspace';
  const contextLabel =
    authUser?.workspaceId === 'ws-medtech-isolated-02'
      ? 'Isolated tenant workspace'
      : 'Illustrative demo scenario';
  const founderDisplayName = authUser?.founderName || 'Aarav Mehta';
  const initials = founderDisplayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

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

  const pageTitle =
    activeScreen === 'interview'
      ? 'Customer Interview'
      : SCREEN_TITLES[activeScreen];

  const firstRegressedDecisionId =
    decisions.find((d) => d.status === 'REVALIDATION')?.id ?? decisions[0]?.id ?? 'DEC-01';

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
            <span className="block font-mono text-[10px] font-medium tracking-[0.02em] text-text-secondary truncate">
              {workspaceLabel}
            </span>
          </div>
        </div>

        <div className="px-2.5 pt-2.5">
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setCommandOpen(true);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background hover:bg-surface-secondary text-text-secondary flex items-center justify-between gap-2 text-[12px] transition-colors"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <Search className="w-3.5 h-3.5 text-text-muted shrink-0" aria-hidden="true" />
              <span className="truncate">Search workspace</span>
            </span>
            <kbd className="font-mono text-[10px] text-text-muted px-1 py-0.5 rounded bg-surface border border-border shrink-0">
              ⌘K
            </kbd>
          </button>
        </div>

        <nav aria-label="Primary navigation" className="p-2.5 flex flex-col gap-0.5">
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
                    className="font-mono text-[11px] font-semibold text-text-secondary tabular-nums"
                  >
                    {item.badgeCount}
                  </span>
                )}
                {item.hasRegressionDot && (
                  <span
                    aria-hidden="true"
                    title="Regression alert active"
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
            <div className="w-7 h-7 rounded-md bg-primary-interaction text-on-primary-interaction flex items-center justify-center font-label text-[11px] font-semibold shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <span className="block font-label text-[12px] font-semibold text-text-primary truncate">
                {founderDisplayName}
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
                void resetDemoData();
              }}
              className="text-left px-2.5 py-1.5 rounded hover:bg-surface-secondary text-[12px] text-text-primary flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5 text-text-secondary" aria-hidden="true" />
              <span>Reset workspace scenario</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setInfoModal('help');
              }}
              className="text-left px-2.5 py-1.5 rounded hover:bg-surface-secondary text-[12px] text-text-secondary"
            >
              Help &amp; workflow guide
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
          <aside className="relative z-10 w-64 max-w-[82vw] bg-surface min-h-screen border-r border-border flex flex-col justify-between shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 px-4 lg:px-6 bg-surface border-b border-border flex items-center justify-between gap-3 shrink-0 sticky top-0 z-30">
          {/* Left-aligned Title + Inline Context Delimiter (Zero Static Pill Spam) */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border bg-surface hover:bg-surface-secondary text-text-primary shrink-0"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <h1 className="font-headline text-[15px] sm:text-[16px] font-semibold tracking-[-0.02em] text-text-primary whitespace-nowrap shrink-0">
              {pageTitle}
            </h1>
            <span className="hidden sm:inline text-border-strong" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline font-mono text-[11px] font-medium text-text-secondary truncate">
              {contextLabel}
            </span>
          </div>

          {/* Right-aligned Command Search, Primary CTA (+ New decision), Alerts & Help */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open quick search and commands"
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-hover text-text-secondary hover:text-text-primary font-label text-[12px] font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden md:inline font-mono text-[10px] text-text-muted px-1 py-0.5 rounded bg-surface-secondary border border-border">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setIsNewDecisionOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[12px] font-semibold shadow-2xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">New</span>
              <span className="hidden sm:inline">New decision</span>
            </button>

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

            <button
              type="button"
              onClick={() => setInfoModal('help')}
              aria-label="Open help and workflow guide"
              className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction"
            >
              <HelpCircle className="w-4 h-4" aria-hidden="true" />
            </button>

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
                        navigateToDecision(firstRegressedDecisionId);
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

        <div className="flex-1 flex flex-col min-w-0">{children}</div>
      </div>

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />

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
                  Workspace: <strong className="text-text-primary">{workspaceLabel}</strong>
                </p>
                <p>
                  Evidence classifications, founder judgments, and experiment approvals sync directly
                  with the persisted FounderOps database.
                </p>
                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void resetDemoData();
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
                  decision or ⌘K to log a business commitment and extract testable criteria.
                </p>
                <p>
                  <strong className="text-text-primary">2. Investigate Sources:</strong> Inspect
                  acceptance rules alongside quoted customer evidence and resolve disagreements.
                </p>
                <p>
                  <strong className="text-text-primary">3. Monitor Regressions:</strong> Trace
                  affected vs. unaffected dependencies and launch targeted revalidation interviews.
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
