import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileEdit,
  PauseCircle,
  PlayCircle,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { DecisionStatus, EvidenceStatus, ExperimentStatus } from '../types';

interface DecisionStatusBadgeProps {
  status: DecisionStatus;
}

export const DecisionStatusBadge: React.FC<DecisionStatusBadgeProps> = ({ status }) => {
  switch (status) {
    case 'REVALIDATION':
    case 'REJECTED':
      return (
        <span
          role="status"
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-critical-container text-on-critical-container border border-critical/25 font-mono text-[12px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0"
        >
          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'NEEDS REVIEW':
    case 'OVERRIDDEN':
      return (
        <span
          role="status"
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-warning-container text-on-warning-container border border-warning/25 font-mono text-[12px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'APPROVED':
      return (
        <span
          role="status"
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-success-container text-on-success-container border border-success/25 font-mono text-[12px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'PAUSED':
    case 'DEFERRED':
    default:
      return (
        <span
          role="status"
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-surface-secondary text-text-secondary border border-border font-mono text-[12px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0"
        >
          <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
  }
};

export const EvidenceStatusBadge: React.FC<{ status: EvidenceStatus }> = ({ status }) => {
  switch (status) {
    case 'WITHDRAWN':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-critical-container text-on-critical-container border border-critical/25 font-mono text-[12px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0">
          <XCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'DISPUTED':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-warning-container text-on-warning-container border border-warning/25 font-mono text-[12px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0">
          <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'VERIFIED':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-success-container text-on-success-container border border-success/25 font-mono text-[12px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0">
          <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
  }
};

export const ExperimentStatusBadge: React.FC<{ status: ExperimentStatus }> = ({ status }) => {
  switch (status) {
    case 'AWAITING APPROVAL':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-warning-container text-on-warning-container border border-warning/25 font-mono text-[12px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0">
          <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'RUNNING':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-info-container text-on-info-container border border-info/25 font-mono text-[12px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0">
          <PlayCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-success-container text-on-success-container border border-success/25 font-mono text-[12px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0">
          <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'FAILED':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-critical-container text-on-critical-container border border-critical/25 font-mono text-[12px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0">
          <XCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
    case 'DRAFT':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-secondary text-text-secondary border border-border font-mono text-[12px] font-semibold tracking-[0.03em] whitespace-nowrap shrink-0">
          <FileEdit className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{status}</span>
        </span>
      );
  }
};
