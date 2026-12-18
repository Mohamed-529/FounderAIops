import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Undo2,
} from 'lucide-react';
import { useFounderOps } from '../context/FounderOpsContext';

type InterviewScreenState = 'active' | 'abandoned' | 'completed' | 'withdrawn' | 'invalid';

const AdaptiveCompanionSVG: React.FC<{ step: number; loading: boolean; isTyping: boolean }> = ({
  step,
  loading,
  isTyping,
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <div className="w-10 h-10 rounded-lg bg-surface border border-border-strong flex items-center justify-center shrink-0">
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <motion.rect
          x="3.5"
          y="4.5"
          width="17"
          height="3.2"
          rx="1.2"
          fill="#0F172A"
          animate={prefersReduced ? undefined : { opacity: step >= 1 ? 1 : 0.35 }}
          transition={{ duration: 0.28 }}
        />
        <motion.rect
          x="3.5"
          y="10.4"
          width={step >= 2 ? 17 : 11}
          height="3.2"
          rx="1.2"
          fill="#4F46E5"
          animate={
            prefersReduced
              ? undefined
              : {
                  width: loading ? 14 : step >= 2 ? 17 : 11,
                  opacity: isTyping ? 1 : 0.85,
                }
          }
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.rect
          x="3.5"
          y="16.3"
          width={step >= 3 ? 17 : 7}
          height="3.2"
          rx="1.2"
          fill="#94A3B8"
          animate={
            prefersReduced
              ? undefined
              : {
                  width: step >= 3 ? 17 : isTyping ? 10 : 7,
                  fill: step >= 3 ? '#059669' : '#94A3B8',
                }
          }
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
    </div>
  );
};

