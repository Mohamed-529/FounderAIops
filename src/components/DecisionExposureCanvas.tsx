import React, { useEffect, useRef, useState } from 'react';
import { formatINR } from '../context/FounderOpsContext';
import { Decision } from '../types';

export interface DecisionExposureCanvasProps {
  decisions: Decision[];
  selectedDecisionId: string | null;
  onHoverDecision: (decision: Decision | null) => void;
  onSelectDecision: (decision: Decision) => void;
  onOpenDecisionWorkspace: (decisionId: string) => void;
}

function getToneColors(status: Decision['status']): {
  bar: string;
  barSoft: string;
  text: string;
  label: string;
} {
  switch (status) {
    case 'REVALIDATION':
    case 'REJECTED':
      return {
        bar: '#DC2626',
        barSoft: '#FEE2E2',
        text: '#B91C1C',
        label: 'AT RISK',
      };
    case 'PAUSED':
    case 'DEFERRED':
      return {
        bar: '#D97706',
        barSoft: '#FEF3C7',
        text: '#B45309',
        label: 'BLOCKED',
      };
    case 'APPROVED':
      return {
        bar: '#059669',
        barSoft: '#D1FAE5',
        text: '#047857',
        label: 'VALID',
      };
    default:
      return {
        bar: '#4F46E5',
        barSoft: '#E0E7FF',
        text: '#3730A3',
        label: 'IN REVIEW',
      };
  }
}

