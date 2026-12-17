import crypto from 'crypto';
import { type AppDatabase, computeDecisionVersionHash, verifySnapshot, dbInstance, type StoredDecision } from './persistence.ts';
import {
  ensureRevalidationExperimentDraft,
  matchesCriterionToken,
  propagateDecisionCascade,
  textReferencesId,
} from './experiments.ts';

export interface GraphNode {
  id: string;
  type: 'EVIDENCE' | 'CRITERION' | 'ASSUMPTION' | 'DECISION';
  label: string;
  status: string;
  detail: string;
  budget?: number;
  expiresAt?: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  status: 'ACTIVE' | 'BROKEN' | 'UNAFFECTED';
}

export interface RegressionEvaluationResult {
  cascadeTriggered: boolean;
  topologicalOrder: string[];
  failedRootNodes: string[];
  affectedNodes: string[];
  affectedDecisions: string[];
  unaffectedDecisions: string[];
  invalidatedApprovals: string[];
}

export interface DependencyGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  snapshots: {
    version: string;
    timestamp: string;
    description: string;
    hash: string;
  }[];
  evaluation: RegressionEvaluationResult;
}

export interface RegressionEvent {
  eventId: string;
  sequence: number;
  entityId: string;
  kind: 'EVIDENCE_WITHDRAWN' | 'EVIDENCE_EXPIRED' | 'EVIDENCE_CONTRADICTED' | 'EVIDENCE_VERIFIED';
  timestamp: string;
}

export function detectCycle(edges: GraphEdge[]): boolean {
  const adj = new Map<string, string[]>();
  for (const edge of edges) {
    const list = adj.get(edge.from) || [];
    list.push(edge.to);
    adj.set(edge.from, list);
  }

  const visited = new Set<string>();
  const recStack = new Set<string>();

  function dfs(node: string): boolean {
    visited.add(node);
    recStack.add(node);

    const neighbors = adj.get(node) || [];
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        if (dfs(neighbor)) return true;
      } else if (recStack.has(neighbor)) {
        return true;
      }
    }

    recStack.delete(node);
    return false;
  }

  for (const node of adj.keys()) {
    if (!visited.has(node)) {
      if (dfs(node)) return true;
    }
  }

  return false;
}

