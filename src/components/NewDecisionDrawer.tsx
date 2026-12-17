import React, { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { useFounderOps } from '../context/FounderOpsContext';
import { ExtractedDecisionDraft } from '../types';

export const NewDecisionDrawer: React.FC = () => {
  const {
    isNewDecisionOpen,
    setIsNewDecisionOpen,
    createDecisionFromDraft,
    navigateToDecision,
    getAuthHeaders,
  } = useFounderOps();

  const [action, setAction] = useState('');
  const [budget, setBudget] = useState('');
  const [timeline, setTimeline] = useState('');
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isNewDecisionOpen) return null;

  const handleClose = () => {
    if (loading) return;
    setErrorMsg(null);
    setIsNewDecisionOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!action.trim()) {
      setErrorMsg('Please describe the proposed business action.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/v1/decisions/extract', {
        method: 'POST',
        headers: getAuthHeaders({
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({
          action: action.trim(),
          budget: budget.trim() || '₹1,00,000',
          timeline: timeline.trim() || '30 days',
          expectedOutcome: expectedOutcome.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to extract assumptions from Gemini API.');
      }

      const draft = data as ExtractedDecisionDraft;
      const createdId = createDecisionFromDraft(
        {
          action: action.trim(),
          budget: budget.trim() || '₹1,00,000',
          timeline: timeline.trim() || '30 days',
          expectedOutcome: expectedOutcome.trim(),
        },
        draft
      );

      setAction('');
      setBudget('');
      setTimeline('');
      setExpectedOutcome('');
      setIsNewDecisionOpen(false);
      navigateToDecision(createdId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unexpected extraction error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-text-primary/30"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-decision-title"
    >
      <div className="w-full max-w-lg bg-surface min-h-screen border-l border-border shadow-xl p-8 flex flex-col justify-between overflow-y-auto">
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-border mb-6">
            <div>
              <h2
                id="new-decision-title"
                className="font-headline text-[20px] font-semibold text-text-primary"
              >
                New business commitment
              </h2>
              <p className="font-body text-[15px] text-text-secondary mt-1">
                Capture the commitment before AI extracts assumptions and criteria.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close drawer"
              className="inline-flex items-center justify-center w-8 h-8 bg-surface hover:bg-surface-secondary text-text-secondary rounded border border-border"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label
                htmlFor="dec-action"
                className="block font-label text-[14px] font-medium text-text-primary mb-1.5"
              >
                Proposed action
              </label>
              <input
                id="dec-action"
                type="text"
                value={action}
                onChange={(e) => setAction(e.target.value)}
                placeholder="e.g., Launch automated workflow onboarding for B2B operations teams"
                className="w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-[15px] text-text-primary focus:border-primary-interaction focus:outline-none focus:ring-2 focus:ring-primary-interaction/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="dec-budget"
                  className="block font-label text-[14px] font-medium text-text-primary mb-1.5"
                >
                  Proposed budget
                </label>
                <input
                  id="dec-budget"
                  type="text"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  placeholder="₹2,00,000"
                  className="w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 font-mono text-[15px] text-text-primary focus:border-primary-interaction focus:outline-none focus:ring-2 focus:ring-primary-interaction/20"
                />
              </div>
              <div>
                <label
                  htmlFor="dec-timeline"
                  className="block font-label text-[14px] font-medium text-text-primary mb-1.5"
                >
                  Timeline
                </label>
                <input
                  id="dec-timeline"
                  type="text"
                  value={timeline}
                  onChange={(e) => setTimeline(e.target.value)}
                  placeholder="60 days"
                  className="w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 font-mono text-[15px] text-text-primary focus:border-primary-interaction focus:outline-none focus:ring-2 focus:ring-primary-interaction/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="dec-outcome"
                className="block font-label text-[14px] font-medium text-text-primary mb-1.5"
              >
                Expected outcome
              </label>
              <textarea
                id="dec-outcome"
                rows={3}
                value={expectedOutcome}
                onChange={(e) => setExpectedOutcome(e.target.value)}
                placeholder="Measurable operational or revenue outcome..."
                className="w-full rounded-lg border border-border bg-surface px-3.5 py-2.5 text-[15px] text-text-primary focus:border-primary-interaction focus:outline-none focus:ring-2 focus:ring-primary-interaction/20"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-critical-container border border-critical/20 text-on-critical-container text-[14px]"
              >
                {errorMsg}
              </div>
            )}

            <div className="pt-4 border-t border-border flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                className="px-4 py-2 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[14px] font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary-interaction hover:bg-primary disabled:opacity-60 text-on-primary-interaction rounded-lg font-label text-[14px] font-semibold"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{loading ? 'Extracting...' : 'Extract assumptions'}</span>
              </button>
            </div>
          </form>
        </div>

        <p className="font-mono text-[12px] text-text-secondary pt-6">
          Extracted criteria start unverified until matched against customer evidence.
        </p>
      </div>
    </div>
  );
};