export const PublicCustomerInterviewView: React.FC = () => {
  const { activeInterviewToken, authToken, setActiveScreen, refreshFromBackend } = useFounderOps();
  const prefersReduced = useReducedMotion();
  const token = activeInterviewToken || 'receptionist-audit';
  const [invalidReason, setInvalidReason] = useState<string>(
    'This link is invalid, expired, or has already been closed.'
  );

  const [screenState, setScreenState] = useState<InterviewScreenState>('active');
  const [finalSaved, setFinalSaved] = useState(false);
  const [step, setStep] = useState<number>(1);
  const [orgName, setOrgName] = useState<string>('');
  const [consentChecked, setConsentChecked] = useState<boolean>(false);
  const [questionText, setQuestionText] = useState<string>(
    'How does your team currently handle day-to-day operational handoffs, scheduling, or follow-ups?'
  );
  const [questionHelper, setQuestionHelper] = useState<string>(
    'Share your actual daily workflow, manual steps, and where errors or delays usually occur.'
  );
  const [isAdaptiveFollowUp, setIsAdaptiveFollowUp] = useState<boolean>(false);
  const [answer, setAnswer] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isTyping, setIsTyping] = useState<boolean>(false);

  // Validate token against backend contract on mount
  useEffect(() => {
    let mounted = true;
    fetch(`/api/v1/public/interviews/${encodeURIComponent(token)}`)
      .then(async (res) => {
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          if (mounted) {
            if (errBody?.error) setInvalidReason(errBody.error);
            setScreenState('invalid');
          }
          return;
        }
        const data = await res.json();
        if (!mounted) return;
        if (data.initialQuestion) setQuestionText(data.initialQuestion);
        // Only expose progress on reload. A generated question can echo participant data.
        if (data.consentGiven && (data.responseCount === 1 || data.responseCount === 2)) {
          setStep(data.responseCount + 1);
          setQuestionText(data.responseCount === 1
            ? 'How much time does that workflow take, and where do delays happen?'
            : 'What measurable outcome would justify changing your current workflow?');
          setQuestionHelper('Your previous response is saved. Continue the interview.');
        }
        if (data.responseCount >= 3 && data.consentGiven) {
          setFinalSaved(true);
          setStep(3);
          setConsentChecked(true);
          setQuestionText('Your answers are saved.');
          setQuestionHelper('Complete the interview to submit your responses.');
        }
        if (data.status === 'COMPLETED') setScreenState('completed');
        else if (data.status === 'WITHDRAWN') setScreenState('withdrawn');
        else if (data.status === 'ABANDONED') setScreenState('abandoned');
        else {
          setScreenState('active');
          if (data.consentGiven) setConsentChecked(true);
        }
      })
      .catch(() => {
        // Keep active view on transient connection hiccup
      });
    return () => {
      mounted = false;
    };
  }, [token]);

  const handleSubmitResponse = async () => {
    if (!consentChecked) {
      setErrorMsg('Please confirm voluntary participation consent before submitting.');
      return;
    }
    if (!finalSaved && !answer.trim()) {
      setErrorMsg('Please enter your response or choose Skip question.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      // Answer persistence and completion are distinct commits. Retry only the latter.
      if (!finalSaved) {
        const res = await fetch(`/api/v1/public/interviews/${encodeURIComponent(token)}/response`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: questionText,
            answer: answer.trim(),
            consentGiven: consentChecked,
            step: step + 1,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to record response.');
        }
        if (step < 3) {
          setStep((s) => s + 1);
          setIsAdaptiveFollowUp(true);
          setQuestionText(
            data.nextQuestion || 'Roughly how much team time does that process require each day?'
          );
          setQuestionHelper(data.helperText || 'Adaptive follow-up derived from your previous response.');
          setAnswer('');
          return;
        }
        setFinalSaved(true);
        setQuestionText('Your answers are saved.');
        setQuestionHelper('Complete the interview to submit your responses.');
      }
      const cleanOrg = orgName.trim() || 'Participant Organization';
      const completeRes = await fetch(
        `/api/v1/public/interviews/${encodeURIComponent(token)}/complete`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ organizationName: cleanOrg }),
        }
      );
      const completeData = await completeRes.json();
      if (!completeRes.ok) {
        throw new Error(completeData.error || 'Could not finalize interview.');
      }
      await refreshFromBackend();
      setScreenState('completed');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit response.');
    } finally {
      setLoading(false);
    }
  };

  const handleSkipQuestion = async () => {
    if (!consentChecked) {
      setErrorMsg('Please confirm consent before continuing, or click Exit to leave.');
      return;
    }
    if (step >= 3) {
      await handleExitEarly();
      return;
    }
    setErrorMsg(null);
    setIsAdaptiveFollowUp(false);
    setStep((s) => s + 1);
    setQuestionText(
      step === 1
        ? 'Which part of your current workflow creates the most unexpected rework or coordination delays?'
        : 'What safeguards or measurable outcomes would you need before trying a short workflow pilot?'
    );
    setQuestionHelper('Next research prompt (previous question skipped).');
    setAnswer('');
  };

  const handleExitEarly = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/public/interviews/${encodeURIComponent(token)}/abandon`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error();
      setScreenState('abandoned');
      await refreshFromBackend();
    } catch {
      setErrorMsg('Could not confirm exit. Please retry or close this tab.');
    } finally {
      setLoading(false);
    }
  };

  const handleResume = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/public/interviews/${encodeURIComponent(token)}/resume`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to resume interview session.');
        if (res.status === 410 || res.status === 404) {
          setInvalidReason(data.error || 'This interview link has expired or is no longer active.');
          setScreenState('invalid');
        }
        return;
      }
      setScreenState('active');
    } catch {
      setErrorMsg('Network error resuming interview session.');
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/public/interviews/${encodeURIComponent(token)}/withdraw`, {
        method: 'POST',
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to withdraw response.');
      }
      await refreshFromBackend();
      setScreenState('withdrawn');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Withdrawal failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-text-primary font-body flex flex-col items-center justify-between px-4 py-6 sm:py-10 max-w-xl mx-auto w-full">
      <div className="w-full flex flex-col gap-5">
        {/* Calm Distraction-Free Header */}
        <header className="flex items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <AdaptiveCompanionSVG step={step} loading={loading} isTyping={isTyping} />
            <div className="min-w-0">
              <span className="block font-label text-[16px] font-semibold text-text-primary truncate">
                Workflow Research Study
              </span>
              <span className="block font-mono text-[12px] text-text-secondary">
                Confidential interview · ~3 mins
              </span>
            </div>
          </div>

          {screenState === 'active' ? (
            <button
              type="button"
              onClick={handleExitEarly}
              disabled={loading}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-[14px] font-medium text-text-secondary hover:text-text-primary rounded-lg border border-border bg-surface shrink-0 transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Exit</span>
            </button>
          ) : (
            authToken && (
              <button
                type="button"
                onClick={() => setActiveScreen('experiments')}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-[14px] font-medium text-primary-interaction hover:text-primary rounded-lg border border-border bg-surface shrink-0 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Workspace</span>
              </button>
            )
          )}
        </header>

        <main>
          <AnimatePresence mode="wait">
            {screenState === 'active' && (
              <motion.div
                key="interview-active"
                initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-5"
              >
                {/* Voluntary Consent Disclosure */}
                <div className="bg-surface border border-border rounded-xl p-4 sm:p-5 flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                    <p className="font-body text-[15px] text-text-secondary leading-relaxed">
                      You are participating in a confidential workflow interview. Zero private internal business records are shared. You may skip questions, exit early, or withdraw your response later.
                    </p>
                  </div>
                  <label className="min-h-[44px] flex items-center gap-3 cursor-pointer pt-3 border-t border-border">
                    <input
                      type="checkbox"
                      checked={consentChecked}
                      onChange={(e) => {
                        setConsentChecked(e.target.checked);
                        if (e.target.checked) setErrorMsg(null);
                      }}
                      className="w-5 h-5 rounded border-border-strong text-primary-interaction focus:ring-primary-interaction shrink-0"
                    />
                    <span className="font-label text-[15px] font-medium text-text-primary leading-snug">
                      I voluntarily consent to participate and understand my responses are confidential.
                    </span>
                  </label>
                </div>

                {/* Honest Progress Bar */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-semibold text-text-secondary tabular-nums">
                      Question {step} of 3
                    </span>
                    <span className="font-mono text-[12px] text-text-muted">
                      {isAdaptiveFollowUp ? 'Adaptive follow-up' : 'Neutral inquiry'}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-surface-secondary rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-primary-interaction rounded-full"
                      initial={false}
                      animate={{ width: `${(step / 3) * 100}%` }}
                      transition={prefersReduced ? { duration: 0 } : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>

                {/* Adaptive Question Card */}
                <motion.div
                  key={`step-${step}`}
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="bg-surface border border-border rounded-xl p-6 shadow-2xs flex flex-col gap-4"
                >
                  <div>
                    <h1 className="font-headline text-[28px] leading-[1.24] tracking-[-0.02em] font-bold text-text-primary text-balance">
                      {questionText}
                    </h1>
                    <p className="font-body text-[15px] text-text-secondary mt-2 leading-relaxed">
                      {questionHelper}
                    </p>
                  </div>

                  {step === 1 && (
                    <div>
                      <label
                        htmlFor="participant-organization"
                        className="block font-label text-[14px] font-medium text-text-secondary mb-1.5"
                      >
                        Organization / team name (optional)
                      </label>
                      <input
                        id="participant-organization"
                        type="text"
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        placeholder="e.g., Northstar Operations"
                        className="w-full min-h-[44px] rounded-lg border border-border bg-surface px-3.5 py-2.5 text-[16px] text-text-primary focus:border-primary-interaction focus:outline-none focus:ring-2 focus:ring-primary-interaction/20"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="participant-answer" className="sr-only">
                      Your response
                    </label>
                    <textarea
                      id="participant-answer"
                      hidden={finalSaved}
                      rows={4}
                      value={answer}
                      onFocus={() => setIsTyping(true)}
                      onBlur={() => setIsTyping(false)}
                      onChange={(e) => setAnswer(e.target.value)}
                      placeholder={
                        step === 1
                          ? 'Describe your team workflow in your own words...'
                          : 'Share your candid experience here...'
                      }
                      className="w-full rounded-lg border border-border bg-surface px-3.5 py-3 text-[16px] text-text-primary leading-relaxed focus:border-primary-interaction focus:outline-none focus:ring-2 focus:ring-primary-interaction/20"
                    />
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-lg bg-critical-container text-on-critical-container text-[15px]"
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-border">
                    <button
                      type="button"
                      onClick={handleSkipQuestion}
                      disabled={loading || finalSaved}
                      className="min-h-[44px] px-4 py-2 text-[14px] font-medium text-text-secondary hover:text-text-primary rounded-lg hover:bg-surface-secondary transition-colors"
                    >
                      Skip question
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmitResponse}
                      disabled={loading}
                      className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 bg-primary-interaction hover:bg-primary disabled:opacity-60 text-on-primary-interaction rounded-lg font-label text-[15px] font-medium transition-colors"
                    >
                      {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                      <span>
                        {loading
                          ? 'Recording...'
                          : step === 3
                            ? 'Complete interview'
                            : 'Submit response'}
                      </span>
                      {!loading && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}

            {/* Exited Early (Abandoned — Zero Criterion Credit) */}
            {screenState === 'abandoned' && (
              <motion.section
                key="interview-abandoned"
                initial={prefersReduced ? false : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2 }}
                className="bg-surface border border-border rounded-xl p-8 shadow-2xs text-center flex flex-col items-center gap-4"
              >
                <div className="w-12 h-12 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center">
                  <LogOut className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-mono text-[12px] font-semibold text-warning uppercase">
                    Interview exited early
                  </span>
                  <h1 className="font-headline text-[28px] leading-[1.22] font-bold text-text-primary mt-1.5">
                    Session paused — not counted
                  </h1>
                  <p className="font-body text-[15px] text-text-secondary mt-2 leading-relaxed">
                    You exited before completing the interview. Partial responses were not counted toward any decision gate.
                  </p>
                </div>
                {errorMsg && (
                  <div role="alert" className="w-full p-3 rounded-lg bg-critical-container text-on-critical-container text-[14px]">
                    {errorMsg}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2 w-full">
                  <button
                    type="button"
                    onClick={handleResume}
                    disabled={loading}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[15px] font-medium"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Resume interview</span>
                  </button>
                  {authToken && (
                    <button
                      type="button"
                      onClick={() => setActiveScreen('experiments')}
                      className="min-h-[44px] px-4 py-2.5 bg-surface hover:bg-surface-hover border border-border rounded-lg font-label text-[14px] font-medium text-text-primary"
                    >
                      Return to Experiment Lab
                    </button>
                  )}
                </div>
              </motion.section>
            )}

            {/* Completed & SHA-256 Verified */}
            {screenState === 'completed' && (
              <motion.section
                key="interview-completed"
                initial={prefersReduced ? false : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2 }}
                className="bg-surface border border-border rounded-xl p-8 shadow-2xs text-center flex flex-col items-center gap-4"
              >
                <div className="w-12 h-12 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
                  <Check className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-mono text-[12px] font-semibold text-success uppercase">
                    Completed &amp; verified
                  </span>
                  <h1 className="font-headline text-[28px] leading-[1.22] font-bold text-text-primary mt-1.5">
                    Thank you for your feedback
                  </h1>
                  <p className="font-body text-[15px] text-text-secondary mt-2 leading-relaxed">
                    Your responses have been hashed and recorded safely. You retain full control to withdraw your participation at any time.
                  </p>
                </div>

                {errorMsg && (
                  <div role="alert" className="w-full p-3 rounded-lg bg-critical-container text-on-critical-container text-[14px]">
                    {errorMsg}
                  </div>
                )}

                <div className="flex flex-col w-full gap-3 pt-2">
                  {authToken && (
                    <button
                      type="button"
                      onClick={() => setActiveScreen('experiments')}
                      className="w-full min-h-[44px] px-4 py-2.5 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[15px] font-medium"
                    >
                      Return to Experiment Lab
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleWithdraw}
                    disabled={loading}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-surface hover:bg-critical-container/60 text-critical border border-critical/30 rounded-lg font-label text-[14px] font-medium transition-colors"
                  >
                    <Undo2 className="w-4 h-4" aria-hidden="true" />
                    <span>Withdraw my response</span>
                  </button>
                </div>
              </motion.section>
            )}

            {/* Withdrawn by Participant */}
            {screenState === 'withdrawn' && (
              <motion.section
                key="interview-withdrawn"
                initial={prefersReduced ? false : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2 }}
                className="bg-surface border border-critical/25 rounded-xl p-8 shadow-2xs text-center flex flex-col items-center gap-4"
              >
                <div className="w-12 h-12 rounded-full bg-critical-container text-on-critical-container flex items-center justify-center">
                  <Undo2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-mono text-[12px] font-semibold text-critical uppercase">
                    Response withdrawn
                  </span>
                  <h1 className="font-headline text-[28px] leading-[1.22] font-bold text-text-primary mt-1.5">
                    Participation removed
                  </h1>
                  <p className="font-body text-[15px] text-text-secondary mt-2 leading-relaxed">
                    Your interview response has been withdrawn and linked decision criteria have been re-evaluated automatically.
                  </p>
                </div>
                {authToken && (
                  <button
                    type="button"
                    onClick={() => setActiveScreen('monitor')}
                    className="min-h-[44px] px-5 py-2.5 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[15px] font-medium"
                  >
                    Inspect regression update
                  </button>
                )}
              </motion.section>
            )}

            {/* Invalid or Expired Token */}
            {screenState === 'invalid' && (
              <motion.section
                key="interview-invalid"
                initial={prefersReduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-surface border border-border rounded-xl p-8 shadow-2xs text-center flex flex-col items-center gap-3.5"
              >
                <h1 className="font-headline text-[28px] leading-[1.22] font-bold text-text-primary">
                  Interview link unavailable
                </h1>
                <p className="font-body text-[15px] text-text-secondary leading-relaxed">
                  {invalidReason}
                </p>
                {authToken && (
                  <button
                    type="button"
                    onClick={() => setActiveScreen('experiments')}
                    className="min-h-[44px] mt-2 px-5 py-2.5 bg-primary-interaction text-on-primary-interaction rounded-lg font-label text-[15px] font-medium"
                  >
                    Back to Experiment Lab
                  </button>
                )}
              </motion.section>
            )}
          </AnimatePresence>
        </main>
      </div>

      <footer className="w-full pt-8 text-center">
        <span className="font-mono text-[12px] text-text-muted">
          Confidential Research Study · Responses SHA-256 hashed · Withdraw anytime
        </span>
      </footer>
    </div>
  );
};
