import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  FlaskConical,
  GitFork,
  LayoutDashboard,
  Plus,
  RotateCcw,
  Scale,
  Search,
  X,
} from 'lucide-react';
import { formatINR, useFounderOps } from '../context/FounderOpsContext';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

interface CommandItem {
  id: string;
  group: 'Navigation' | 'Decisions' | 'Experiments' | 'Evidence' | 'Actions';
  title: string;
  subtitle: string;
  tag?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose }) => {
  const {
    decisions,
    experiments,
    setActiveScreen,
    navigateToDecision,
    navigateToExperiment,
    setIsNewDecisionOpen,
    resetDemoData,
  } = useFounderOps();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [
      {
        id: 'nav-overview',
        group: 'Navigation',
        title: 'Command Center',
        subtitle: 'Portfolio risk exposure, readiness matrix, and attention queue',
        tag: 'G O',
        icon: <LayoutDashboard className="w-4 h-4 text-text-secondary" aria-hidden="true" />,
        onSelect: () => {
          setActiveScreen('overview');
          onClose();
        },
      },
      {
        id: 'nav-decisions',
        group: 'Navigation',
        title: 'Decision Workspace',
        subtitle: 'Split-pane acceptance rules, quoted evidence, and judgments',
        tag: 'G D',
        icon: <Scale className="w-4 h-4 text-text-secondary" aria-hidden="true" />,
        onSelect: () => {
          setActiveScreen('decisions');
          onClose();
        },
      },
      {
        id: 'nav-experiments',
        group: 'Navigation',
        title: 'Experiment Lab',
        subtitle: 'Approval gates, participant links, and response synthesis',
        tag: 'G E',
        icon: <FlaskConical className="w-4 h-4 text-text-secondary" aria-hidden="true" />,
        onSelect: () => {
          setActiveScreen('experiments');
          onClose();
        },
      },
      {
        id: 'nav-monitor',
        group: 'Navigation',
        title: 'Decision Monitor',
        subtitle: 'Live dependency graph, cascade impact, and What-If simulation',
        tag: 'G M',
        icon: <GitFork className="w-4 h-4 text-text-secondary" aria-hidden="true" />,
        onSelect: () => {
          setActiveScreen('monitor');
          onClose();
        },
      },
      {
        id: 'act-new-decision',
        group: 'Actions',
        title: 'New business commitment',
        subtitle: 'Extract falsifiable assumptions and deterministic rules with Gemini',
        tag: 'C',
        icon: <Plus className="w-4 h-4 text-primary-interaction" aria-hidden="true" />,
        onSelect: () => {
          onClose();
          setIsNewDecisionOpen(true);
        },
      },
      {
        id: 'act-reset',
        group: 'Actions',
        title: 'Reset workspace scenario',
        subtitle: 'Restore baseline authoritative workspace records',
        icon: <RotateCcw className="w-4 h-4 text-text-secondary" aria-hidden="true" />,
        onSelect: () => {
          onClose();
          void resetDemoData();
        },
      },
    ];

    for (const dec of decisions) {
      list.push({
        id: `dec-${dec.id}`,
        group: 'Decisions',
        title: `${dec.id} · ${dec.shortTitle}`,
        subtitle: `${dec.status} · ${formatINR(dec.budget)} · ${dec.timeline}`,
        tag: dec.status,
        icon: <Scale className="w-4 h-4 text-primary-interaction" aria-hidden="true" />,
        onSelect: () => {
          navigateToDecision(dec.id);
          onClose();
        },
      });

      for (const ev of dec.evidence) {
        list.push({
          id: `ev-${dec.id}-${ev.id}`,
          group: 'Evidence',
          title: `${ev.id} · ${ev.title}`,
          subtitle: `${ev.status} · ${ev.affects} · ${ev.quote.slice(0, 80)}`,
          tag: dec.id,
          icon: <ArrowRight className="w-4 h-4 text-text-muted" aria-hidden="true" />,
          onSelect: () => {
            navigateToDecision(dec.id);
            onClose();
          },
        });
      }
    }

    for (const exp of experiments) {
      list.push({
        id: `exp-${exp.id}`,
        group: 'Experiments',
        title: `${exp.id} · ${exp.title}`,
        subtitle: `${exp.status} · ${exp.linkedDecisionId} · ${exp.responsesCurrent}/${exp.responsesTarget} responses`,
        tag: exp.linkedCriterionId,
        icon: <FlaskConical className="w-4 h-4 text-primary-interaction" aria-hidden="true" />,
        onSelect: () => {
          navigateToExperiment(exp.id);
          onClose();
        },
      });
    }

    return list;
  }, [
    decisions,
    experiments,
    navigateToDecision,
    navigateToExperiment,
    onClose,
    resetDemoData,
    setActiveScreen,
    setIsNewDecisionOpen,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        (item.tag && item.tag.toLowerCase().includes(q)) ||
        item.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) =>
        filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].onSelect();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-text-primary/25"
      role="dialog"
      aria-modal="true"
      aria-label="Global workspace command palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        onKeyDown={handleKeyDown}
        className="w-full max-w-xl bg-surface border border-border-strong rounded-xl shadow-xl overflow-hidden flex flex-col"
      >
        <div className="px-4 py-3 border-b border-border flex items-center gap-3">
          <Search className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to decision, criterion, evidence, experiment, or action..."
            aria-label="Search commands and workspace items"
            className="flex-1 bg-transparent text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="inline-flex items-center justify-center w-6 h-6 rounded border border-border text-text-muted hover:text-text-primary"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-text-secondary">
              No matching decisions, evidence quotes, or experiments found.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.onSelect}
                  className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 transition-colors ${
                    isActive ? 'bg-primary-container/60' : 'hover:bg-surface-hover'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="shrink-0">{item.icon}</span>
                    <div className="min-w-0">
                      <span className="block font-label text-[13px] font-semibold text-text-primary truncate">
                        {item.title}
                      </span>
                      <span className="block font-body text-[12px] text-text-secondary truncate">
                        {item.subtitle}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[10px] text-text-muted uppercase">
                      {item.group}
                    </span>
                    {item.tag && (
                      <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-surface-secondary border border-border text-text-secondary">
                        {item.tag}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 bg-surface-secondary/70 border-t border-border flex items-center justify-between text-[11px] font-mono text-text-muted">
          <span>↑↓ Navigate · ↵ Open · Esc Close</span>
          <span>⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
};
