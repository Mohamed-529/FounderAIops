import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  Edge,
  EdgeProps,
  EdgeTypes,
  Handle,
  MarkerType,
  MiniMap,
  Node,
  NodeProps,
  NodeTypes,
  Position,
  ReactFlow,
  ReactFlowProvider,
  getSmoothStepPath,
  useReactFlow,
  useViewport,
} from '@xyflow/react';
import dagre from '@dagrejs/dagre';
import { motion } from 'motion/react';
import {
  Box,
  CheckCircle2,
  Filter,
  FlaskConical,
  GitFork,
  List,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useFounderOps, formatINR } from '../context/FounderOpsContext';
import { DependencyGraph, GraphNode } from '../backend/regression';

const NODE_WIDTH = 232;
const NODE_HEIGHT = 84;

type FacetLayer = 'EVIDENCE' | 'CRITERION' | 'ASSUMPTION' | 'DECISION';
type FacetHealth = 'CRITICAL' | 'REVIEW' | 'VALID';
type FacetBranch = 'AFFECTED' | 'UNAFFECTED';

interface PersistedSnapshotSummary {
  id: string;
  versionTag: string;
  hash: string;
  trigger: string;
  createdAt: string;
}

type ExtendedDependencyGraph = DependencyGraph & {
  persistedSnapshots?: PersistedSnapshotSummary[];
};

function classifyNodeHealth(status: string): FacetHealth {
  const st = status.toUpperCase();
  if (
    st.includes('WITHDRAWN') ||
    st.includes('FAIL') ||
    st.includes('AT RISK') ||
    st.includes('REOPENED') ||
    st.includes('REVALIDATION')
  ) {
    return 'CRITICAL';
  }
  if (st.includes('PAUSED') || st.includes('REVIEW') || st.includes('OPEN') || st.includes('DISPUTED')) {
    return 'REVIEW';
  }
  return 'VALID';
}

interface FlowNodeData extends Record<string, unknown> {
  graphNode: GraphNode;
  isSelected: boolean;
  isCascadeHighlighted: boolean;
  isUnaffectedBranch: boolean;
  isDimmedByFilter: boolean;
}

interface FlowEdgeData extends Record<string, unknown> {
  edgeStatus: 'ACTIVE' | 'BROKEN' | 'UNAFFECTED';
  isCascadeLit: boolean;
  isDimmedByFilter: boolean;
}

type FounderFlowNode = Node<FlowNodeData, 'decisionNode'>;
type FounderFlowEdge = Edge<FlowEdgeData, 'regressionEdge'>;