export function topologicalSort(nodes: GraphNode[], edges: GraphEdge[]): string[] {
  if (detectCycle(edges)) {
    throw new Error('Circular dependency detected in decision graph!');
  }

  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const node of nodes) {
    inDegree.set(node.id, 0);
    adj.set(node.id, []);
  }

  for (const edge of edges) {
    if (!adj.has(edge.from)) adj.set(edge.from, []);
    if (!inDegree.has(edge.from)) inDegree.set(edge.from, 0);
    if (!inDegree.has(edge.to)) inDegree.set(edge.to, 0);
    adj.get(edge.from)!.push(edge.to);
    inDegree.set(edge.to, (inDegree.get(edge.to) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const [nodeId, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(nodeId);
  }

  const order: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    order.push(current);
    for (const next of adj.get(current) || []) {
      const nextDeg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }

  if (order.length !== inDegree.size) {
    throw new Error('Circular dependency detected during topological sort!');
  }

  return order;
}

function isNodeFailing(node: GraphNode, nowMs: number): boolean {
  const upper = node.status.toUpperCase();
  if (
    upper.startsWith('FAIL') ||
    upper === 'WITHDRAWN' ||
    upper === 'DISPUTED' ||
    upper === 'EXPIRED' ||
    upper === 'CONTRADICTED' ||
    upper === 'AT RISK' ||
    upper === 'REOPENED' ||
    upper === 'REVALIDATION'
  ) {
    return true;
  }
  if (node.expiresAt && new Date(node.expiresAt).getTime() <= nowMs) {
    return true;
  }
  return false;
}

export function evaluateGraphRegression(
  nodes: GraphNode[],
  edges: GraphEdge[],
  options?: { nowMs?: number; previouslyApprovedDecisionIds?: string[] }
): RegressionEvaluationResult {
  const nowMs = options?.nowMs ?? Date.now();
  const topologicalOrder = topologicalSort(nodes, edges);

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map<string, string[]>();
  for (const edge of edges) {
    const list = adj.get(edge.from) || [];
    list.push(edge.to);
    adj.set(edge.from, list);
  }

  const failedRootNodes: string[] = [];
  const affectedSet = new Set<string>();

  for (const nodeId of topologicalOrder) {
    const node = nodeMap.get(nodeId);
    if (!node) continue;
    const isRootTrigger =
      (node.type === 'EVIDENCE' || node.type === 'CRITERION') && isNodeFailing(node, nowMs);
    if (isRootTrigger) {
      failedRootNodes.push(nodeId);
      affectedSet.add(nodeId);
    }
  }

  const bfsQueue = [...failedRootNodes];
  while (bfsQueue.length > 0) {
    const curr = bfsQueue.shift()!;
    for (const next of adj.get(curr) || []) {
      if (!affectedSet.has(next)) {
        affectedSet.add(next);
        bfsQueue.push(next);
      }
    }
  }

  const allDecisions = nodes.filter((n) => n.type === 'DECISION').map((n) => n.id);
  const affectedDecisions = allDecisions.filter((id) => affectedSet.has(id));
  const unaffectedDecisions = allDecisions.filter((id) => !affectedSet.has(id));
  const prevApproved = new Set(options?.previouslyApprovedDecisionIds || []);
  const invalidatedApprovals = affectedDecisions.filter(
    (id) => prevApproved.size === 0 || prevApproved.has(id)
  );

  return {
    cascadeTriggered: affectedDecisions.length > 0,
    topologicalOrder,
    failedRootNodes,
    affectedNodes: Array.from(affectedSet),
    affectedDecisions,
    unaffectedDecisions,
    invalidatedApprovals,
  };
}

export class RegressionEventProcessor {
  private processedIds = new Set<string>();
  private lastSequenceByEntity = new Map<string, number>();

  public ingest(event: RegressionEvent): {
    accepted: boolean;
    reason: 'APPLIED' | 'DUPLICATE_EVENT' | 'OUT_OF_ORDER_EVENT';
  } {
    if (this.processedIds.has(event.eventId)) {
      return { accepted: false, reason: 'DUPLICATE_EVENT' };
    }
    const prevSeq = this.lastSequenceByEntity.get(event.entityId) ?? -1;
    if (event.sequence <= prevSeq) {
      return { accepted: false, reason: 'OUT_OF_ORDER_EVENT' };
    }

    this.processedIds.add(event.eventId);
    this.lastSequenceByEntity.set(event.entityId, event.sequence);
    return { accepted: true, reason: 'APPLIED' };
  }
}

export function computeDependencyGraph(
  version: string = 'v1.3',
  nowMs = Date.now(),
  workspaceId = 'ws-dental-demo-01',
  db = dbInstance.getDb()
): DependencyGraph {
  const history = db.graphSnapshots.filter(s => s.workspaceId === workspaceId && s.decisions);
  // Address legacy duplicate labels by immutable ID, never by array order.
  const labels = new Set<string>();
  const duplicates = new Set<string>();
  for (const snap of history) {
    if (labels.has(snap.version)) duplicates.add(snap.version);
    labels.add(snap.version);
  }
  const key = (s: typeof history[number]) => duplicates.has(s.version) ? s.version + '-' + s.id : s.version;
  const selected = version === 'v1.2' ? history[1] : history.find(s => key(s) === version);
  if (version !== 'v1.3' && (!selected || !verifySnapshot(selected))) {
    throw new Error('Snapshot unavailable or failed integrity verification.');
  }
  if (selected) nowMs = Date.parse(selected.timestamp);
  const wsDecisions = selected?.decisions ?? db.decisions.filter(d => d.workspaceId === workspaceId);
  const dynNodes: GraphNode[] = [];
  const dynEdges: GraphEdge[] = [];
  const seenNodeIds = new Set<string>();
  const addNode = (node: GraphNode) => {
    if (!seenNodeIds.has(node.id)) {
      seenNodeIds.add(node.id);
      dynNodes.push(node);
    }
  };

  for (const dec of wsDecisions) {
    addNode({
      id: dec.id,
      type: 'DECISION',
      label: dec.shortTitle,
      status: dec.status,
      detail: `₹${dec.budget.toLocaleString('en-IN')} · ${dec.timeline}`,
      budget: dec.budget,
    });

    if (dec.dependentOn) {
      dynEdges.push({
        from: dec.dependentOn,
        to: dec.id,
        status: dec.status === 'PAUSED' ? 'BROKEN' : 'ACTIVE',
      });
    }

    for (const asm of dec.assumptions) {
      addNode({
        id: asm.id,
        type: 'ASSUMPTION',
        label: asm.title.slice(0, 56),
        status: asm.status,
        detail: asm.detail,
      });
      dynEdges.push({
        from: asm.id,
        to: dec.id,
        status: asm.status === 'AT RISK' ? 'BROKEN' : 'ACTIVE',
      });
    }

    for (const ac of dec.acceptanceCriteria) {
      addNode({
        id: ac.id,
        type: 'CRITERION',
        label: ac.label.slice(0, 56),
        status: `${ac.status} (${ac.currentCount}/${ac.requiredCount})`,
        detail: ac.causalSummary,
      });

      const linkedAssumptions = dec.assumptions.filter((asm) => textReferencesId(asm.detail, ac.id));
      if (linkedAssumptions.length > 0) {
        for (const asm of linkedAssumptions) {
          dynEdges.push({
            from: ac.id,
            to: asm.id,
            status: ac.status === 'FAIL' ? 'BROKEN' : 'ACTIVE',
          });
        }
      } else {
        dynEdges.push({
          from: ac.id,
          to: dec.id,
          status: ac.status === 'FAIL' ? 'BROKEN' : 'ACTIVE',
        });
      }
    }

    for (const ev of dec.evidence) {
      const isExpired = Boolean(ev.expiresAt && new Date(ev.expiresAt).getTime() <= nowMs);
      const effStatus = isExpired && ev.status === 'VERIFIED' ? 'EXPIRED' : ev.status;
      addNode({
        id: ev.id,
        type: 'EVIDENCE',
        label: ev.title.slice(0, 56),
        status: effStatus,
        detail: ev.quote.slice(0, 140),
        expiresAt: ev.expiresAt,
      });

      const matchedCriteria = dec.acceptanceCriteria.filter((ac) => matchesCriterionToken(ev.affects, ac.id));
      if (matchedCriteria.length > 0) {
        for (const ac of matchedCriteria) {
          dynEdges.push({
            from: ev.id,
            to: ac.id,
            status: effStatus === 'VERIFIED' ? 'ACTIVE' : 'BROKEN',
          });
        }
      } else {
        dynEdges.push({
          from: ev.id,
          to: dec.id,
          status: effStatus === 'VERIFIED' ? 'ACTIVE' : 'BROKEN',
        });
      }
    }
  }

  const evaluation = evaluateGraphRegression(dynNodes, dynEdges, { nowMs });
  return {
    nodes: dynNodes, edges: dynEdges, evaluation,
    snapshots: history.map(s => ({ version: key(s), timestamp: s.timestamp, description: s.description, hash: s.hash })),
  };
}

export function evaluateRegressionEngine(
  version: string = 'v1.3',
  nowMs = Date.now(),
  workspaceId = 'ws-dental-demo-01'
): RegressionEvaluationResult {
  const graph = computeDependencyGraph(version, nowMs, workspaceId);
  return graph.evaluation;
}

// ============================================================================
// Mechanism 7 (Time-Traveler): Non-Destructive Pre-Commitment What-If Simulator
// ============================================================================
export interface SimulationMutation {
  targetType: 'EVIDENCE' | 'CRITERION' | 'DECISION';
  decisionId?: string;
  targetId: string;
  simulatedStatus: string;
  simulatedExpiresAt?: string;
}

export interface SimulationResult {
  persistedStateMutated: false;
  baselineHash: string;
  simulatedHash: string;
  mutationsApplied: number;
  budgetAtRiskBefore: number;
  budgetAtRiskAfter: number;
  deltaBudgetAtRisk: number;
  baselineAffectedDecisions: string[];
  simulatedAffectedDecisions: string[];
  newlyAffectedDecisions: string[];
  preservedUnaffectedDecisions: string[];
  simulatedDecisionStates: Array<{
    id: string;
    shortTitle: string;
    beforeStatus: string;
    afterStatus: string;
    budget: number;
    changed: boolean;
  }>;
  evaluation: RegressionEvaluationResult;
}

export function simulatePreCommitmentRegression(
  workspaceId: string,
  mutations: SimulationMutation[],
  nowMs = Date.now()
): SimulationResult {
  // Deep-clone workspace decisions in memory — NEVER mutates dbInstance
  const liveDb = dbInstance.getDb();
  const baselineDecisions: StoredDecision[] = JSON.parse(
    JSON.stringify(liveDb.decisions.filter((d) => d.workspaceId === workspaceId))
  );
  const simulatedDecisions: StoredDecision[] = JSON.parse(JSON.stringify(baselineDecisions));

  const baselineGraph = computeDependencyGraph('v1.3', nowMs, workspaceId);
  const baselineHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(baselineGraph.nodes.map((n) => `${n.id}:${n.status}`)))
    .digest('hex');

  const budgetByDecision = new Map(baselineDecisions.map((d) => [d.id, d.budget]));
  const budgetAtRiskBefore = baselineGraph.evaluation.affectedDecisions.reduce(
    (sum, id) => sum + (budgetByDecision.get(id) ?? 0),
    0
  );

  // Apply hypothetical mutations to cloned decisions & recompute criteria/cascades in memory
  let mutationsApplied = 0;
  const fakeDb = {
    decisions: simulatedDecisions,
    experiments: [],
  } as unknown as AppDatabase;

  for (const mut of mutations) {
    if (mut.targetType === 'EVIDENCE') {
      const targetDec = simulatedDecisions.find(
        (d) =>
          (!mut.decisionId || d.id === mut.decisionId) &&
          d.evidence.some((e) => e.id === mut.targetId)
      );
      if (!targetDec) continue;
      const ev = targetDec.evidence.find((e) => e.id === mut.targetId)!;
      const wasActive = ev.status === 'VERIFIED' && ev.accepted;
      const upper = mut.simulatedStatus.toUpperCase();
      const nextStatus =
        upper === 'VERIFIED'
          ? 'VERIFIED'
          : upper === 'DISPUTED' || upper === 'CONTRADICTED'
            ? 'DISPUTED'
            : 'WITHDRAWN';
      ev.status = nextStatus;
      ev.accepted = nextStatus === 'VERIFIED';
      if (mut.simulatedExpiresAt) ev.expiresAt = mut.simulatedExpiresAt;
      const expired = Boolean(ev.expiresAt && new Date(ev.expiresAt).getTime() <= nowMs);
      const isNowActive = ev.status === 'VERIFIED' && ev.accepted && !expired;
      const delta = (isNowActive ? 1 : 0) - (wasActive ? 1 : 0);

      for (const ac of targetDec.acceptanceCriteria) {
        if (!matchesCriterionToken(ev.affects, ac.id)) continue;
        ac.currentCount = Math.max(0, ac.currentCount + delta);
        ac.status = ac.currentCount >= ac.requiredCount ? 'PASS' : 'FAIL';
      }
      const anyFail = targetDec.acceptanceCriteria.some((c) => c.status === 'FAIL');
      const allPass =
        targetDec.acceptanceCriteria.length > 0 &&
        targetDec.acceptanceCriteria.every((c) => c.status === 'PASS');
      if (anyFail) targetDec.status = 'REVALIDATION';
      else if (allPass) targetDec.status = 'NEEDS REVIEW';

      for (const asm of targetDec.assumptions) {
        const linked = targetDec.acceptanceCriteria.filter((c) => textReferencesId(asm.detail, c.id));
        if (linked.length > 0) {
          asm.status = linked.some((c) => c.status === 'FAIL')
            ? 'AT RISK'
            : linked.every((c) => c.status === 'PASS')
              ? 'VALID'
              : 'OPEN';
        }
      }
      propagateDecisionCascade(fakeDb, targetDec);
      mutationsApplied++;
    } else if (mut.targetType === 'CRITERION') {
      const targetDec = simulatedDecisions.find(
        (d) =>
          (!mut.decisionId || d.id === mut.decisionId) &&
          d.acceptanceCriteria.some((c) => c.id === mut.targetId)
      );
      if (!targetDec) continue;
      const ac = targetDec.acceptanceCriteria.find((c) => c.id === mut.targetId)!;
      const upper = mut.simulatedStatus.toUpperCase();
      ac.status =
        upper === 'PASS' ? 'PASS' : upper === 'FAIL' ? 'FAIL' : upper === 'UNKNOWN' ? 'UNKNOWN' : 'REVIEW';
      if (ac.status === 'FAIL') ac.currentCount = Math.max(0, ac.requiredCount - 1);
      if (ac.status === 'PASS') ac.currentCount = ac.requiredCount;
      targetDec.status = targetDec.acceptanceCriteria.some((c) => c.status === 'FAIL')
        ? 'REVALIDATION'
        : targetDec.acceptanceCriteria.every((c) => c.status === 'PASS')
          ? 'NEEDS REVIEW'
          : targetDec.status;
      propagateDecisionCascade(fakeDb, targetDec);
      mutationsApplied++;
    } else if (mut.targetType === 'DECISION') {
      const targetDec = simulatedDecisions.find((d) => d.id === mut.targetId);
      if (!targetDec) continue;
      const requested = mut.simulatedStatus.toUpperCase();
      if (!['PAUSED', 'REVALIDATION', 'DEFERRED', 'REJECTED', 'NEEDS REVIEW'].includes(requested)) continue;
      targetDec.status = requested as StoredDecision['status'];
      propagateDecisionCascade(fakeDb, targetDec);
      mutationsApplied++;
    }
  }

  // Build simulated graph nodes & edges purely from cloned decisions
  const simNodes: GraphNode[] = [];
  const simEdges: GraphEdge[] = [];
  const seen = new Set<string>();
  const pushNode = (n: GraphNode) => {
    if (!seen.has(n.id)) {
      seen.add(n.id);
      simNodes.push(n);
    }
  };

  for (const dec of simulatedDecisions) {
    pushNode({
      id: dec.id,
      type: 'DECISION',
      label: dec.shortTitle,
      status: dec.status,
      detail: `₹${dec.budget.toLocaleString('en-IN')}`,
      budget: dec.budget,
    });
    if (dec.dependentOn) {
      simEdges.push({
        from: dec.dependentOn,
        to: dec.id,
        status: dec.status === 'PAUSED' ? 'BROKEN' : 'ACTIVE',
      });
    }
    for (const asm of dec.assumptions) {
      pushNode({ id: asm.id, type: 'ASSUMPTION', label: asm.title, status: asm.status, detail: asm.detail });
      simEdges.push({ from: asm.id, to: dec.id, status: asm.status === 'AT RISK' ? 'BROKEN' : 'ACTIVE' });
    }
    for (const ac of dec.acceptanceCriteria) {
      pushNode({
        id: ac.id,
        type: 'CRITERION',
        label: ac.label,
        status: `${ac.status} (${ac.currentCount}/${ac.requiredCount})`,
        detail: ac.causalSummary,
      });
      const linked = dec.assumptions.filter((a) => textReferencesId(a.detail, ac.id));
      if (linked.length > 0) {
        for (const a of linked) simEdges.push({ from: ac.id, to: a.id, status: ac.status === 'FAIL' ? 'BROKEN' : 'ACTIVE' });
      } else {
        simEdges.push({ from: ac.id, to: dec.id, status: ac.status === 'FAIL' ? 'BROKEN' : 'ACTIVE' });
      }
    }
    for (const ev of dec.evidence) {
      const isExpired = Boolean(ev.expiresAt && new Date(ev.expiresAt).getTime() <= nowMs);
      const effStatus = isExpired && ev.status === 'VERIFIED' ? 'EXPIRED' : ev.status;
      pushNode({
        id: ev.id,
        type: 'EVIDENCE',
        label: ev.title,
        status: effStatus,
        detail: ev.quote.slice(0, 120),
        expiresAt: ev.expiresAt,
      });
      const linkedAcs = dec.acceptanceCriteria.filter((c) => matchesCriterionToken(ev.affects, c.id));
      if (linkedAcs.length > 0) {
        for (const ac of linkedAcs) {
          simEdges.push({ from: ev.id, to: ac.id, status: effStatus === 'VERIFIED' ? 'ACTIVE' : 'BROKEN' });
        }
      } else {
        simEdges.push({ from: ev.id, to: dec.id, status: effStatus === 'VERIFIED' ? 'ACTIVE' : 'BROKEN' });
      }
    }
  }

  const evaluation = evaluateGraphRegression(simNodes, simEdges, { nowMs });
  const simulatedHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(simNodes.map((n) => `${n.id}:${n.status}`)))
    .digest('hex');

  const budgetAtRiskAfter = evaluation.affectedDecisions.reduce(
    (sum, id) => sum + (budgetByDecision.get(id) ?? 0),
    0
  );

  const baselineAffectedSet = new Set(baselineGraph.evaluation.affectedDecisions);
  const newlyAffectedDecisions = evaluation.affectedDecisions.filter((id) => !baselineAffectedSet.has(id));

  const simulatedDecisionStates = simulatedDecisions.map((simDec) => {
    const baseDec = baselineDecisions.find((b) => b.id === simDec.id);
    const beforeStatus = baseDec?.status ?? simDec.status;
    return {
      id: simDec.id,
      shortTitle: simDec.shortTitle,
      beforeStatus,
      afterStatus: simDec.status,
      budget: simDec.budget,
      changed: beforeStatus !== simDec.status,
    };
  });

  return {
    persistedStateMutated: false,
    baselineHash,
    simulatedHash,
    mutationsApplied,
    budgetAtRiskBefore,
    budgetAtRiskAfter,
    deltaBudgetAtRisk: budgetAtRiskAfter - budgetAtRiskBefore,
    baselineAffectedDecisions: baselineGraph.evaluation.affectedDecisions,
    simulatedAffectedDecisions: evaluation.affectedDecisions,
    newlyAffectedDecisions,
    preservedUnaffectedDecisions: evaluation.unaffectedDecisions,
    simulatedDecisionStates,
    evaluation,
  };
}