export const DecisionExposureCanvas: React.FC<DecisionExposureCanvasProps> = ({
  decisions,
  selectedDecisionId,
  onHoverDecision,
  onSelectDecision,
  onOpenDecisionWorkspace,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const rowBoundsRef = useRef<Array<{ id: string; y0: number; y1: number }>>([]);

  const visibleDecisions = decisions.slice(0, 5);
  const maxBudget = Math.max(...visibleDecisions.map((d) => d.budget), 1);
  const totalExposure = visibleDecisions
    .filter((d) => d.status !== 'REJECTED')
    .reduce((s, d) => s + d.budget, 0);
  const atRiskExposure = visibleDecisions
    .filter((d) => d.status === 'REVALIDATION' || d.status === 'PAUSED')
    .reduce((s, d) => s + d.budget, 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(canvas.clientWidth || 420, 260);
    const height = Math.max(canvas.clientHeight || 228, 190);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Light crisp neutral background
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    // Subtle horizontal grid lines
    const padLeft = 72;
    const padRight = 84;
    const padTop = 18;
    const chartW = Math.max(width - padLeft - padRight, 90);
    const rowCount = Math.max(visibleDecisions.length, 1);
    const rowH = Math.min(44, Math.floor((height - padTop - 16) / rowCount));

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    for (let t = 0; t <= 4; t++) {
      const gx = Math.round(padLeft + (chartW * t) / 4) + 0.5;
      ctx.beginPath();
      ctx.moveTo(gx, padTop - 6);
      ctx.lineTo(gx, padTop + rowCount * rowH);
      ctx.stroke();
    }

    const bounds: Array<{ id: string; y0: number; y1: number }> = [];

    visibleDecisions.forEach((dec, idx) => {
      const y = padTop + idx * rowH;
      const isSelected = dec.id === selectedDecisionId;
      const isHovered = dec.id === hoveredId;
      const tone = getToneColors(dec.status);

      bounds.push({ id: dec.id, y0: y, y1: y + rowH - 4 });

      if (isSelected || isHovered) {
        ctx.fillStyle = isSelected ? '#EEF2FF' : '#F8FAFC';
        ctx.beginPath();
        ctx.roundRect(4, y + 2, width - 8, rowH - 8, 6);
        ctx.fill();
      }

      // Left ID label
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = isSelected ? '#3730A3' : '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(dec.id, 12, y + rowH / 2 - 2);

      // Bar background track
      const barY = y + rowH / 2 - 8;
      const barH = 12;
      ctx.fillStyle = '#F1F5F9';
      ctx.beginPath();
      ctx.roundRect(padLeft, barY, chartW, barH, 4);
      ctx.fill();

      // Budget exposure bar width
      const wRatio = Math.max(0.08, dec.budget / maxBudget);
      const fillW = Math.round(chartW * wRatio);
      ctx.fillStyle = tone.barSoft;
      ctx.beginPath();
      ctx.roundRect(padLeft, barY, fillW, barH, 4);
      ctx.fill();

      // Verified acceptance ratio overlay inside budget bar
      const passCount = dec.acceptanceCriteria.filter((c) => c.status === 'PASS').length;
      const totalAc = Math.max(dec.acceptanceCriteria.length, 1);
      const verifiedW = Math.max(6, Math.round(fillW * (passCount / totalAc)));
      ctx.fillStyle = tone.bar;
      ctx.beginPath();
      ctx.roundRect(padLeft, barY, verifiedW, barH, 4);
      ctx.fill();

      // Right numeric exposure
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = tone.text;
      ctx.textAlign = 'right';
      ctx.fillText(formatINR(dec.budget), width - 12, y + rowH / 2 - 2);
    });

    rowBoundsRef.current = bounds;
  }, [visibleDecisions, selectedDecisionId, hoveredId, maxBudget]);

  const findRowAtY = (y: number): Decision | null => {
    const match = rowBoundsRef.current.find((b) => y >= b.y0 && y <= b.y1);
    if (!match) return null;
    return visibleDecisions.find((d) => d.id === match.id) ?? null;
  };

  return (
    <div className="w-full h-full bg-surface flex flex-col justify-between p-5 lg:p-6 gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="font-mono text-[11px] font-semibold tracking-[0.05em] text-text-secondary uppercase block">
            Portfolio Risk &amp; Readiness Matrix
          </span>
          <p className="font-body text-[12px] text-text-secondary mt-0.5">
            Bar width = capital committed · Filled progress = verified criteria. Select a row to inspect.
          </p>
        </div>
        <span className="font-mono text-[11px] font-semibold text-text-primary tabular-nums shrink-0">
          {formatINR(atRiskExposure)} / {formatINR(totalExposure)} exposed
        </span>
      </div>

      {/* Data-Driven Interactive 2D Canvas */}
      <div className="border border-border rounded-lg bg-surface p-2">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Capital exposure and criterion verification readiness across active business commitments"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const hit = findRowAtY(e.clientY - rect.top);
            setHoveredId(hit?.id ?? null);
            e.currentTarget.style.cursor = hit ? 'pointer' : 'default';
            onHoverDecision(hit);
          }}
          onMouseLeave={() => {
            setHoveredId(null);
            onHoverDecision(null);
          }}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const hit = findRowAtY(e.clientY - rect.top);
            if (hit) onSelectDecision(hit);
          }}
          onDoubleClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const hit = findRowAtY(e.clientY - rect.top);
            if (hit) onOpenDecisionWorkspace(hit.id);
          }}
          className="w-full h-[212px] block"
        />
      </div>

      {/* Keyboard-Accessible Decision Readiness Selector Strip */}
      <div className="flex flex-col gap-1.5">
        {visibleDecisions.map((dec) => {
          const passCount = dec.acceptanceCriteria.filter((c) => c.status === 'PASS').length;
          const totalAc = Math.max(dec.acceptanceCriteria.length, 1);
          const isSelected = (selectedDecisionId ?? visibleDecisions[0]?.id) === dec.id;
          const tone = getToneColors(dec.status);
          return (
            <button
              key={dec.id}
              type="button"
              onClick={() => onSelectDecision(dec)}
              onMouseEnter={() => onHoverDecision(dec)}
              onMouseLeave={() => onHoverDecision(null)}
              className={`w-full px-3 py-1.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                isSelected
                  ? 'bg-primary-container/60 border-primary/30'
                  : 'bg-surface hover:bg-surface-hover border-border'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2 h-2 rounded-xs shrink-0"
                  style={{ backgroundColor: tone.bar }}
                  aria-hidden="true"
                />
                <span className="font-mono text-[11px] font-semibold text-text-primary shrink-0">
                  {dec.id}
                </span>
                <span className="font-label text-[12px] text-text-secondary truncate">
                  {dec.shortTitle}
                </span>
              </div>
              <span className="font-mono text-[11px] tabular-nums shrink-0" style={{ color: tone.text }}>
                {passCount}/{totalAc} rules · {tone.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
