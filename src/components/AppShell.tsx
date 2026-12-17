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
    logout, resetDemoData,
  } = useFounderOps();

  const [profileOpen, setProfileOpen] = useState(false);
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<'controls' | 'help' | null>(null);

  const isDesktopExpanded = sidebarHovered || profileOpen;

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

  const dental = authUser?.workspaceId === 'ws-dental-demo-01';
  const canReset = dental && authUser?.demoMode;
  const founderDisplayName = authUser?.founderName || 'Founder';
  const workspaceLabel = dental ? 'DentalOps · Workspace'
    : authUser?.workspaceId === 'ws-medtech-isolated-02' ? 'MedTech Diagnostics'
    : authUser?.workspaceId === 'ws-judge' ? 'Judge sandbox' : founderDisplayName + ' Workspace';
  const contextLabel = dental || authUser?.workspaceId === 'ws-judge'
    ? 'Illustrative demo scenario' : 'Isolated tenant workspace';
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

  const renderSidebarContent = (isExpanded: boolean) => (
    <>
      <div>
        <div className="h-14 px-3 flex items-center gap-2.5 border-b border-border overflow-hidden">
          <div className="w-10 h-10 flex items-center justify-center shrink-0">
            <svg className="w-7 h-7 shrink-0" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <rect width="28" height="28" rx="6" fill="#0F172A" />
              <rect x="6" y="7" width="16" height="3.2" rx="1.2" fill="#FFFFFF" />
              <rect x="6" y="12.4" width="11" height="3.2" rx="1.2" fill="#A5B4FC" />
              <rect x="6" y="17.8" width="16" height="3.2" rx="1.2" fill="#4F46E5" />
            </svg>
          </div>
          <div
            className={`min-w-0 transition-opacity duration-200 ease-out motion-reduce:transition-none ${
              isExpanded ? 'opacity-100 flex-1' : 'opacity-0 w-0 overflow-hidden pointer-events-none'
            }`}
          >
            <span className="block font-headline text-[16px] font-bold text-text-primary leading-tight tracking-[-0.015em] whitespace-nowrap">
              FounderOps
            </span>
            <span className="block font-mono text-[12px] font-medium tracking-[0.01em] text-text-secondary truncate">
              {workspaceLabel}
            </span>
          </div>
        </div>

        <div className="px-3 pt-3">
          <button
            type="button"
            aria-label="Search"
            title={!isExpanded ? 'Search (⌘K)' : undefined}
            onClick={() => {
              setMobileNavOpen(false);
              setCommandOpen(true);
            }}
            className={`h-10 rounded-lg border border-border bg-background hover:bg-surface-secondary text-text-secondary flex items-center text-[14px] transition-all duration-200 ease-out motion-reduce:transition-none ${
              isExpanded ? 'w-full px-3 justify-between gap-2' : 'w-10 px-0 justify-center'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Search className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
              <span
                className={`truncate transition-opacity duration-200 ease-out motion-reduce:transition-none ${
                  isExpanded ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden pointer-events-none'
                }`}
              >
                Search
              </span>
            </span>
            {isExpanded && (
              <kbd className="font-mono text-[12px] text-text-muted px-1.5 py-0.5 rounded bg-surface border border-border shrink-0">
                ⌘K
              </kbd>
            )}
          </button>
        </div>

        <nav aria-label="Primary navigation" className="p-3 flex flex-col gap-1">
          {navItems.map((item) => {
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                title={!isExpanded ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNavClick(item.id)}
                className={`h-10 flex items-center rounded-lg font-label text-[15px] font-medium transition-colors duration-150 whitespace-nowrap border ${
                  isExpanded ? 'w-full px-3 justify-between' : 'w-10 px-0 justify-center'
                } ${
                  isActive
                    ? 'bg-primary-container/85 border-primary-interaction/25 text-primary shadow-2xs'
                    : 'border-transparent text-text-secondary hover:bg-surface-secondary hover:text-text-primary'
                }`}
              >
                <span className={`flex items-center min-w-0 ${isExpanded ? 'gap-2.5' : 'gap-0'}`}>
                  {item.icon}
                  <span
                    className={`transition-opacity duration-200 ease-out motion-reduce:transition-none ${
                      isExpanded ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden pointer-events-none'
                    }`}
                  >
                    {item.label}
                  </span>
                </span>
                {isExpanded && typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span
                    role="status"
                    className="font-mono text-[12px] font-semibold text-text-secondary tabular-nums"
                  >
                    {item.badgeCount}
                  </span>
                )}
                {isExpanded && item.hasRegressionDot && (
                  <span
                    aria-hidden="true"
                    title="Regression alert active"
                    className="inline-block w-2 h-2 rounded-full bg-critical shrink-0"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-border">
        <button
          type="button"
          aria-label={founderDisplayName}
          title={!isExpanded ? founderDisplayName : undefined}
          onClick={() => setProfileOpen((o) => !o)}
          className={`flex items-center rounded-lg hover:bg-surface-secondary transition-colors duration-150 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction ${
            isExpanded ? 'w-full p-2 justify-between gap-2' : 'w-10 h-10 p-0 justify-center'
          }`}
        >
          <div className={`flex items-center min-w-0 ${isExpanded ? 'gap-2.5' : 'gap-0'}`}>
            <div className="w-8 h-8 rounded-md bg-primary-interaction text-on-primary-interaction flex items-center justify-center font-label text-[12px] font-semibold shrink-0">
              {initials}
            </div>
            <div
              className={`min-w-0 transition-opacity duration-200 ease-out motion-reduce:transition-none ${
                isExpanded ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden pointer-events-none'
              }`}
            >
              <span className="block font-label text-[14px] font-semibold text-text-primary truncate">
                {founderDisplayName}
              </span>
              <span className="block font-label text-[12px] text-text-secondary truncate">
                Founder · Workspace
              </span>
            </div>
          </div>
          {isExpanded && (
            <ChevronsUpDown className="w-4 h-4 text-text-secondary shrink-0" aria-hidden="true" />
          )}
        </button>

        {isExpanded && profileOpen && (
          <div className="mt-1.5 p-1.5 bg-surface border border-border rounded-lg shadow-md flex flex-col gap-0.5">
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setInfoModal('controls');
              }}
              className="text-left px-2.5 py-2 rounded hover:bg-surface-secondary text-[14px] text-text-primary"
            >
              Workspace controls
            </button>
            <button
              type="button"
              className="text-left px-2.5 py-2 rounded hover:bg-surface-secondary text-sm"
              onClick={() => void logout()}
            >
              Sign out
            </button>
            {canReset && (
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  void resetDemoData();
                }}
                className="text-left px-2.5 py-2 rounded hover:bg-surface-secondary text-[14px] text-text-primary flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4 text-text-secondary" aria-hidden="true" />
                <span>Reset workspace scenario</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setInfoModal('help');
              }}
              className="text-left px-2.5 py-2 rounded hover:bg-surface-secondary text-[14px] text-text-secondary"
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
      {/* Fixed 64px spacer preserves main content horizontal footprint */}
      <div className="hidden lg:block w-16 shrink-0" aria-hidden="true" />

      {/* Collapsible Hover-Expand Desktop Sidebar (overlays main content cleanly without reflow) */}
      <aside
        onMouseEnter={() => setSidebarHovered(true)}
        onMouseMove={() => {
          if (!sidebarHovered) setSidebarHovered(true);
        }}
        onMouseLeave={() => {
          setSidebarHovered(false);
          setProfileOpen(false);
        }}
        className={`hidden lg:flex fixed left-0 top-0 bottom-0 z-40 bg-surface border-r border-border flex-col justify-between overflow-hidden transition-[width,box-shadow] duration-200 ease-out motion-reduce:transition-none ${
          isDesktopExpanded ? 'w-[240px] shadow-lg' : 'w-16 shadow-none'
        }`}
      >
        {renderSidebarContent(isDesktopExpanded)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-text-primary/30"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-68 max-w-[84vw] bg-surface min-h-screen border-r border-border flex flex-col justify-between shadow-xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 px-4 lg:px-6 bg-surface border-b border-border flex items-center justify-between gap-3 shrink-0 sticky top-0 z-30">
          {/* Top bar breadcrumb context + 1 primary CTA */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-border bg-surface hover:bg-surface-secondary text-text-primary shrink-0"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="font-headline text-[15px] font-semibold tracking-[-0.015em] text-text-primary whitespace-nowrap shrink-0">
              {pageTitle}
            </span>
            <span className="hidden sm:inline text-border-strong" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline font-mono text-[12px] font-medium text-text-secondary truncate">
              {contextLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open quick search and commands"
              className="inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-hover text-text-secondary hover:text-text-primary font-label text-[14px] font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden md:inline font-mono text-[12px] text-text-muted px-1.5 py-0.5 rounded bg-surface-secondary border border-border">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setIsNewDecisionOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[14px] font-semibold shadow-2xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">New</span>
              <span className="hidden sm:inline">New decision</span>
            </button>

            <button
              type="button"
              onClick={() => setAlertsOpen((o) => !o)}
              aria-label="Open decision alerts"
              aria-expanded={alertsOpen}
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border bg-surface hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {hasActiveRegression && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-critical"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => setInfoModal('help')}
              aria-label="Open help and workflow guide"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-lg border border-border bg-surface hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-interaction"
            >
              <HelpCircle className="w-4 h-4" aria-hidden="true" />
            </button>

            {alertsOpen && (
              <div
                role="region"
                aria-label="Recent decision notifications"
                className="absolute right-0 top-11 w-84 bg-surface border border-border rounded-xl shadow-lg p-4 z-40"
              >
                <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-border">
                  <span className="font-headline text-[15px] font-semibold text-text-primary">
                    Evidence &amp; Regression Alerts
                  </span>
                  <button
                    type="button"
                    onClick={() => setAlertsOpen(false)}
                    aria-label="Close alerts"
                    className="text-text-muted hover:text-text-primary"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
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
                      className="py-2.5 text-left hover:bg-surface-hover rounded px-1.5 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-body text-[14px] font-semibold text-text-primary truncate">
                          {al.title}
                        </span>
                        <span className="font-mono text-[12px] text-text-muted shrink-0 tabular-nums">
                          {al.timeAgo}
                        </span>
                      </div>
                      <p className="font-body text-[13px] text-text-secondary truncate mt-0.5">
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
                  className="mt-3 w-full py-2 rounded-lg bg-surface-secondary hover:bg-border/60 font-label text-[14px] font-semibold text-text-primary transition-colors"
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
              <h2 className="font-headline text-[20px] font-semibold text-text-primary">
                {infoModal === 'controls' ? 'Workspace controls' : 'FounderOps workflow guide'}
              </h2>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label="Close modal"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border text-text-secondary hover:bg-surface-secondary"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {infoModal === 'controls' ? (
              <div className="flex flex-col gap-3 text-[15px] leading-[1.55] text-text-secondary">
                <p>
                  Workspace: <strong className="text-text-primary">{workspaceLabel}</strong>
                </p>
                <p>
                  Evidence classifications, founder judgments, and experiment approvals sync directly
                  with the persisted FounderOps database.
                </p>
                <div className="pt-2 flex items-center justify-end gap-2">
                  {canReset && (<button
                    type="button"
                    onClick={() => {
                      void resetDemoData();
                      setInfoModal(null);
                    }}
                    className="px-4 py-2 bg-surface hover:bg-surface-hover border border-border rounded-lg text-[14px] font-medium text-text-primary"
                  >
                    Reset to initial scenario
                  </button>)}
                  <button
                    type="button"
                    onClick={() => setInfoModal(null)}
                    className="px-4 py-2 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg text-[14px] font-medium"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 text-[15px] leading-[1.55] text-text-secondary">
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
                    className="px-4 py-2 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg text-[14px] font-medium"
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
