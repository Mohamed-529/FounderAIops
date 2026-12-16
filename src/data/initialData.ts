import { AgentActivityItem, Decision, EvidenceAlert, Experiment } from '../types';

export const INITIAL_DECISIONS: Decision[] = [
  {
    id: 'DEC-01',
    shortTitle: 'Dental appointment automation SaaS',
    fullTitle: 'Launch appointment automation SaaS for independent dental clinics',
    subtitle: '60-day launch',
    status: 'REVALIDATION',
    budget: 200000,
    timeline: '60 days',
    lastUpdated: '2026-12-16 05:42 IST',
    commitment:
      'Commit ₹2,00,000 over 60 days to build and launch an automated WhatsApp and SMS appointment reminder SaaS targeting independent dental clinics (1–4 chairs).',
    nextActionLabel: 'Review regression',
    nextActionTarget: 'decisions',
    acceptanceCriteria: [
      {
        id: 'AC-01',
        label: 'At least 4 independent customers report recurring appointment coordination pain',
        currentCount: 4,
        requiredCount: 4,
        status: 'PASS',
        causalSummary: 'AC-01: 4/4 clinic interviews confirm recurring appointment pain (EV-01..EV-04).',
      },
      {
        id: 'AC-02',
        label: 'At least 3 customers report a time-consuming manual workaround',
        currentCount: 3,
        requiredCount: 3,
        status: 'PASS',
        causalSummary: 'AC-02: 3/3 clinics report 60-90 min daily manual WhatsApp reminders (EV-02, EV-04, EV-05).',
      },
      {
        id: 'AC-03',
        label: 'At least 3 customers describe measurable operational consequences',
        currentCount: 3,
        requiredCount: 3,
        status: 'PASS',
        causalSummary: 'AC-03: 3/3 clinics report 3-5 weekly no-shows costing chair time (EV-03, EV-04, EV-06).',
      },
      {
        id: 'AC-04',
        label: 'At least 3 customers provide genuine pilot commitments',
        currentCount: 2,
        requiredCount: 3,
        status: 'FAIL',
        causalSummary: 'AC-04 FAILED: DentCare Clinic (EV-07) withdrew pilot commitment. 2 of 3 required pilots remain.',
      },
    ],
    assumptions: [
      {
        id: 'ASM-04',
        title: 'ASM-04: Independent clinics will commit to a 14-day pilot before full build',
        status: 'AT RISK',
        detail:
          'Depends on AC-04 (3 genuine pilot commitments). Impacted by EV-07 withdrawal; blocks DEC-02 onboarding hire.',
      },
      {
        id: 'ASM-01',
        title: 'ASM-01: Receptionists spend >60 min/day on manual patient reminder outreach',
        status: 'VALID',
        detail:
          'Supported by EV-02, EV-04, and EV-05 verified clinic interviews across 1–4 chair practices.',
      },
    ],
    missingInfo: {
      summary: '1 additional verified pilot commitment required to restore AC-04.',
      linkedExperimentId: 'EXP-05',
    },
    evidence: [
      {
        id: 'EV-07',
        title: 'DentCare Clinic (EV-07)',
        status: 'WITHDRAWN',
        timestamp: '2026-12-16 05:38 IST',
        quote:
          '"We are pausing new software pilots until Q2 because our front-desk manager is leaving next month."',
        source: 'Direct clinic email reply · Affects AC-04',
        affects: 'AC-04',
        accepted: false,
      },
      {
        id: 'EV-04',
        title: 'SmileCare Dental Clinic (EV-04)',
        status: 'VERIFIED',
        timestamp: '2026-12-14 14:20 IST',
        quote:
          '"My receptionist spends 90 minutes every evening messaging patients on WhatsApp to confirm next-day root canal slots, and we still get 3–4 no-shows a week."',
        source: 'Customer Interview #04 · Confirms AC-01, AC-02, AC-03, AC-04',
        affects: 'AC-01, AC-02, AC-03, AC-04',
        accepted: true,
      },
    ],
    consequencesSummary:
      'Proceeding commits ₹2,00,000 in engineering spend while pilot commitment threshold AC-04 is failing (2/3). Dependent hiring decision DEC-02 (₹95,000) will remain blocked until revalidation completes.',
  },
  {
    id: 'DEC-02',
    shortTitle: 'Clinic onboarding specialist hire',
    fullTitle: 'Hire part-time clinic onboarding specialist for pilot rollouts',
    subtitle: 'Dependent on DEC-01',
    status: 'PAUSED',
    budget: 95000,
    timeline: '90 days',
    lastUpdated: '2026-12-16 05:41 IST',
    dependentOn: 'DEC-01',
    commitment:
      'Allocate ₹95,000 over 90 days for a part-time onboarding specialist to configure WhatsApp templates and train dental clinic receptionists.',
    nextActionLabel: 'View dependency',
    nextActionTarget: 'monitor',
    acceptanceCriteria: [
      {
        id: 'AC-05',
        label: 'Parent product launch decision DEC-01 must be in valid APPROVED state',
        currentCount: 0,
        requiredCount: 1,
        status: 'FAIL',
        causalSummary: 'AC-05 BLOCKED: DEC-01 dropped to REVALIDATION after EV-07 withdrawal.',
      },
      {
        id: 'AC-05B',
        label: 'At least 2 clinics request guided onboarding during pilot setup',
        currentCount: 2,
        requiredCount: 2,
        status: 'PASS',
        causalSummary: 'AC-05B: SmileCare and Pearl Dental confirmed setup assistance preference.',
      },
      {
        id: 'AC-05C',
        label: 'Onboarding time per clinic exceeds 4 hours without tooling',
        currentCount: 0,
        requiredCount: 1,
        status: 'UNKNOWN',
        causalSummary: 'AC-05C UNKNOWN: Pending first live clinic setup timing.',
      },
    ],
    assumptions: [
      {
        id: 'ASM-05',
        title: 'ASM-05: Clinics require live hands-on template configuration',
        status: 'OPEN',
        detail: 'Requires validation once DEC-01 re-enters active pilot rollout.',
      },
    ],
    missingInfo: {
      summary: 'Automatically paused until DEC-01 passes AC-04 revalidation.',
      linkedExperimentId: 'EXP-05',
    },
    evidence: [
      {
        id: 'EV-08',
        title: 'Pearl Dental Associates (EV-08)',
        status: 'VERIFIED',
        timestamp: '2026-12-13 18:10 IST',
        quote:
          '"Our staff can use WhatsApp Web, but we would need someone to help set up the clinic calendar sync on day one."',
        source: 'Customer Interview #03 · Confirms AC-05B',
        affects: 'AC-05B',
        accepted: true,
      },
    ],
    consequencesSummary:
      'Hiring an onboarding specialist before DEC-01 has 3 confirmed pilots risks ₹95,000 in idle contractor retainer.',
  },
  {
    id: 'DEC-03',
    shortTitle: 'Annual clinic pricing tier (₹2,400/mo)',
    fullTitle: 'Annual clinic pricing tier (₹2,400/mo)',
    subtitle: 'Independent',
    status: 'NEEDS REVIEW',
    budget: 50000,
    timeline: '30 days',
    lastUpdated: '2026-12-15 19:05 IST',
    commitment:
      'Commit ₹50,000 to build annual billing workflows, GST invoicing, and 2-months-free discount tier at ₹2,400/mo.',
    nextActionLabel: 'Review evidence',
    nextActionTarget: 'decisions',
    acceptanceCriteria: [
      {
        id: 'AC-06A',
        label: 'At least 4 clinics accept ₹2,400/mo pricing anchor without objection',
        currentCount: 4,
        requiredCount: 4,
        status: 'PASS',
        causalSummary: 'AC-06A: 4/5 surveyed clinics confirmed ₹2,400/mo fits software budget (EV-09).',
      },
      {
        id: 'AC-06B',
        label: 'Gross margin remains above 75% after WhatsApp Business API fees',
        currentCount: 1,
        requiredCount: 1,
        status: 'PASS',
        causalSummary: 'AC-06B: Unit economics model confirms 81% gross margin at 1,200 reminders/mo.',
      },
      {
        id: 'AC-06',
        label: 'At least 2 clinics express willingness to prepay annually',
        currentCount: 1,
        requiredCount: 2,
        status: 'REVIEW',
        causalSummary: 'AC-06 REVIEW: Only 1 of 5 clinics indicated willingness for annual prepay; 4 prefer monthly.',
      },
    ],
    assumptions: [
      {
        id: 'ASM-06',
        title: 'ASM-06: Independent clinics will prepay annually for a 16% discount',
        status: 'OPEN',
        detail: 'Linked to EXP-06 draft pricing check and EV-09 survey.',
      },
    ],
    missingInfo: {
      summary: 'Run EXP-06 pricing preference check before building annual GST invoicing.',
      linkedExperimentId: 'EXP-06',
    },
    evidence: [
      {
        id: 'EV-09',
        title: 'Pricing Benchmark Survey (EV-09)',
        status: 'VERIFIED',
        timestamp: '2026-12-15 16:40 IST',
        quote:
          '"₹2,400/month is reasonable if it saves 10+ no-shows, though we prefer monthly UPI autopay during the first quarter."',
        source: 'Structured survey (n=5 clinics) · Confirms AC-06A, flags AC-06',
        affects: 'AC-06A, AC-06',
        accepted: true,
      },
    ],
    consequencesSummary:
      'Building annual prepay billing immediately risks ₹50,000 in billing integration effort before confirming clinics actually want annual contracts.',
  },
];