const DecisionGraphNode: React.FC<NodeProps<FounderFlowNode>> = ({ data }) => {
  const { graphNode, isSelected, isCascadeHighlighted, isUnaffectedBranch, isDimmedByFilter } = data;
  const health = classifyNodeHealth(graphNode.status);

  const cardTone =
    health === 'CRITICAL'
      ? 'bg-surface border-critical/45 border-t-2 border-t-critical'
      : health === 'REVIEW'
        ? isUnaffectedBranch
          ? 'bg-surface border-border border-t-2 border-t-border-strong'
          : 'bg-surface border-warning/40 border-t-2 border-t-warning'
        : 'bg-surface border-border border-t-2 border-t-success';

  const statusTone =
    health === 'CRITICAL'
      ? 'bg-critical-container text-on-critical-container'
      : health === 'REVIEW'
        ? isUnaffectedBranch
          ? 'bg-surface-secondary text-text-secondary'
          : 'bg-warning-container text-on-warning-container'
        : 'bg-success-container text-on-success-container';

  return (
    <div
      className={`w-[232px] rounded-lg border px-3.5 py-2.5 shadow-2xs transition-all duration-200 ${cardTone} ${
        isSelected ? 'ring-2 ring-primary-interaction/70 shadow-md' : ''
      } ${isCascadeHighlighted ? 'ring-2 ring-critical shadow-md scale-[1.02]' : ''} ${
        isDimmedByFilter ? 'opacity-25' : 'opacity-100'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-1.5 !h-1.5 !bg-border-strong !border-surface"
      />
      <div className="flex items-center justify-between gap-1.5 mb-1.5">
        <span className="font-mono text-[12px] font-semibold tracking-[0.03em] text-text-muted uppercase">
          {graphNode.id}
        </span>
        <span className={`px-1.5 py-0.5 rounded font-mono text-[12px] font-semibold truncate ${statusTone}`}>
          {graphNode.status}
        </span>
      </div>
      <div className="font-label text-[14px] font-semibold text-text-primary leading-snug truncate">
        {graphNode.label}
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!w-1.5 !h-1.5 !bg-border-strong !border-surface"
      />
    </div>
  );
};

const RegressionEdge: React.FC<EdgeProps<FounderFlowEdge>> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
}) => {
  const [edgePath] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 10,
  });

  const edgeStatus = data?.edgeStatus ?? 'ACTIVE';
  const isCascadeLit = Boolean(data?.isCascadeLit);
  const isDimmedByFilter = Boolean(data?.isDimmedByFilter);

  const stroke =
    edgeStatus === 'BROKEN'
      ? '#DC2626'
      : edgeStatus === 'UNAFFECTED'
        ? '#CBD5E1'
        : '#6366F1';

  const strokeWidth = edgeStatus === 'BROKEN' ? (isCascadeLit ? 2.6 : 1.9) : 1.4;

  return (
    <BaseEdge
      id={id}
      path={edgePath}
      markerEnd={markerEnd}
      className={
        edgeStatus === 'BROKEN'
          ? isCascadeLit
            ? 'edge-trace-active'
            : 'edge-broken-flow'
          : undefined
      }
      style={{
        stroke,
        strokeWidth,
        opacity: isDimmedByFilter ? 0.18 : edgeStatus === 'UNAFFECTED' ? 0.65 : 0.95,
      }}
    />
  );
};

const NODE_TYPES: NodeTypes = {
  decisionNode: DecisionGraphNode,
};

const EDGE_TYPES: EdgeTypes = {
  regressionEdge: RegressionEdge,
};

function layoutWithDagre(
  graphData: ExtendedDependencyGraph,
  selectedNodeId: string,
  cascadeStep: number | null,
  cascadeNodes: string[],
  cascadeEdgeKeys: string[],
  affectedNodeSet: Set<string>,
  matchingNodeIds: Set<string>,
  hasActiveFilter: boolean
): { nodes: FounderFlowNode[]; edges: FounderFlowEdge[] } {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', ranksep: 76, nodesep: 32, marginx: 24, marginy: 24 });

  for (const node of graphData.nodes) {
    g.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  for (const edge of graphData.edges) {
    g.setEdge(edge.from, edge.to);
  }

  dagre.layout(g);

  const litNodeIds = new Set<string>();
  const litEdgeKeys = new Set<string>();
  if (cascadeStep !== null) {
    for (let i = 0; i <= cascadeStep && i < cascadeNodes.length; i++) {
      litNodeIds.add(cascadeNodes[i]);
    }
    for (let i = 0; i < cascadeStep && i < cascadeEdgeKeys.length; i++) {
      litEdgeKeys.add(cascadeEdgeKeys[i]);
    }
  }

  const nodes: FounderFlowNode[] = graphData.nodes.map((node) => {
    const pos = g.node(node.id);
    const isMatch = matchingNodeIds.has(node.id);
    return {
      id: node.id,
      type: 'decisionNode',
      position: {
        x: (pos?.x ?? 0) - NODE_WIDTH / 2,
        y: (pos?.y ?? 0) - NODE_HEIGHT / 2,
      },
      data: {
        graphNode: node,
        isSelected: node.id === selectedNodeId,
        isCascadeHighlighted: litNodeIds.has(node.id),
        isUnaffectedBranch: !affectedNodeSet.has(node.id),
        isDimmedByFilter: hasActiveFilter && !isMatch,
      },
    };
  });

  const edges: FounderFlowEdge[] = graphData.edges.map((edge) => {
    const key = `${edge.from}->${edge.to}`;
    const isBroken = edge.status === 'BROKEN';
    const isUnaffected = edge.status === 'UNAFFECTED';
    const endpointDimmed =
      hasActiveFilter && (!matchingNodeIds.has(edge.from) || !matchingNodeIds.has(edge.to));
    return {
      id: key,
      source: edge.from,
      target: edge.to,
      type: 'regressionEdge',
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 16,
        height: 16,
        color: isBroken ? '#DC2626' : isUnaffected ? '#94A3B8' : '#6366F1',
      },
      data: {
        edgeStatus: edge.status,
        isCascadeLit: isBroken && litEdgeKeys.has(key),
        isDimmedByFilter: endpointDimmed,
      },
    };
  });

  return { nodes, edges };
}

interface MonitorCanvasProps {
  graphData: ExtendedDependencyGraph | null;
  selectedNodeId: string;
  cascadeStep: number | null;
  cascadeNodes: string[];
  cascadeEdgeKeys: string[];
  affectedNodeSet: Set<string>;
  matchingNodeIds: Set<string>;
  hasActiveFilter: boolean;
  isSpatial: boolean;
  onSelectNode: (node: GraphNode) => void;
}

const MonitorFlowCanvas: React.FC<MonitorCanvasProps> = ({
  graphData,
  selectedNodeId,
  cascadeStep,
  cascadeNodes,
  cascadeEdgeKeys,
  affectedNodeSet,
  matchingNodeIds,
  hasActiveFilter,
  isSpatial,
  onSelectNode,
}) => {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const { zoom } = useViewport();

  const { nodes, edges } = useMemo(() => {
    if (!graphData) return { nodes: [], edges: [] };
    return layoutWithDagre(
      graphData,
      selectedNodeId,
      cascadeStep,
      cascadeNodes,
      cascadeEdgeKeys,
      affectedNodeSet,
      matchingNodeIds,
      hasActiveFilter
    );
  }, [
    graphData,
    selectedNodeId,
    cascadeStep,
    cascadeNodes,
    cascadeEdgeKeys,
    affectedNodeSet,
    matchingNodeIds,
    hasActiveFilter,
  ]);

  useEffect(() => {
    if (nodes.length > 0) {
      const id = window.setTimeout(() => {
        fitView({ padding: 0.16, duration: 280 });
      }, 40);
      return () => window.clearTimeout(id);
    }
  }, [nodes.length, fitView]);

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: FounderFlowNode) => {
      if (node.data?.graphNode) {
        onSelectNode(node.data.graphNode);
      }
    },
    [onSelectNode]
  );

  return (
    <div className="bg-surface border border-border rounded-xl shadow-2xs overflow-hidden">
      {/* Graph Layer Rail & Zoom Controls */}
      <div className="px-4 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-surface">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[12px] font-semibold text-text-secondary">
          <span>1. EVIDENCE</span>
          <span aria-hidden="true">→</span>
          <span>2. CRITERIA</span>
          <span aria-hidden="true">→</span>
          <span>3. ASSUMPTIONS</span>
          <span aria-hidden="true">→</span>
          <span>4. DECISIONS</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => zoomOut({ duration: 200 })}
            aria-label="Zoom out"
            className="w-8 h-8 inline-flex items-center justify-center border border-border rounded-md hover:bg-surface-secondary text-text-primary transition-colors"
          >
            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="px-2.5 h-8 inline-flex items-center justify-center border border-border rounded-md font-mono text-[12px] text-text-secondary tabular-nums min-w-[56px]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomIn({ duration: 200 })}
            aria-label="Zoom in"
            className="w-8 h-8 inline-flex items-center justify-center border border-border rounded-md hover:bg-surface-secondary text-text-primary transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => fitView({ padding: 0.16, duration: 260 })}
            aria-label="Fit graph to view"
            title="Fit view"
            className="px-3 h-8 inline-flex items-center gap-1.5 border border-border rounded-md hover:bg-surface-secondary text-text-primary font-label text-[14px] font-medium transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Fit</span>
          </button>
        </div>
      </div>

      {/* Interactive React Flow Canvas */}
      <div
        className="founderops-flow w-full h-[468px] transition-transform duration-300 bg-background/60"
        style={{
          transform: isSpatial
            ? 'perspective(1200px) rotateX(6deg) rotateY(-4deg) scale(0.98)'
            : 'none',
        }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          onNodeClick={handleNodeClick}
          fitView
          fitViewOptions={{ padding: 0.16 }}
          minZoom={0.45}
          maxZoom={1.75}
        >
          <Background variant={BackgroundVariant.Dots} gap={18} size={1.2} color="#CBD5E1" />
          <MiniMap
            pannable
            zoomable
            style={{ width: 126, height: 82 }}
            nodeColor={(n) => {
              const st = String((n.data as FlowNodeData)?.graphNode?.status || '').toUpperCase();
              if (st.includes('WITHDRAWN') || st.includes('FAIL') || st.includes('REOPENED') || st.includes('AT RISK')) {
                return '#DC2626';
              }
              if (st.includes('PAUSED') || st.includes('REVIEW')) return '#B45309';
              return '#4F46E5';
            }}
          />
        </ReactFlow>
      </div>
    </div>
  );
};

export const DecisionMonitorView: React.FC = () => {
  const {
    decisions,
    experiments,
    navigateToDecision,
    navigateToExperiment,
    setActiveScreen,
    authToken,
    getAuthHeaders,
    refreshFromBackend,
  } = useFounderOps();

  const [versionSnapshot, setVersionSnapshot] = useState<string>('v1.3');
  const [isSpatial, setIsSpatial] = useState(false);
  const [monitorView, setMonitorView] = useState<'graph' | 'list'>('graph');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('');
  const [cascadeStep, setCascadeStep] = useState<number | null>(null);
  const [graphData, setGraphData] = useState<ExtendedDependencyGraph | null>(null);
  const [graphError, setGraphError] = useState<string | null>(null);
  const cascadeTimersRef = useRef<number[]>([]);

  // Facet & Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [facetLayers, setFacetLayers] = useState<FacetLayer[]>([]);
  const [facetHealths, setFacetHealths] = useState<FacetHealth[]>([]);
  const [facetBranches, setFacetBranches] = useState<FacetBranch[]>([]);
  const [mobileFacetsOpen, setMobileFacetsOpen] = useState(false);

  const clearCascadeTimers = useCallback(() => {
    cascadeTimersRef.current.forEach((t) => window.clearTimeout(t));
    cascadeTimersRef.current = [];
  }, []);

  const graphRequest = useRef(0);
  const fetchGraph = useCallback(
    async (version: string) => {
      if (!authToken) return;
      const request = ++graphRequest.current;
      try {
        const res = await fetch(`/api/v1/monitor/graph?version=${version}`, {
          headers: getAuthHeaders(),
        });
        if (!res.ok) throw new Error('Failed to load dependency graph.');
        const data = await res.json();
        if (request === graphRequest.current && data && Array.isArray(data.nodes)) {
          setGraphData(data);
          setGraphError(null);
        }
      } catch (err: unknown) {
        if (request !== graphRequest.current) return;
        setGraphData(null);
        setGraphError(err instanceof Error ? err.message : 'Unable to reach monitor API.');
      }
    },
    [authToken, getAuthHeaders]
  );

  const [simulationResult, setSimulationResult] = useState<{
    persistedStateMutated: boolean;
    affectedDecisions: string[];
    unaffectedDecisions: string[];
    additionalBudgetAtRisk: number;
    baselineHash: string;
    simulatedHash: string;
  } | null>(null);
  const [sweepResult, setSweepResult] = useState<{
    expiredEvidenceCount: number;
    reopenedDecisions: string[];
  } | null>(null);
  const [monitorActionBusy, setMonitorActionBusy] = useState(false);

  // Dynamically derive affected vs unaffected branch topology (works for any scenario)
  const affectedNodeSet = useMemo(() => {
    const set = new Set<string>();
    for (const id of graphData?.evaluation?.affectedNodes ?? []) {
      set.add(id);
    }
    if (set.size === 0 && graphData) {
      for (const e of graphData.edges) {
        if (e.status === 'BROKEN') {
          set.add(e.from);
          set.add(e.to);
        }
      }
    }
    return set;
  }, [graphData]);

  const { cascadeNodes, cascadeEdgeKeys } = useMemo(() => {
    if (!graphData) return { cascadeNodes: [], cascadeEdgeKeys: [] };
    const layerRank: Record<GraphNode['type'], number> = {
      EVIDENCE: 1,
      CRITERION: 2,
      ASSUMPTION: 3,
      DECISION: 4,
    };
    const affectedNodes = graphData.nodes
      .filter((n) => affectedNodeSet.has(n.id))
      .sort((a, b) => layerRank[a.type] - layerRank[b.type]);
    const orderedIds = affectedNodes.map((n) => n.id);

    const brokenEdgeKeys = graphData.edges
      .filter((e) => e.status === 'BROKEN')
      .map((e) => `${e.from}->${e.to}`);

    return {
      cascadeNodes: orderedIds,
      cascadeEdgeKeys: brokenEdgeKeys,
    };
  }, [affectedNodeSet, graphData]);

  useEffect(() => {
    if (!graphData?.nodes.length) return;
    const exists = graphData.nodes.some((n) => n.id === selectedNodeId);
    if (!exists) {
      const preferred =
        graphData.evaluation?.failedRootNodes?.[0] ??
        cascadeNodes[0] ??
        graphData.nodes[0].id;
      setSelectedNodeId(preferred);
    }
  }, [cascadeNodes, graphData, selectedNodeId]);

  const selectedNode = useMemo(() => {
    return (
      graphData?.nodes.find((n) => n.id === selectedNodeId) ??
      graphData?.nodes[0] ??
      null
    );
  }, [graphData, selectedNodeId]);

  // Facet counts & filtering logic
  const facetCounts = useMemo(() => {
    const nodes = graphData?.nodes ?? [];
    const layers: Record<FacetLayer, number> = {
      EVIDENCE: 0,
      CRITERION: 0,
      ASSUMPTION: 0,
      DECISION: 0,
    };
    const healths: Record<FacetHealth, number> = {
      CRITICAL: 0,
      REVIEW: 0,
      VALID: 0,
    };
    const branches: Record<FacetBranch, number> = {
      AFFECTED: 0,
      UNAFFECTED: 0,
    };

    for (const node of nodes) {
      layers[node.type] = (layers[node.type] || 0) + 1;
      healths[classifyNodeHealth(node.status)] += 1;
      if (affectedNodeSet.has(node.id)) branches.AFFECTED += 1;
      else branches.UNAFFECTED += 1;
    }

    return { layers, healths, branches };
  }, [affectedNodeSet, graphData]);

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    facetLayers.length > 0 ||
    facetHealths.length > 0 ||
    facetBranches.length > 0;

  const matchingNodeIds = useMemo(() => {
    const nodes = graphData?.nodes ?? [];
    const q = searchQuery.trim().toLowerCase();
    const matched = new Set<string>();
    for (const node of nodes) {
      if (facetLayers.length > 0 && !facetLayers.includes(node.type)) continue;
      if (facetHealths.length > 0 && !facetHealths.includes(classifyNodeHealth(node.status))) continue;
      const branch: FacetBranch = affectedNodeSet.has(node.id) ? 'AFFECTED' : 'UNAFFECTED';
      if (facetBranches.length > 0 && !facetBranches.includes(branch)) continue;
      if (q) {
        const hay = `${node.id} ${node.label} ${node.detail} ${node.status} ${node.type}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      matched.add(node.id);
    }
    return matched;
  }, [affectedNodeSet, facetBranches, facetHealths, facetLayers, graphData, searchQuery]);

  const toggleFacet = <T extends string>(
    val: T,
    setter: React.Dispatch<React.SetStateAction<T[]>>
  ) => {
    setter((prev) => (prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]));
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setFacetLayers([]);
    setFacetHealths([]);
    setFacetBranches([]);
  };

  const handleRunWhatIfSimulation = async () => {
    setMonitorActionBusy(true);
    try {
      let targetDec = decisions[0];
      let targetEv = targetDec?.evidence.find((e) => e.status === 'VERIFIED') ?? targetDec?.evidence[0];

      if (selectedNode?.type === 'EVIDENCE') {
        const owningDec = decisions.find((d) => d.evidence.some((e) => e.id === selectedNode.id));
        if (owningDec) {
          targetDec = owningDec;
          targetEv = owningDec.evidence.find((e) => e.id === selectedNode.id) ?? targetEv;
        }
      } else if (selectedNode?.type === 'DECISION') {
        const pickedDec = decisions.find((d) => d.id === selectedNode.id);
        if (pickedDec && pickedDec.evidence.length > 0) {
          targetDec = pickedDec;
          targetEv = pickedDec.evidence.find((e) => e.status === 'VERIFIED') ?? pickedDec.evidence[0];
        }
      }

      if (!targetDec || !targetEv) return;
      const res = await fetch('/api/v1/monitor/simulate', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          mutations: [
            {
              targetType: 'EVIDENCE',
              decisionId: targetDec.id,
              targetId: targetEv.id,
              simulatedStatus: 'WITHDRAWN',
            },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSimulationResult({
          persistedStateMutated: Boolean(data.persistedStateMutated),
          affectedDecisions: data.simulatedAffectedDecisions ?? [],
          unaffectedDecisions: data.preservedUnaffectedDecisions ?? [],
          additionalBudgetAtRisk: Number(data.deltaBudgetAtRisk ?? 0),
          baselineHash: String(data.baselineHash ?? ''),
          simulatedHash: String(data.simulatedHash ?? ''),
        });
      }
    } finally {
      setMonitorActionBusy(false);
    }
  };

  const handleRunExpirySweep = async () => {
    setMonitorActionBusy(true);
    try {
      const res = await fetch('/api/v1/monitor/sweep', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      });
      if (res.ok) {
        const data = await res.json();
        setSweepResult({
          expiredEvidenceCount: Array.isArray(data.expiredEvidenceItems) ? data.expiredEvidenceItems.length : 0,
          reopenedDecisions: Array.isArray(data.reopenedDecisions) ? data.reopenedDecisions : [],
        });
        await refreshFromBackend();
        await fetchGraph(versionSnapshot);
      }
    } finally {
      setMonitorActionBusy(false);
    }
  };

  useEffect(() => {
    fetchGraph(versionSnapshot);
  }, [versionSnapshot, decisions, authToken, fetchGraph]);

  useEffect(() => {
    return () => clearCascadeTimers();
  }, [clearCascadeTimers]);

  const handleReplayCascade = useCallback(() => {
    clearCascadeTimers();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (cascadeNodes.length === 0) return;

    if (reducedMotion) {
      setCascadeStep(cascadeNodes.length - 1);
      const resetTimer = window.setTimeout(() => setCascadeStep(null), 1100);
      cascadeTimersRef.current = [resetTimer];
      return;
    }

    setCascadeStep(0);
    setSelectedNodeId(cascadeNodes[0]);
    const timers: number[] = [];
    const stepMs = Math.max(200, Math.min(300, Math.floor(1100 / Math.max(1, cascadeNodes.length))));
    for (let step = 1; step < cascadeNodes.length; step++) {
      timers.push(
        window.setTimeout(() => {
          setCascadeStep(step);
          setSelectedNodeId(cascadeNodes[step]);
        }, step * stepMs)
      );
    }
    timers.push(
      window.setTimeout(() => {
        setCascadeStep(null);
      }, Math.min(1500, cascadeNodes.length * stepMs + 350))
    );
    cascadeTimersRef.current = timers;
  }, [cascadeNodes, clearCascadeTimers]);

  const affectedDecisionIds = graphData?.evaluation?.affectedDecisions ?? [];
  const unaffectedDecisionIds = graphData?.evaluation?.unaffectedDecisions ?? [];
  const hasActiveRegression =
    graphData?.evaluation?.cascadeTriggered ?? (graphData?.edges.some((e) => e.status === 'BROKEN') ?? false);

  const primaryCriterionNode =
    graphData?.nodes.find((n) => n.type === 'CRITERION' && affectedNodeSet.has(n.id)) ??
    graphData?.nodes.find((n) => n.type === 'CRITERION');

  const primaryActionDecisionId = affectedDecisionIds[0] ?? graphData?.nodes.find((n) => n.type === 'DECISION')?.id;
  const primaryActionDecision = graphData?.nodes.find((n) => n.id === primaryActionDecisionId);
  const primaryExperiment =
    experiments.find((e) => e.linkedDecisionId === primaryActionDecisionId) ??
    experiments.find((e) => e.status === 'AWAITING APPROVAL') ??
    experiments[0];

  const persistedSnapshotCount = graphData?.persistedSnapshots?.length ?? 0;

  return (
    <main className="flex-1 p-4 lg:p-6 flex flex-col gap-4 min-w-0 max-w-[1600px] w-full mx-auto">
      {/* Page Title & Top Search / Controls Bar */}
      <div className="bg-surface border border-border rounded-xl p-4 lg:p-5 shadow-2xs flex flex-col gap-3.5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5 mb-1">
              <h1 className="font-headline text-[28px] lg:text-[31px] leading-[1.18] tracking-[-0.025em] font-bold text-text-primary">
                Decision Monitor
              </h1>
              <span className="font-mono text-[12px] text-text-secondary tabular-nums px-2 py-0.5 rounded bg-surface-secondary border border-border">
                {graphData?.nodes.length ?? 0} nodes · {persistedSnapshotCount} snapshots
              </span>
            </div>
            <p className="font-body text-[15px] text-text-secondary">
              Trace evidence-to-decision causality, isolate affected dependency branches, compare historical state, and simulate changes safely.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Before/After Historical Snapshot Switcher */}
            <div className="inline-flex items-center p-1 bg-surface-secondary rounded-lg border border-border">
              <button
                type="button"
                disabled={!graphData?.snapshots[1]}
                onClick={() => setVersionSnapshot(graphData!.snapshots[1].version)}
                className={`px-3 py-1.5 rounded-md font-mono text-[14px] font-medium shrink-0 transition-colors ${
                  versionSnapshot === graphData?.snapshots[1]?.version
                    ? 'bg-success-container text-on-success-container shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {graphData?.snapshots[1] ? 'Previous' : 'No earlier state'}
              </button>
              <button
                type="button"
                onClick={() => setVersionSnapshot('v1.3')}
                className={`px-3 py-1.5 rounded-md font-mono text-[14px] font-medium shrink-0 transition-colors ${
                  versionSnapshot === 'v1.3'
                    ? 'bg-critical-container text-on-critical-container shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Current
              </button>
            </div>

            {/* 2.5D Perspective Toggle */}
            <button
              type="button"
              aria-pressed={isSpatial}
              onClick={() => setIsSpatial((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 border rounded-lg font-label text-[14px] font-medium shrink-0 transition-colors ${
                isSpatial
                  ? 'bg-primary-container border-primary/30 text-on-primary-container'
                  : 'bg-surface hover:bg-surface-hover border-border text-text-primary'
              }`}
            >
              <Box className="w-4 h-4" aria-hidden="true" />
              <span>2.5D Spatial</span>
            </button>

            {/* Graph vs Accessible List Tabs */}
            <div
              role="tablist"
              aria-label="Monitor views"
              className="inline-flex items-center p-1 bg-surface-secondary rounded-lg border border-border"
            >
              <button
                type="button"
                role="tab"
                aria-selected={monitorView === 'graph'}
                onClick={() => setMonitorView('graph')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-label text-[14px] font-medium shrink-0 ${
                  monitorView === 'graph'
                    ? 'bg-surface text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <GitFork className="w-4 h-4" aria-hidden="true" />
                <span>Dependency graph</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={monitorView === 'list'}
                onClick={() => setMonitorView('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-label text-[14px] font-medium shrink-0 ${
                  monitorView === 'list'
                    ? 'bg-surface text-text-primary shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <List className="w-4 h-4" aria-hidden="true" />
                <span>Accessible list</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleReplayCascade}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[14px] font-medium shrink-0 transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Replay cascade</span>
            </button>
          </div>
        </div>

        {/* Search Query Input + Live Cascade Playback Indicator */}
        <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-border">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <label htmlFor="monitor-search-input" className="sr-only">
              Search dependency nodes
            </label>
            <input
              id="monitor-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter graph nodes by ID, evidence quote, criterion, assumption, or status..."
              className="w-full rounded-lg border border-border bg-background pl-9 pr-9 py-2 text-[15px] text-text-primary placeholder:text-text-muted focus:border-primary-interaction focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileFacetsOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-border bg-surface text-[14px] font-medium text-text-primary"
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <span>Facets</span>
          </button>

          {cascadeStep !== null && cascadeNodes.length > 0 && (
            <div
              role="status"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-critical-container/70 border border-critical/30 text-on-critical-container font-mono text-[12px] font-semibold tabular-nums"
            >
              <span>
                Step {cascadeStep + 1} of {cascadeNodes.length}: {cascadeNodes[cascadeStep]}
              </span>
            </div>
          )}

          {hasActiveFilter && (
            <div className="flex items-center gap-2 font-mono text-[12px] text-text-secondary">
              <span className="tabular-nums">
                Showing {matchingNodeIds.size} of {graphData?.nodes.length ?? 0} nodes
              </span>
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-2.5 py-1 rounded border border-border hover:bg-surface-secondary text-primary-interaction font-label text-[14px] font-medium"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      </div>

      {graphError && (
        <div role="alert" className="p-3.5 rounded-lg bg-critical-container border border-critical/25 text-on-critical-container text-[15px]">
          {graphError}
        </div>
      )}

      {/* 3-Column Telemetry Workspace: Facets Rail + Graph/Snapshots + Node Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-[210px_minmax(0,1fr)_336px] gap-4 items-start">
        {/* Left Col: Facet Filter Rail */}
        <aside
          aria-label="Dependency facet filters"
          className={`bg-surface border border-border rounded-xl p-4 shadow-2xs flex-col gap-4 ${
            mobileFacetsOpen ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[12px] font-semibold uppercase tracking-[0.05em] text-text-secondary">
              <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              Facets
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="font-label text-[14px] text-primary-interaction hover:underline"
              >
                Reset
              </button>
            )}
          </div>

          {/* Facet 1: Branch Impact */}
          <div className="flex flex-col gap-2">
            <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.04em] text-text-muted">
              Impact branch
            </span>
            {(
              [
                { key: 'AFFECTED' as const, label: 'Affected', count: facetCounts.branches.AFFECTED },
                { key: 'UNAFFECTED' as const, label: 'Unaffected', count: facetCounts.branches.UNAFFECTED },
              ]
            ).map((opt) => (
              <label key={opt.key} className="flex items-center justify-between gap-2 text-[14px] cursor-pointer py-0.5">
                <span className="inline-flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={facetBranches.includes(opt.key)}
                    onChange={() => toggleFacet(opt.key, setFacetBranches)}
                    className="rounded border-border text-primary-interaction"
                  />
                  <span className="text-text-primary truncate">{opt.label}</span>
                </span>
                <span className="font-mono text-[12px] text-text-muted tabular-nums">{opt.count}</span>
              </label>
            ))}
          </div>

          {/* Facet 2: Graph Layer */}
          <div className="flex flex-col gap-2 pt-2.5 border-t border-border">
            <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.04em] text-text-muted">
              Node layer
            </span>
            {(
              [
                { key: 'EVIDENCE' as const, label: 'Evidence', count: facetCounts.layers.EVIDENCE },
                { key: 'CRITERION' as const, label: 'Criteria', count: facetCounts.layers.CRITERION },
                { key: 'ASSUMPTION' as const, label: 'Assumptions', count: facetCounts.layers.ASSUMPTION },
                { key: 'DECISION' as const, label: 'Decisions', count: facetCounts.layers.DECISION },
              ]
            ).map((opt) => (
              <label key={opt.key} className="flex items-center justify-between gap-2 text-[14px] cursor-pointer py-0.5">
                <span className="inline-flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={facetLayers.includes(opt.key)}
                    onChange={() => toggleFacet(opt.key, setFacetLayers)}
                    className="rounded border-border text-primary-interaction"
                  />
                  <span className="text-text-primary truncate">{opt.label}</span>
                </span>
                <span className="font-mono text-[12px] text-text-muted tabular-nums">{opt.count}</span>
              </label>
            ))}
          </div>

          {/* Facet 3: Health State */}
          <div className="flex flex-col gap-2 pt-2.5 border-t border-border">
            <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.04em] text-text-muted">
              Health state
            </span>
            {(
              [
                { key: 'CRITICAL' as const, label: 'Failing / Risk', count: facetCounts.healths.CRITICAL },
                { key: 'REVIEW' as const, label: 'Review / Paused', count: facetCounts.healths.REVIEW },
                { key: 'VALID' as const, label: 'Verified', count: facetCounts.healths.VALID },
              ]
            ).map((opt) => (
              <label key={opt.key} className="flex items-center justify-between gap-2 text-[14px] cursor-pointer py-0.5">
                <span className="inline-flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={facetHealths.includes(opt.key)}
                    onChange={() => toggleFacet(opt.key, setFacetHealths)}
                    className="rounded border-border text-primary-interaction"
                  />
                  <span className="text-text-primary truncate">{opt.label}</span>
                </span>
                <span className="font-mono text-[12px] text-text-muted tabular-nums">{opt.count}</span>
              </label>
            ))}
          </div>
        </aside>

        {/* Center Col: Graph / Accessible List + Immutable Snapshot Timeline */}
        <div className="flex flex-col gap-4 min-w-0">
          {monitorView === 'graph' ? (
            <ReactFlowProvider>
              <MonitorFlowCanvas
                graphData={graphData}
                selectedNodeId={selectedNodeId}
                cascadeStep={cascadeStep}
                cascadeNodes={cascadeNodes}
                cascadeEdgeKeys={cascadeEdgeKeys}
                affectedNodeSet={affectedNodeSet}
                matchingNodeIds={matchingNodeIds}
                hasActiveFilter={hasActiveFilter}
                isSpatial={isSpatial}
                onSelectNode={(node) => setSelectedNodeId(node.id)}
              />
            </ReactFlowProvider>
          ) : (
            <div role="tabpanel" className="bg-surface border border-border rounded-xl p-5 shadow-2xs">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <h2 className="font-headline text-[19px] font-semibold text-text-primary">
                  Dependency nodes (Keyboard accessible)
                </h2>
                <span className="font-mono text-[12px] text-text-muted tabular-nums">
                  {matchingNodeIds.size} visible
                </span>
              </div>
              <ul className="divide-y divide-border">
                {(graphData?.nodes ?? [])
                  .filter((n) => matchingNodeIds.has(n.id))
                  .map((node) => {
                    const health = classifyNodeHealth(node.status);
                    return (
                      <li key={node.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedNodeId(node.id)}
                          className="text-left group min-w-0 flex-1"
                        >
                          <span className="font-mono text-[12px] font-semibold text-text-secondary mr-2">
                            [{node.type}] {node.id}
                          </span>
                          <span className="font-label text-[15px] font-semibold text-text-primary group-hover:text-primary-interaction">
                            {node.label}
                          </span>
                          <span className="block font-body text-[14px] text-text-secondary mt-0.5">
                            {node.detail}
                          </span>
                        </button>
                        <span
                          className={`px-2.5 py-0.5 rounded font-mono text-[12px] font-semibold shrink-0 ${
                            health === 'CRITICAL'
                              ? 'bg-critical-container text-on-critical-container'
                              : health === 'REVIEW'
                                ? 'bg-warning-container text-on-warning-container'
                                : 'bg-success-container text-on-success-container'
                          }`}
                        >
                          {node.status}
                        </span>
                      </li>
                    );
                  })}
              </ul>
            </div>
          )}

          {/* Decision Version History & Immutable Snapshots */}
          <div className="bg-surface border border-border rounded-xl p-5 shadow-2xs flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-headline text-[19px] font-semibold text-text-primary">
                Recorded snapshot comparison &amp; SHA hashes
              </h2>
              <span className="font-mono text-[12px] text-text-muted tabular-nums">
                {persistedSnapshotCount} persisted revisions
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {graphData?.snapshots.map((snap) => (
                <button
                  key={snap.version}
                  type="button"
                  onClick={() => setVersionSnapshot(snap.version)}
                  className={`text-left p-4 rounded-lg border transition-colors ${
                    versionSnapshot === snap.version
                      ? hasActiveRegression
                        ? 'bg-critical-container/60 border-critical/35'
                        : 'bg-success-container/60 border-success/35'
                      : 'bg-surface-secondary/40 border-border hover:border-border-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-semibold text-text-primary">
                      {snap.version} · {snap.timestamp}
                    </span>
                    <span className="font-mono text-[12px] text-text-secondary">
                      SHA {snap.hash.substring(0, 10)}
                    </span>
                  </div>
                  <p className="text-[15px] text-text-secondary mt-1.5 leading-snug">
                    {snap.description}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Col: Contextual Node & Regression Impact Inspector */}
        <motion.aside
          key={`${versionSnapshot}-${selectedNode?.id ?? 'none'}`}
          initial={{ opacity: 0.75, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
          aria-label="Regression impact details"
          className="bg-surface border border-border rounded-xl p-5 shadow-2xs flex flex-col gap-4 min-w-0"
        >
          <div className="flex items-center justify-between pb-3 border-b border-border gap-2">
            <h2 className="font-headline text-[18px] font-semibold text-text-primary">
              Node &amp; regression inspector
            </h2>
            <span
              className={`px-2 py-0.5 rounded font-mono text-[12px] font-semibold shrink-0 ${
                hasActiveRegression
                  ? 'bg-critical-container text-on-critical-container'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              {hasActiveRegression ? 'ACTIVE CASCADE' : 'STABLE'}
            </span>
          </div>

          {selectedNode ? (
            <div>
              <span className="block font-mono text-[12px] font-semibold text-text-muted">
                [{selectedNode.type}] {selectedNode.id}
              </span>
              <p className="font-title text-[16px] font-semibold text-text-primary mt-1">
                {selectedNode.label} · {selectedNode.status}
              </p>
              <p className="font-body text-[15px] text-text-secondary mt-1.5 leading-relaxed">
                {selectedNode.detail}
              </p>
            </div>
          ) : (
            <p className="font-body text-[15px] text-text-secondary">
              Select any node in the graph to inspect its lineage.
            </p>
          )}

          {/* Snapshot Comparison Summary */}
          <div className="grid grid-cols-2 gap-3 p-3.5 bg-surface-secondary/50 rounded-lg border border-border">
            <div>
              <span className="block font-label text-[12px] font-medium text-text-secondary">
                Selected version
              </span>
              <span className="font-mono text-[13px] font-semibold text-success">
                {versionSnapshot === 'v1.3' ? 'Current' : versionSnapshot}
              </span>
            </div>
            <div>
              <span className="block font-label text-[12px] font-medium text-text-secondary">
                Viewing ({versionSnapshot})
              </span>
              <span
                className={`font-mono text-[13px] font-semibold ${
                  primaryCriterionNode && classifyNodeHealth(primaryCriterionNode.status) === 'CRITICAL'
                    ? 'text-critical'
                    : 'text-success'
                }`}
              >
                {primaryCriterionNode ? `${primaryCriterionNode.id}: ${primaryCriterionNode.status}` : 'Evaluated'}
              </span>
            </div>
          </div>

          {/* Affected vs Preserved Decisions */}
          <div>
            <span className="block font-label text-[14px] font-semibold text-text-secondary">
              Affected decisions (Cascaded · {affectedDecisionIds.length})
            </span>
            <ul className="mt-2 flex flex-col gap-2">
              {affectedDecisionIds.length === 0 ? (
                <li className="text-[14px] text-text-secondary">No affected decisions in this snapshot.</li>
              ) : (
                affectedDecisionIds.map((decId) => {
                  const nodeObj = graphData?.nodes.find((n) => n.id === decId);
                  return (
                    <li key={decId} className="flex items-center justify-between text-[14px] gap-2">
                      <button
                        type="button"
                        onClick={() => navigateToDecision(decId)}
                        className="text-left text-text-primary hover:text-primary-interaction font-medium truncate"
                      >
                        {decId} · {nodeObj?.label ?? decId}
                      </button>
                      <span className="font-mono text-[13px] text-text-primary tabular-nums shrink-0">
                        {formatINR(nodeObj?.budget ?? 0)}
                      </span>
                    </li>
                  );
                })
              )}
            </ul>
          </div>

          <div>
            <span className="block font-label text-[14px] font-semibold text-text-secondary">
              Unaffected branch (Preserved · {unaffectedDecisionIds.length})
            </span>
            <ul className="mt-2 flex flex-col gap-2">
              {unaffectedDecisionIds.length === 0 ? (
                <li className="text-[14px] text-text-secondary">None in this snapshot.</li>
              ) : (
                unaffectedDecisionIds.map((decId) => {
                  const nodeObj = graphData?.nodes.find((n) => n.id === decId);
                  return (
                    <li key={decId} className="flex items-center justify-between text-[14px] gap-2">
                      <button
                        type="button"
                        onClick={() => navigateToDecision(decId)}
                        className="text-left inline-flex items-center gap-1.5 text-success hover:underline font-medium truncate"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {decId} · {nodeObj?.label ?? decId}
                        </span>
                      </button>
                      <span className="font-mono text-[13px] text-success tabular-nums shrink-0">
                        {formatINR(nodeObj?.budget ?? 0)}
                      </span>
                    </li>
                  );
                })
              )}
            </ul>
          </div>

          <div className="pt-3.5 border-t border-border flex flex-col gap-2.5">
            {primaryActionDecision && (
              <button
                type="button"
                onClick={() => navigateToDecision(primaryActionDecision.id)}
                className="w-full inline-flex items-center justify-center px-4 py-2.5 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[14px] font-medium text-center transition-colors"
              >
                Inspect {primaryActionDecision.id} ({primaryActionDecision.status})
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                primaryExperiment
                  ? navigateToExperiment(primaryExperiment.id)
                  : setActiveScreen('experiments')
              }
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[14px] font-medium text-center transition-colors"
            >
              <FlaskConical className="w-4 h-4 text-primary" aria-hidden="true" />
              <span>
                {primaryExperiment
                  ? `Targeted revalidation (${primaryExperiment.id})`
                  : 'Open Experiment Lab'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleRunWhatIfSimulation}
              disabled={monitorActionBusy || versionSnapshot !== 'v1.3'}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[14px] font-medium text-center transition-colors disabled:opacity-50"
            >
              <span>Simulate what-if withdrawal</span>
            </button>
            <button
              type="button"
              onClick={handleRunExpirySweep}
              disabled={monitorActionBusy || versionSnapshot !== 'v1.3'}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-surface hover:bg-surface-hover text-text-secondary border border-border rounded-lg font-label text-[14px] font-medium text-center transition-colors disabled:opacity-50"
            >
              <span>Run autonomous expiry sweep</span>
            </button>

            {simulationResult && (
              <div className="p-3.5 rounded-lg bg-surface-secondary/60 border border-border text-[13px] flex flex-col gap-1">
                <span className="font-mono font-semibold text-text-primary">
                  What-if simulation (mutated: {String(simulationResult.persistedStateMutated)})
                </span>
                <span className="font-mono text-[12px] text-text-secondary tabular-nums">
                  Delta at risk: {formatINR(simulationResult.additionalBudgetAtRisk)} · Affected:{' '}
                  {simulationResult.affectedDecisions.join(', ') || 'None'}
                </span>
                <span className="font-mono text-[12px] text-text-secondary truncate">
                  Hash: {simulationResult.baselineHash.slice(0, 8)} → {simulationResult.simulatedHash.slice(0, 8)}
                </span>
              </div>
            )}
            {sweepResult && (
              <div className="p-3.5 rounded-lg bg-surface-secondary/60 border border-border text-[13px]">
                <span className="font-mono text-[12px] text-text-secondary">
                  Expiry sweep: {sweepResult.expiredEvidenceCount} expired · Reopened:{' '}
                  {sweepResult.reopenedDecisions.join(', ') || 'None'}
                </span>
              </div>
            )}
          </div>
        </motion.aside>
      </div>
    </main>
  );
};