// ============================================================================
// Mechanism 5 (DocSync): Targeted Human Disagreement Queue
// ============================================================================
export interface DisagreementQueueItem {
  queueId: string;
  decisionId: string;
  decisionTitle: string;
  decisionBudget: number;
  decisionVersionHash: string;
  evidenceId: string;
  evidenceTitle: string;
  evidenceStatus: string;
  quote: string;
  affects: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  disagreementReason: string;
  challengeNote?: string;
  timestamp: string;
}

export function buildHumanDisagreementQueue(workspaceId: string): DisagreementQueueItem[] {
  const db = dbInstance.getDb();
  const wsDecisions = db.decisions.filter((d) => d.workspaceId === workspaceId);
  const items: DisagreementQueueItem[] = [];

  for (const dec of wsDecisions) {
    const decHash = computeDecisionVersionHash(dec);
    for (const ev of dec.evidence) {
      const hasChallenge = Boolean(ev.challengeNote && ev.challengeNote.trim().length > 0);
      const isDisputed = ev.status === 'DISPUTED';
      const isUnacceptedVerified = ev.status === 'VERIFIED' && !ev.accepted;
      const affectsFailingCriterion = dec.acceptanceCriteria.some(
        (ac) => matchesCriterionToken(ev.affects, ac.id) && (ac.status === 'FAIL' || ac.status === 'REVIEW')
      );

      // Check for criterion-level conflict (both VERIFIED and DISPUTED/WITHDRAWN evidence on the same criterion)
      const evTokens = ev.affects.split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean);
      const siblingConflict = dec.evidence.some(
        (other) =>
          other.id !== ev.id &&
          evTokens.some((tok) => matchesCriterionToken(other.affects, tok)) &&
          ((ev.status === 'DISPUTED' && other.status === 'VERIFIED') ||
            (ev.status === 'WITHDRAWN' && other.status === 'VERIFIED'))
      );

      if (isDisputed || hasChallenge || isUnacceptedVerified || (ev.status === 'WITHDRAWN' && affectsFailingCriterion)) {
        const severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' =
          (isDisputed || hasChallenge) && dec.budget >= 150_000
            ? 'CRITICAL'
            : isDisputed || siblingConflict || affectsFailingCriterion
              ? 'HIGH'
              : 'MEDIUM';

        const reasons: string[] = [];
        if (isDisputed) reasons.push('Contradictory / disputed evidence requires human adjudication');
        if (hasChallenge) reasons.push(`Founder challenge recorded: "${ev.challengeNote}"`);
        if (isUnacceptedVerified) reasons.push('Verified quote awaits founder acceptance sign-off');
        if (siblingConflict) reasons.push(`Conflicting evidence signals on ${ev.affects}`);
        if (ev.status === 'WITHDRAWN' && affectsFailingCriterion) {
          reasons.push(`Withdrawn evidence caused ${ev.affects} regression requiring human review`);
        }

        items.push({
          queueId: `${dec.id}::${ev.id}`,
          decisionId: dec.id,
          decisionTitle: dec.shortTitle,
          decisionBudget: dec.budget,
          decisionVersionHash: decHash,
          evidenceId: ev.id,
          evidenceTitle: ev.title,
          evidenceStatus: ev.status,
          quote: ev.quote,
          affects: ev.affects,
          severity,
          disagreementReason: reasons.join('; '),
          challengeNote: ev.challengeNote,
          timestamp: ev.timestamp,
        });
      }
    }
  }

  const rank = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 };
  return items.sort((a, b) => rank[a.severity] - rank[b.severity] || b.decisionBudget - a.decisionBudget);
}