export const INITIAL_EXPERIMENTS: Experiment[] = [
  {
    id: 'EXP-05',
    title: 'Targeted pilot revalidation interviews',
    status: 'AWAITING APPROVAL',
    subtitle: 'Linked: DEC-01 · AC-04',
    linkedDecisionId: 'DEC-01',
    linkedCriterionId: 'AC-04',
    description:
      'Addresses evidence gap on DEC-01 (Dental SaaS): Obtain 1 additional genuine pilot commitment after DentCare withdrawal.',
    method: 'AI-guided interview',
    budgetCap: '₹2,500',
    duration: '7 days',
    responsesCurrent: 0,
    responsesTarget: 3,
    successCriteria:
      'Experiment passes when at least 1 independent dental clinic confirms willingness to run a 14-day appointment reminder pilot and provides a target onboarding week.',
    channels: [
      { label: 'Public AI-guided web interview', status: 'SUPPORTED' },
      { label: 'Automated WhatsApp outreach', status: 'NOT CONNECTED' },
      { label: 'Stripe pilot deposit link', status: 'UNAVAILABLE' },
    ],
    shareUrl: '',
  },
  {
    id: 'EXP-04',
    title: 'Clinic receptionist audit',
    status: 'RUNNING',
    subtitle: '2/4 responses collected',
    linkedDecisionId: 'DEC-01',
    linkedCriterionId: 'AC-02',
    description:
      'Time-and-motion evening reminder audit with dental clinic front-desk coordinators across Bengaluru & Pune.',
    method: 'Structured workflow log',
    budgetCap: '₹1,500',
    duration: '5 days',
    responsesCurrent: 2,
    responsesTarget: 4,
    successCriteria:
      'Pass if 3+ receptionists log >45 minutes/day on manual confirmation calls and WhatsApp follow-ups.',
    channels: [
      { label: 'Public AI-guided web interview', status: 'SUPPORTED' },
      { label: 'Automated WhatsApp outreach', status: 'NOT CONNECTED' },
      { label: 'Stripe pilot deposit link', status: 'UNAVAILABLE' },
    ],
    shareUrl: 'https://founderops.app/i/receptionist-audit',
    approvedBy: 'Aarav Mehta',
  },
  {
    id: 'EXP-03',
    title: 'Dental clinic discovery #1',
    status: 'COMPLETED',
    subtitle: '6/6 verified · 3 pilots initially',
    linkedDecisionId: 'DEC-01',
    linkedCriterionId: 'AC-01',
    description:
      'Initial qualitative discovery batch verifying appointment coordination pain and no-show rates across 6 clinics.',
    method: 'AI-guided interview',
    budgetCap: '₹3,000',
    duration: '10 days',
    responsesCurrent: 6,
    responsesTarget: 6,
    successCriteria:
      'At least 4 clinics report recurring scheduling pain and 3 provide verbal or email pilot commitments.',
    channels: [
      { label: 'Public AI-guided web interview', status: 'SUPPORTED' },
      { label: 'Automated WhatsApp outreach', status: 'NOT CONNECTED' },
      { label: 'Stripe pilot deposit link', status: 'UNAVAILABLE' },
    ],
    shareUrl: 'https://founderops.app/i/dental-discovery-1',
    approvedBy: 'Aarav Mehta',
  },
  {
    id: 'EXP-02',
    title: 'Cold LinkedIn outbound test',
    status: 'FAILED',
    subtitle: '0 responses in 10 days',
    linkedDecisionId: 'DEC-01',
    linkedCriterionId: 'AC-04',
    description:
      'Tested cold LinkedIn outreach to dental clinic owners for 15-minute workflow discovery calls.',
    method: 'Direct DM sequence',
    budgetCap: '₹1,000',
    duration: '10 days',
    responsesCurrent: 0,
    responsesTarget: 5,
    successCriteria: 'At least 3 clinics book a 15-minute discovery interview.',
    channels: [
      { label: 'Public AI-guided web interview', status: 'SUPPORTED' },
      { label: 'Automated WhatsApp outreach', status: 'NOT CONNECTED' },
      { label: 'Stripe pilot deposit link', status: 'UNAVAILABLE' },
    ],
    shareUrl: 'https://founderops.app/i/linkedin-outbound',
    approvedBy: 'Aarav Mehta',
  },
  {
    id: 'EXP-06',
    title: 'Annual pricing check',
    status: 'DRAFT',
    subtitle: 'Linked: DEC-03',
    linkedDecisionId: 'DEC-03',
    linkedCriterionId: 'AC-06',
    description:
      'Validate whether clinics will commit to annual prepay at ₹2,400/mo (2 months free) vs monthly UPI autopay.',
    method: 'AI-guided pricing interview',
    budgetCap: '₹1,200',
    duration: '5 days',
    responsesCurrent: 0,
    responsesTarget: 5,
    successCriteria:
      'At least 2 of 5 clinics select the annual prepay option when presented alongside monthly billing.',
    channels: [
      { label: 'Public AI-guided web interview', status: 'SUPPORTED' },
      { label: 'Automated WhatsApp outreach', status: 'NOT CONNECTED' },
      { label: 'Stripe pilot deposit link', status: 'UNAVAILABLE' },
    ],
    shareUrl: 'https://founderops.app/i/annual-pricing-check',
  },
];

export const INITIAL_ALERTS: EvidenceAlert[] = [
  {
    id: 'ALT-01',
    severity: 'critical',
    title: 'DentCare Clinic withdrew pilot commitment',
    meta: 'Source: Clinic email reply · Affects DEC-01 (AC-04)',
    timeAgo: '2h ago',
  },
  {
    id: 'ALT-02',
    severity: 'success',
    title: 'SmileCare Dental interview verified',
    meta: 'Source: Customer interview #04 · Confirms AC-01, AC-02',
    timeAgo: '1d ago',
  },
];

export const INITIAL_ACTIVITY: AgentActivityItem[] = [
  {
    id: 'ACT-01',
    title: 'Prepared targeted revalidation experiment EXP-05',
    meta: 'Waiting for founder approval · 2.1s',
    timestamp: '05:42 IST',
  },
  {
    id: 'ACT-02',
    title: 'Re-evaluated acceptance test AC-04 (2/3 → FAIL)',
    meta: 'Deterministic rule check · 0.4s',
    timestamp: '05:41 IST',
  },
  {
    id: 'ACT-03',
    title: 'Paused dependent decision DEC-02 pending DEC-01',
    meta: 'Dependency graph propagation · 0.2s',
    timestamp: '05:41 IST',
  },
];
