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
    <div className="w-9 h-9 rounded-lg bg-surface border border-border-strong flex items-center justify-center shrink-0 shadow-2xs">
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <motion.rect
          x="3.5"
          y="4.5"
          width="17"
          height="3.2"
          rx="1.2"
          fill="#172033"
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
                  fill: step >= 3 ? '#047857' : '#94A3B8',
                }
          }
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
    </div>
  );
};

export const PublicCustomerInterviewView: React.FC = () => {
  const { activeInterviewToken, setActiveScreen, refreshFromBackend } = useFounderOps();
  const token = activeInterviewToken || 'receptionist-audit';
  const [invalidReason, setInvalidReason] = useState<string>('This link is invalid, expired, or has already been closed.');

  const [screenState, setScreenState] = useState<InterviewScreenState>('active');
  const [step, setStep] = useState<number>(1);
  const [clinicName, setClinicName] = useState<string>('Kiran Dental Studio');
  const [consentChecked, setConsentChecked] = useState<boolean>(false);
  const [questionText, setQuestionText] = useState<string>(
    'How does your front desk currently handle patient appointment reminders and rescheduling?'
  );
  const [questionHelper, setQuestionHelper] = useState<string>(
    'Please describe your current daily workflow, including any manual steps or messaging tools.'
  );
  const [answer, setAnswer] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isTyping, setIsTyping] = useState<boolean>(false);

  // Validate token on mount against backend contract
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
        if (data.status === 'COMPLETED') setScreenState('completed');
        else if (data.status === 'WITHDRAWN') setScreenState('withdrawn');
        else if (data.status === 'ABANDONED') setScreenState('abandoned');
        else {
          setScreenState('active');
          if (data.consentGiven) setConsentChecked(true);
        }
      })
      .catch(() => {
        // Keep active view if transient network glitch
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
    if (!answer.trim()) {
      setErrorMsg('Please enter your response or choose Skip question.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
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

      if (step >= 3) {
        // Complete the session & persist verified evidence to backend
        const completeRes = await fetch(
          `/api/v1/public/interviews/${encodeURIComponent(token)}/complete`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clinicName: clinicName.trim() || 'Kiran Dental Studio' }),
          }
        );
        const completeData = await completeRes.json();
        if (!completeRes.ok) {
          throw new Error(completeData.error || 'Could not finalize interview.');
        }
        await refreshFromBackend();
        setScreenState('completed');
        return;
      }

      setStep((s) => s + 1);
      setQuestionText(
        data.nextQuestion || 'Roughly how much staff time does that process take each day?'
      );
      setQuestionHelper(data.helperText || 'Adaptive follow-up derived from your answer.');
      setAnswer('');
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
    setStep((s) => s + 1);
    setQuestionText(
      step === 1
        ? 'What part of patient scheduling creates the most unexpected follow-up work for your staff?'
        : 'Would your clinic consider testing a 14-day automated reminder pilot, and what safeguards would you require?'
    );
    setQuestionHelper('Next research prompt (previous question skipped).');
    setAnswer('');
  };

  // Distinct Exit (ABANDONED) — never conflated with completion!
  const handleExitEarly = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await fetch(`/api/v1/public/interviews/${encodeURIComponent(token)}/abandon`, {
        method: 'POST',
      });
      await refreshFromBackend();
    } catch {
      // Proceed to abandoned view
    } finally {
      setLoading(false);
      setScreenState('abandoned');
    }
  };

  const handleResume = async () => {
    setLoading(true);
    try {
      await fetch(`/api/v1/public/interviews/${encodeURIComponent(token)}/resume`, {
        method: 'POST',
      });
      setScreenState('active');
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
    <div className="min-h-screen bg-background text-text-primary font-body flex flex-col items-center justify-between px-4 py-8 max-w-md mx-auto w-full">
      <div className="w-full flex flex-col gap-4">
        {/* Minimal Mobile-First Header with Adaptive Visual Companion */}
        <header className="flex items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <AdaptiveCompanionSVG step={step} loading={loading} isTyping={isTyping} />
            <div className="min-w-0">
              <span className="block font-label text-[14px] font-semibold text-text-primary truncate">
                Clinic Workflow Research
              </span>
              <span className="block font-mono text-[11px] text-text-secondary">
                Adaptive interview · ~3 mins
              </span>
            </div>
          </div>

          {screenState === 'active' ? (
            <button
              type="button"
              onClick={handleExitEarly}
              disabled={loading}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-medium text-text-secondary hover:text-text-primary rounded-lg border border-border bg-surface shrink-0 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exit</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveScreen('experiments')}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-[12px] font-medium text-primary-interaction hover:text-primary rounded-lg border border-border bg-surface shrink-0 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Workspace</span>
            </button>
          )}
        </header>

        <AnimatePresence mode="wait">
          {screenState === 'active' && (
            <motion.div
              key="interview-active"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="flex flex-col gap-4"
            >
              {/* Privacy Disclosure & Explicit Consent */}
              <div className="bg-surface-secondary border border-border rounded-xl p-4 flex flex-col gap-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                  <p className="font-body text-[12px] text-text-secondary leading-[19px]">
                    You are participating in a confidential workflow research interview. Zero internal
                    company metrics are shared. You may exit early or withdraw your response at any
                    time.
                  </p>
                </div>
                <label className="flex items-start gap-2.5 cursor-pointer pt-2 border-t border-border">
                  <input
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => {
                      setConsentChecked(e.target.checked);
                      if (e.target.checked) setErrorMsg(null);
                    }}
                    className="mt-0.5 rounded border-border text-primary-interaction focus:ring-primary-interaction"
                  />
                  <span className="font-label text-[12px] font-medium text-text-primary">
                    I voluntarily consent to participate and understand my responses are confidential.
                  </span>
                </label>
              </div>

              {/* Progress Indicator */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[12px] text-text-secondary tabular-nums">
                    Question {step} of 3
                  </span>
                  <span className="font-mono text-[11px] text-text-secondary">
                    Neutral inquiry
                  </span>
                </div>
                <div className="w-full h-1.5 bg-surface-secondary rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-primary-interaction rounded-full"
                    initial={false}
                    animate={{ width: `${(step / 3) * 100}%` }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
              </div>

              {/* Adaptive Question Card */}
              <AnimatePresence mode="wait">
                <motion.main
                  key={`step-${step}`}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="bg-surface border border-border rounded-xl p-6 shadow-sm flex flex-col gap-4"
                >
                  <div>
                    <h1 className="font-headline text-[19px] leading-[1.3] font-semibold text-text-primary text-balance">
                      {questionText}
                    </h1>
                    <p className="font-body text-[13px] text-text-secondary mt-1.5">
                      {questionHelper}
                    </p>
                  </div>

                  {step === 1 && (
                    <div>
                      <label
                        htmlFor="participant-clinic"
                        className="block font-label text-[12px] font-medium text-text-secondary mb-1"
                      >
                        Clinic name (optional)
                      </label>
                      <input
                        id="participant-clinic"
                        type="text"
                        value={clinicName}
                        onChange={(e) => setClinicName(e.target.value)}
                        placeholder="e.g., Kiran Dental Studio"
                        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-[13px] text-text-primary focus:border-primary-interaction focus:outline-none focus:ring-2 focus:ring-primary-interaction/20"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="participant-answer" className="sr-only">
                      Your response
                    </label>
                    <textarea
                      id="participant-answer"
                      rows={4}
                      value={answer}
                      onFocus={() => setIsTyping(true)}
                      onBlur={() => setIsTyping(false)}
                      onChange={(e) => setAnswer(e.target.value)}
                      placeholder={
                        step === 1
                          ? "e.g., Our receptionist sends WhatsApp reminders manually each evening for next day's bookings..."
                          : 'Share your candid experience here...'
                      }
                      className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-[14px] text-text-primary focus:border-primary-interaction focus:outline-none focus:ring-2 focus:ring-primary-interaction/20"
                    />
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-lg bg-critical-container text-on-critical-container text-[12px]"
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
                    <button
                      type="button"
                      onClick={handleSkipQuestion}
                      disabled={loading}
                      className="px-2 py-1 text-[13px] font-medium text-text-secondary hover:text-text-primary"
                    >
                      Skip question
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmitResponse}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary-interaction hover:bg-primary disabled:opacity-60 text-on-primary-interaction rounded-lg font-label text-[13px] font-medium transition-colors"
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
                </motion.main>
              </AnimatePresence>
            </motion.div>
          )}

          {/* Distinct State 2: Exited Early (Abandoned — NOT Completed) */}
          {screenState === 'abandoned' && (
            <motion.section
              key="interview-abandoned"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.24 }}
              className="bg-surface border border-border rounded-xl p-8 shadow-sm text-center flex flex-col items-center gap-4"
            >
              <div className="w-12 h-12 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center">
                <LogOut className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <span className="font-mono text-[11px] font-semibold text-warning uppercase">
                  Interview exited early
                </span>
                <h2 className="font-headline text-[20px] font-semibold text-text-primary mt-1">
                  Session paused — not counted
                </h2>
                <p className="font-body text-[13px] text-text-secondary mt-1.5">
                  You exited before completing the interview. No partial answers were counted as a
                  verified pilot commitment.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleResume}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[13px] font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Resume interview</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveScreen('experiments')}
                  className="px-4 py-2 bg-surface hover:bg-surface-hover border border-border rounded-lg font-label text-[13px] font-medium text-text-primary"
                >
                  Return to Experiment Lab
                </button>
              </div>
            </motion.section>
          )}

          {/* Distinct State 3: Completed & Persisted */}
          {screenState === 'completed' && (
            <motion.section
              key="interview-completed"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.24 }}
              className="bg-surface border border-border rounded-xl p-8 shadow-sm text-center flex flex-col items-center gap-4"
            >
              <div className="w-12 h-12 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
                <Check className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <span className="font-mono text-[11px] font-semibold text-success uppercase">
                  Completed &amp; verified
                </span>
                <h2 className="font-headline text-[21px] font-semibold text-text-primary mt-1">
                  Thank you for your feedback
                </h2>
                <p className="font-body text-[13px] text-text-secondary mt-1.5">
                  Your responses have been hashed and recorded safely. You retain full control to
                  withdraw your participation at any time.
                </p>
              </div>

              {errorMsg && (
                <div role="alert" className="w-full p-2.5 rounded-lg bg-critical-container text-on-critical-container text-[12px]">
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-col w-full gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveScreen('experiments')}
                  className="w-full px-4 py-2 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[13px] font-medium"
                >
                  Return to Experiment Lab
                </button>
                <button
                  type="button"
                  onClick={handleWithdraw}
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-surface hover:bg-critical-container/60 text-critical border border-critical/30 rounded-lg font-label text-[12px] font-medium transition-colors"
                >
                  <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Withdraw my response</span>
                </button>
              </div>
            </motion.section>
          )}

          {/* Distinct State 4: Withdrawn by Participant */}
          {screenState === 'withdrawn' && (
            <motion.section
              key="interview-withdrawn"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.24 }}
              className="bg-surface border border-critical/25 rounded-xl p-8 shadow-sm text-center flex flex-col items-center gap-4"
            >
              <div className="w-12 h-12 rounded-full bg-critical-container text-on-critical-container flex items-center justify-center">
                <Undo2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <span className="font-mono text-[11px] font-semibold text-critical uppercase">
                  Response withdrawn
                </span>
                <h2 className="font-headline text-[20px] font-semibold text-text-primary mt-1">
                  Participation removed
                </h2>
                <p className="font-body text-[13px] text-text-secondary mt-1.5">
                  Your interview response has been withdrawn and linked decision criteria have been
                  re-evaluated automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveScreen('monitor')}
                className="px-4 py-2 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[13px] font-medium"
              >
                Inspect regression update
              </button>
            </motion.section>
          )}

          {/* Distinct State 5: Invalid or Expired Token */}
          {screenState === 'invalid' && (
            <motion.section
              key="interview-invalid"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-surface border border-border rounded-xl p-8 shadow-sm text-center flex flex-col items-center gap-3"
            >
              <h2 className="font-headline text-[19px] font-semibold text-text-primary">
                Interview link unavailable
              </h2>
              <p className="font-body text-[13px] text-text-secondary">
                {invalidReason}
              </p>
              <button
                type="button"
                onClick={() => setActiveScreen('experiments')}
                className="mt-2 px-4 py-2 bg-primary-interaction text-on-primary-interaction rounded-lg font-label text-[13px] font-medium"
              >
                Back to Experiment Lab
              </button>
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      <footer className="w-full pt-8 text-center">
        <span className="font-mono text-[11px] text-text-secondary">
          Powered by FounderOps · Confidential Research · Token {token.substring(0, 12)}
        </span>
      </footer>
    </div>
  );
};