// ============================================================================
// Mechanism 6 (RedAgent): Adversarial Assumption Falsification Analyzer
// ============================================================================
export interface FalsificationReport {
  decisionId: string;
  decisionTitle: string;
  totalExposedBudget: number;
  downstreamDependentIds: string[];
  singlePointOfFailureEvidence: Array<{
    evidenceId: string;
    criterionId: string;
    impactSummary: string;
    cascadingBudgetAtRisk: number;
  }>;
  adversarialTests: Array<{
    assumptionId: string;
    assumptionTitle: string;
    currentStatus: string;
    falsificationCondition: string;
    adversarialProbeQuestion: string;
  }>;
}

export function analyzeAdversarialFalsification(
  decision: StoredDecision,
  workspaceDecisions: StoredDecision[]
): FalsificationReport {
  // Find transitive downstream dependent decisions
  const downstream: StoredDecision[] = [];
  const queue = [decision.id];
  const seen = new Set<string>([decision.id]);
  while (queue.length > 0) {
    const pid = queue.shift()!;
    for (const d of workspaceDecisions) {
      if (d.dependentOn === pid && !seen.has(d.id)) {
        seen.add(d.id);
        downstream.push(d);
        queue.push(d.id);
      }
    }
  }

  const totalExposedBudget = decision.budget + downstream.reduce((s, d) => s + d.budget, 0);

  // Identify single-point-of-failure verified evidence items
  const singlePointOfFailureEvidence: FalsificationReport['singlePointOfFailureEvidence'] = [];
  for (const ev of decision.evidence) {
    if (ev.status !== 'VERIFIED' || !ev.accepted) continue;
    for (const ac of decision.acceptanceCriteria) {
      if (!matchesCriterionToken(ev.affects, ac.id)) continue;
      if (ac.currentCount >= ac.requiredCount && ac.currentCount - 1 < ac.requiredCount) {
        singlePointOfFailureEvidence.push({
          evidenceId: ev.id,
          criterionId: ac.id,
          impactSummary: `Losing ${ev.id} drops ${ac.id} from ${ac.currentCount}/${ac.requiredCount} (PASS) to ${ac.currentCount - 1}/${ac.requiredCount} (FAIL), reopening ${decision.id}${downstream.length > 0 ? ` and pausing ${downstream.map((d) => d.id).join(', ')}` : ''}.`,
          cascadingBudgetAtRisk: totalExposedBudget,
        });
      }
    }
  }

  const adversarialTests = decision.assumptions.map((asm) => {
    const linkedAc = decision.acceptanceCriteria.find((c) => textReferencesId(asm.detail, c.id));
    return {
      assumptionId: asm.id,
      assumptionTitle: asm.title,
      currentStatus: asm.status,
      falsificationCondition: linkedAc
        ? `Falsified if ${linkedAc.id} ("${linkedAc.label}") falls below ${linkedAc.requiredCount} verified independent confirmations.`
        : `Falsified if at least 2 target customers independently reject or demonstrate zero operational urgency for "${asm.title}".`,
      adversarialProbeQuestion: `What existing internal workaround, budget freeze, or switching friction would make your team refuse to adopt or pay for "${asm.title}" even if offered a 14-day pilot?`,
    };
  });

  return {
    decisionId: decision.id,
    decisionTitle: decision.shortTitle,
    totalExposedBudget,
    downstreamDependentIds: downstream.map((d) => d.id),
    singlePointOfFailureEvidence,
    adversarialTests,
  };
}

// ============================================================================
// Autonomous Monitoring & Expiry Sweeper (No Manual Recalculation Required)
// ============================================================================
export interface ExpirySweepResult {
  sweptAt: string;
  expiredEvidenceItems: Array<{ decisionId: string; evidenceId: string; affects: string }>;
  reopenedDecisions: string[];
  pausedDependents: string[];
  unaffectedDecisions: string[];
  draftedExperiments: string[];
  snapshotHashes: string[];
}

export function runAutonomousExpiryMonitor(
  workspaceId?: string,
  nowMs = Date.now()
): ExpirySweepResult {
  const expiredEvidenceItems: Array<{ decisionId: string; evidenceId: string; affects: string }> = [];
  const reopenedSet = new Set<string>();
  const pausedSet = new Set<string>();
  const draftedExperiments: string[] = [];
  const snapshotHashes: string[] = [];
  const affectedWorkspaces = new Set<string>();

  dbInstance.commit((db) => {
    expiredEvidenceItems.length = 0;
    reopenedSet.clear();
    pausedSet.clear();
    draftedExperiments.length = 0;
    affectedWorkspaces.clear();
    const expIdsBefore = new Set(db.experiments.map((e) => e.id));

    for (const dec of db.decisions) {
      if (workspaceId && dec.workspaceId !== workspaceId) continue;
      let decChanged = false;

      for (const ev of dec.evidence) {
        if (
          ev.status === 'VERIFIED' &&
          ev.accepted &&
          ev.expiresAt &&
          new Date(ev.expiresAt).getTime() <= nowMs
        ) {
          ev.status = 'WITHDRAWN';
          ev.accepted = false;
          ev.challengeNote = ev.challengeNote || `Autonomously expired past ${ev.expiresAt}`;
          ev.versionHash = crypto
            .createHash('sha256')
            .update(`${ev.id}:EXPIRED:${ev.expiresAt}:${ev.quote}`)
            .digest('hex');

          expiredEvidenceItems.push({ decisionId: dec.id, evidenceId: ev.id, affects: ev.affects });
          decChanged = true;
          affectedWorkspaces.add(dec.workspaceId);

          for (const ac of dec.acceptanceCriteria) {
            if (!matchesCriterionToken(ev.affects, ac.id)) continue;
            ac.currentCount = Math.max(0, ac.currentCount - 1);
            if (ac.currentCount < ac.requiredCount) {
              ac.status = 'FAIL';
              ac.causalSummary = `${ac.id} FAILED: Evidence ${ev.id} expired past validity window (${ac.currentCount}/${ac.requiredCount} active).`;
              ensureRevalidationExperimentDraft(db, dec, ac.id);
            }
          }
        }
      }

      if (decChanged) {
        const anyFail = dec.acceptanceCriteria.some((c) => c.status === 'FAIL');
        if (anyFail) {
          dec.status = 'REVALIDATION';
          reopenedSet.add(dec.id);
        } else if (dec.status === 'APPROVED') {
          dec.status = 'NEEDS REVIEW';
        }
        for (const asm of dec.assumptions) {
          const linked = dec.acceptanceCriteria.filter((c) => textReferencesId(asm.detail, c.id));
          if (linked.some((c) => c.status === 'FAIL')) asm.status = 'AT RISK';
        }
        dec.lastUpdated = new Date(nowMs).toISOString().replace('T', ' ').substring(0, 16) + ' UTC';

        const statusesBeforeCascade = new Map(
          db.decisions.filter((d) => d.workspaceId === dec.workspaceId).map((d) => [d.id, d.status])
        );
        propagateDecisionCascade(db, dec);
        for (const d of db.decisions) {
          if (
            d.workspaceId === dec.workspaceId &&
            d.id !== dec.id &&
            d.status === 'PAUSED' &&
            statusesBeforeCascade.get(d.id) !== 'PAUSED'
          ) {
            pausedSet.add(d.id);
          }
        }

        db.auditEvents.unshift({
          id: `AUD-${nowMs}-${crypto.randomBytes(3).toString('hex')}`,
          workspaceId: dec.workspaceId,
          action: 'AUTONOMOUS_EXPIRY_REGRESSION',
          meta: `Autonomous monitor expired ${expiredEvidenceItems.filter((x) => x.decisionId === dec.id).map((x) => x.evidenceId).join(', ')} on ${dec.id}`,
          timestamp: new Date(nowMs).toISOString(),
          actor: 'Autonomous Regression Monitor',
        });
      }
    }

    for (const exp of db.experiments) {
      if (!expIdsBefore.has(exp.id)) {
        draftedExperiments.push(exp.id);
      }
    }
  });

  for (const id of affectedWorkspaces) {
    const latest = dbInstance.getDb().graphSnapshots.find(s => s.workspaceId === id && s.decisions);
    if (latest) snapshotHashes.push(latest.hash);
  }
  const allWsDecisions = dbInstance
    .getDb()
    .decisions.filter((d) => !workspaceId || d.workspaceId === workspaceId);
  const unaffectedDecisions = allWsDecisions
    .filter((d) => !reopenedSet.has(d.id) && !pausedSet.has(d.id))
    .map((d) => d.id);

  return {
    sweptAt: new Date(nowMs).toISOString(),
    expiredEvidenceItems,
    reopenedDecisions: Array.from(reopenedSet),
    pausedDependents: Array.from(pausedSet),
    unaffectedDecisions,
    draftedExperiments,
    snapshotHashes,
  };
}

