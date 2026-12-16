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
  FlaskConical,
  GitFork,
  List,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useFounderOps, formatINR } from '../context/FounderOpsContext';
import { DependencyGraph, GraphNode } from '../backend/regression';

const NODE_WIDTH = 212;
const NODE_HEIGHT = 76;

const CASCADE_ORDER = ['EV-07->AC-04', 'AC-04->ASM-04', 'ASM-04->DEC-01', 'DEC-01->DEC-02'];
const CASCADE_NODES = ['EV-07', 'AC-04', 'ASM-04', 'DEC-01', 'DEC-02'];

interface FlowNodeData extends Record<string, unknown> {
  graphNode: GraphNode;
  isSelected: boolean;
  isCascadeHighlighted: boolean;
  isUnaffectedBranch: boolean;
}

interface FlowEdgeData extends Record<string, unknown> {
  edgeStatus: 'ACTIVE' | 'BROKEN' | 'UNAFFECTED';
  isCascadeLit: boolean;
}

type FounderFlowNode = Node<FlowNodeData, 'decisionNode'>;
type FounderFlowEdge = Edge<FlowEdgeData, 'regressionEdge'>;

const DecisionGraphNode: React.FC<NodeProps<FounderFlowNode>> = ({ data }) => {
  const { graphNode, isSelected, isCascadeHighlighted, isUnaffectedBranch } = data;
  const st = graphNode.status.toUpperCase();
  const isCritical =
    st.includes('WITHDRAWN') ||
    st.includes('FAIL') ||
    st.includes('AT RISK') ||
    st.includes('REOPENED') ||
    st.includes('REVALIDATION');
  const isWarning = st.includes('PAUSED') || st.includes('REVIEW') || st.includes('OPEN');
  const isSuccess =
    st.includes('VERIFIED') || st.includes('PASS') || st.includes('VALID') || st.includes('APPROVED');

  const cardTone = isCritical
    ? 'bg-surface border-critical/45 border-t-2 border-t-critical'
    : isWarning
      ? isUnaffectedBranch
        ? 'bg-surface border-border border-t-2 border-t-border-strong opacity-85'
        : 'bg-surface border-warning/40 border-t-2 border-t-warning'
      : isSuccess
        ? 'bg-surface border-border border-t-2 border-t-success'
        : 'bg-surface border-border border-t-2 border-t-primary';

  const statusPillTone = isCritical
    ? 'bg-critical-container text-on-critical-container'
    : isWarning
      ? isUnaffectedBranch
        ? 'bg-surface-secondary text-text-secondary'
        : 'bg-warning-container text-on-warning-container'
      : 'bg-success-container text-on-success-container';

  return (
    <div
      className={`w-[212px] rounded-lg border px-3 py-2.5 shadow-2xs transition-all duration-200 ${cardTone} ${
        isSelected ? 'ring-2 ring-primary-interaction/60 shadow-md' : ''
      } ${isCascadeHighlighted ? 'ring-2 ring-critical shadow-md scale-[1.02]' : ''}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-1.5 !h-1.5 !bg-border-strong !border-surface"
      />
      <div className="flex items-center justify-between gap-1.5 mb-1">
        <span className="font-mono text-[10px] font-semibold tracking-[0.04em] text-text-muted uppercase">
          {graphNode.id}
        </span>
        <span className={`px-1.5 py-0.5 rounded font-mono text-[9.5px] font-semibold truncate ${statusPillTone}`}>
          {graphNode.status}
        </span>
      </div>
      <div className="font-label text-[12px] font-semibold text-text-primary leading-snug truncate">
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
        opacity: edgeStatus === 'UNAFFECTED' ? 0.65 : 0.95,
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
  graphData: DependencyGraph,
  selectedNodeId: string,
  cascadeStep: number | null
): { nodes: FounderFlowNode[]; edges: FounderFlowEdge[] } {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', ranksep: 68, nodesep: 28, marginx: 24, marginy: 24 });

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
    for (let i = 0; i <= cascadeStep && i < CASCADE_NODES.length; i++) {
      litNodeIds.add(CASCADE_NODES[i]);
    }
    for (let i = 0; i < cascadeStep && i < CASCADE_ORDER.length; i++) {
      litEdgeKeys.add(CASCADE_ORDER[i]);
    }
  }

  const unaffectedNodeIds = new Set(['EV-09', 'AC-06', 'ASM-06', 'DEC-03']);

  const nodes: FounderFlowNode[] = graphData.nodes.map((node) => {
    const pos = g.node(node.id);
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
        isUnaffectedBranch: unaffectedNodeIds.has(node.id),
      },
    };
  });

  const edges: FounderFlowEdge[] = graphData.edges.map((edge) => {
    const key = `${edge.from}->${edge.to}`;
    const isBroken = edge.status === 'BROKEN';
    const isUnaffected = edge.status === 'UNAFFECTED';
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
      },
    };
  });

  return { nodes, edges };
}

interface MonitorCanvasProps {
  graphData: DependencyGraph | null;
  selectedNodeId: string;
  cascadeStep: number | null;
  isSpatial: boolean;
  onSelectNode: (node: GraphNode) => void;
}

const MonitorFlowCanvas: React.FC<MonitorCanvasProps> = ({
  graphData,
  selectedNodeId,
  cascadeStep,
  isSpatial,
  onSelectNode,
}) => {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const { zoom } = useViewport();

  const { nodes, edges } = useMemo(() => {
    if (!graphData) return { nodes: [], edges: [] };
    return layoutWithDagre(graphData, selectedNodeId, cascadeStep);
  }, [graphData, selectedNodeId, cascadeStep]);

  useEffect(() => {
    if (nodes.length > 0) {
      const id = window.setTimeout(() => {
        fitView({ padding: 0.18, duration: 280 });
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
    <div className="bg-surface border border-border rounded-xl shadow-sm overflow-hidden">
      {/* Graph Toolbar */}
      <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-surface">
        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] font-semibold text-text-secondary">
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
            className="w-7 h-7 inline-flex items-center justify-center border border-border rounded hover:bg-surface-secondary text-text-primary transition-colors"
          >
            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="px-2 h-7 inline-flex items-center justify-center border border-border rounded font-mono text-[11px] text-text-secondary tabular-nums min-w-[52px]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomIn({ duration: 200 })}
            aria-label="Zoom in"
            className="w-7 h-7 inline-flex items-center justify-center border border-border rounded hover:bg-surface-secondary text-text-primary transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => fitView({ padding: 0.18, duration: 260 })}
            aria-label="Fit graph to view"
            title="Fit view"
            className="px-2 h-7 inline-flex items-center gap-1 border border-border rounded hover:bg-surface-secondary text-text-primary font-label text-[11px] font-medium transition-colors"
          >
            <Maximize2 className="w-3 h-3" aria-hidden="true" />
            <span>Fit</span>
          </button>
        </div>
      </div>

      {/* Interactive React Flow Canvas */}
      <div
        className="founderops-flow w-full h-[460px] transition-transform duration-300 bg-background/50"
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
          fitViewOptions={{ padding: 0.18 }}
          minZoom={0.45}
          maxZoom={1.75}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={18} size={1.2} color="#CBD5E1" />
          <MiniMap
            pannable
            zoomable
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
  const { decisions, navigateToDecision, navigateToExperiment, authToken, getAuthHeaders } = useFounderOps();

  const [versionSnapshot, setVersionSnapshot] = useState<'v1.2' | 'v1.3'>('v1.3');
  const [isSpatial, setIsSpatial] = useState(false);
  const [monitorView, setMonitorView] = useState<'graph' | 'list'>('graph');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('EV-07');
  const [cascadeStep, setCascadeStep] = useState<number | null>(null);
  const [graphData, setGraphData] = useState<DependencyGraph | null>(null);
  const [graphError, setGraphError] = useState<string | null>(null);
  const cascadeTimersRef = useRef<number[]>([]);

  const clearCascadeTimers = useCallback(() => {
    cascadeTimersRef.current.forEach((t) => window.clearTimeout(t));
    cascadeTimersRef.current = [];
  }, []);

  const fetchGraph = useCallback(async (version: 'v1.2' | 'v1.3') => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/v1/monitor/graph?version=${version}`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error('Failed to load dependency graph.');
      const data = await res.json();
      if (data && Array.isArray(data.nodes)) {
        setGraphData(data);
        setGraphError(null);
      }
    } catch (err: unknown) {
      setGraphError(err instanceof Error ? err.message : 'Unable to reach monitor API.');
    }
  }, [authToken, getAuthHeaders]);

  // Re-fetch when version snapshot, auth session, or live decisions change
  useEffect(() => {
    fetchGraph(versionSnapshot);
  }, [versionSnapshot, decisions, authToken, fetchGraph]);

  useEffect(() => {
    return () => clearCascadeTimers();
  }, [clearCascadeTimers]);

  const handleReplayCascade = useCallback(() => {
    clearCascadeTimers();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (versionSnapshot !== 'v1.3') {
      setVersionSnapshot('v1.3');
    }
    if (reducedMotion) {
      setCascadeStep(CASCADE_NODES.length - 1);
      const resetTimer = window.setTimeout(() => setCascadeStep(null), 1200);
      cascadeTimersRef.current = [resetTimer];
      return;
    }

    // Sequential 700–1500ms regression wave across affected path ONLY
    setCascadeStep(0);
    const timers: number[] = [];
    for (let step = 1; step < CASCADE_NODES.length; step++) {
      timers.push(
        window.setTimeout(() => {
          setCascadeStep(step);
          setSelectedNodeId(CASCADE_NODES[step]);
        }, step * 260)
      );
    }
    timers.push(
      window.setTimeout(() => {
        setCascadeStep(null);
      }, 1500)
    );
    cascadeTimersRef.current = timers;
  }, [clearCascadeTimers, versionSnapshot]);

  const selectedNode = useMemo(() => {
    return (
      graphData?.nodes.find((n) => n.id === selectedNodeId) ??
      graphData?.nodes[0] ??
      null
    );
  }, [graphData, selectedNodeId]);

  const ac04Node = graphData?.nodes.find((n) => n.id === 'AC-04');
  const affectedDecisionIds = graphData?.evaluation?.affectedDecisions ?? [];
  const unaffectedDecisionIds = graphData?.evaluation?.unaffectedDecisions ?? [];
  const hasActiveRegression = graphData?.evaluation?.cascadeTriggered ?? (graphData?.edges.some((e) => e.status === 'BROKEN') ?? false);

  return (
    <main className="flex-1 p-4 lg:p-8 flex flex-col gap-6 min-w-0 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <span className="font-mono text-[11px] font-semibold tracking-[0.04em] text-primary block">
            SPATIAL REGRESSION INTELLIGENCE
          </span>
          <p className="font-body text-[14px] text-text-secondary">
            Are previously approved decisions still valid? Inspect live evidence-to-decision dependencies and version snapshots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Before/After Historical Snapshot Switcher */}
          <div className="inline-flex items-center p-1 bg-surface-secondary rounded-lg border border-border">
            <button
              type="button"
              onClick={() => setVersionSnapshot('v1.2')}
              className={`px-2.5 py-1 rounded font-mono text-[12px] font-medium shrink-0 transition-colors ${
                versionSnapshot === 'v1.2'
                  ? 'bg-success-container text-on-success-container shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              v1.2 (Before)
            </button>
            <button
              type="button"
              onClick={() => setVersionSnapshot('v1.3')}
              className={`px-2.5 py-1 rounded font-mono text-[12px] font-medium shrink-0 transition-colors ${
                versionSnapshot === 'v1.3'
                  ? 'bg-critical-container text-on-critical-container shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              v1.3 (Current)
            </button>
          </div>

          {/* 2.5D Perspective Toggle */}
          <button
            type="button"
            aria-pressed={isSpatial}
            onClick={() => setIsSpatial((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 border rounded-lg font-label text-[13px] font-medium shrink-0 transition-colors ${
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
              role="tab"
              aria-selected={monitorView === 'graph'}
              onClick={() => setMonitorView('graph')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-label text-[13px] font-medium shrink-0 ${
                monitorView === 'graph'
                  ? 'bg-surface text-text-primary shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <GitFork className="w-4 h-4" aria-hidden="true" />
              <span>Dependency graph</span>
            </button>
            <button
              role="tab"
              aria-selected={monitorView === 'list'}
              onClick={() => setMonitorView('list')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-label text-[13px] font-medium shrink-0 ${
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
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[13px] font-medium shrink-0 transition-colors"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Replay cascade</span>
          </button>
        </div>
      </div>

      {graphError && (
        <div role="alert" className="p-3 rounded-lg bg-critical-container border border-critical/25 text-on-critical-container text-[13px]">
          {graphError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Interactive React Flow Dependency Graph or Keyboard Accessible List */}
        <div className="lg:col-span-8 flex flex-col gap-4 min-w-0">
          {monitorView === 'graph' ? (
            <ReactFlowProvider>
              <MonitorFlowCanvas
                graphData={graphData}
                selectedNodeId={selectedNodeId}
                cascadeStep={cascadeStep}
                isSpatial={isSpatial}
                onSelectNode={(node) => setSelectedNodeId(node.id)}
              />
            </ReactFlowProvider>
          ) : (
            <div role="tabpanel" className="bg-surface border border-border rounded-xl p-6 shadow-sm">
              <h2 className="font-headline text-[15px] font-semibold text-text-primary mb-4">
                Dependency paths (Keyboard accessible)
              </h2>
              <ul className="divide-y divide-border">
                {(graphData?.nodes ?? []).map((node) => (
                  <li key={node.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      className="text-left group"
                    >
                      <span className="font-mono text-[11px] font-semibold text-text-secondary mr-2">
                        [{node.type}] {node.id}
                      </span>
                      <span className="font-label text-[13px] font-semibold text-text-primary group-hover:text-primary-interaction">
                        {node.label}
                      </span>
                      <span className="block font-body text-[12px] text-text-secondary mt-0.5">
                        {node.detail}
                      </span>
                    </button>
                    <span
                      className={`px-2 py-0.5 rounded-sm font-mono text-[11px] font-semibold ${
                        node.status.includes('FAIL') ||
                        node.status.includes('WITHDRAWN') ||
                        node.status.includes('REOPENED') ||
                        node.status.includes('AT RISK')
                          ? 'bg-critical-container text-on-critical-container'
                          : node.status.includes('PAUSED') || node.status.includes('REVIEW')
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-success-container text-on-success-container'
                      }`}
                    >
                      {node.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Decision Version History & Immutable Snapshots */}
          <div className="bg-surface border border-border rounded-xl p-6 shadow-sm">
            <h2 className="font-headline text-[15px] font-semibold text-text-primary mb-3">
              Immutable snapshot history &amp; hashes
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {graphData?.snapshots.map((snap) => (
                <button
                  key={snap.version}
                  type="button"
                  onClick={() => setVersionSnapshot(snap.version)}
                  className={`text-left p-4 rounded-lg border transition-all ${
                    versionSnapshot === snap.version
                      ? snap.version === 'v1.3' && hasActiveRegression
                        ? 'bg-critical-container border-critical/35 shadow-xs'
                        : 'bg-success-container border-success/35 shadow-xs'
                      : 'bg-surface-secondary border-border hover:border-border-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-text-primary">
                      {snap.version} · {snap.timestamp}
                    </span>
                    <span className="font-mono text-[10px] text-text-secondary">
                      SHA {snap.hash.substring(0, 10)}
                    </span>
                  </div>
                  <p className="text-[13px] text-text-secondary mt-1.5">{snap.description}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right 4 cols: Contextual Regression Impact Inspector */}
        <motion.aside
          key={`${versionSnapshot}-${selectedNodeId}`}
          initial={{ opacity: 0.75, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          aria-label="Regression impact details"
          className="lg:col-span-4 bg-surface border border-border rounded-xl p-6 shadow-sm flex flex-col gap-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <h2 className="font-headline text-[15px] font-semibold text-text-primary">
              Regression impact
            </h2>
            <span
              className={`px-2 py-0.5 rounded-sm font-mono text-[11px] font-semibold ${
                hasActiveRegression
                  ? 'bg-critical-container text-on-critical-container'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              {hasActiveRegression ? 'ACTIVE CASCADE' : 'STABLE'}
            </span>
          </div>

          <div>
            <span className="block font-label text-[12px] font-medium text-text-secondary">
              Inspected node ({selectedNode?.id ?? 'EV-07'})
            </span>
            <p className="font-title text-[14px] font-semibold text-text-primary mt-1">
              {selectedNode?.label ?? 'DentCare Withdrew'} · {selectedNode?.status ?? 'WITHDRAWN'}
            </p>
            <p className="font-body text-[13px] text-text-secondary mt-1">
              {selectedNode?.detail ??
                'DentCare Clinic withdrew their pilot commitment due to front-desk staff turnover.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 p-3 bg-surface-secondary/60 rounded-lg border border-border">
            <div>
              <span className="block font-label text-[11px] font-medium text-text-secondary">
                Snapshot v1.2
              </span>
              <span className="font-mono text-[12px] font-medium text-success">
                3/3 pilots · PASS
              </span>
            </div>
            <div>
              <span className="block font-label text-[11px] font-medium text-text-secondary">
                Viewing ({versionSnapshot})
              </span>
              <span
                className={`font-mono text-[12px] font-medium ${
                  ac04Node?.status.includes('FAIL') ? 'text-critical' : 'text-success'
                }`}
              >
                {ac04Node?.status ?? 'FAIL (2/3)'}
              </span>
            </div>
          </div>

          <div>
            <span className="block font-label text-[12px] font-medium text-text-secondary">
              Affected decisions (Cascaded · {affectedDecisionIds.length})
            </span>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {affectedDecisionIds.length === 0 ? (
                <li className="text-[12px] text-text-secondary">No affected decisions in this snapshot.</li>
              ) : (
                affectedDecisionIds.map((decId) => {
                  const decObj = decisions.find((d) => d.id === decId);
                  const nodeObj = graphData?.nodes.find((n) => n.id === decId);
                  return (
                    <li key={decId} className="flex items-center justify-between text-[13px] gap-2">
                      <span className="text-text-primary font-medium truncate">
                        {decId} · {decObj?.shortTitle ?? nodeObj?.label ?? decId}
                      </span>
                      <span className="font-mono text-[12px] text-text-primary tabular-nums shrink-0">
                        {formatINR(decObj?.budget ?? nodeObj?.budget ?? 0)}
                      </span>
                    </li>
                  );
                })
              )}
            </ul>
          </div>

          <div>
            <span className="block font-label text-[12px] font-medium text-text-secondary">
              Unaffected branch (Preserved · {unaffectedDecisionIds.length})
            </span>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {unaffectedDecisionIds.length === 0 ? (
                <li className="text-[12px] text-text-secondary">None in this snapshot.</li>
              ) : (
                unaffectedDecisionIds.map((decId) => {
                  const decObj = decisions.find((d) => d.id === decId);
                  const nodeObj = graphData?.nodes.find((n) => n.id === decId);
                  return (
                    <li key={decId} className="flex items-center justify-between text-[13px] gap-2">
                      <span className="text-success font-medium truncate">
                        {decId} · {decObj?.shortTitle ?? nodeObj?.label ?? decId}
                      </span>
                      <span className="font-mono text-[12px] text-success tabular-nums shrink-0">
                        {formatINR(decObj?.budget ?? nodeObj?.budget ?? 0)}
                      </span>
                    </li>
                  );
                })
              )}
            </ul>
          </div>

          <div className="pt-4 border-t border-border flex flex-col gap-2">
            <button
              type="button"
              onClick={() => navigateToDecision('DEC-01')}
              className="w-full inline-flex items-center justify-center px-4 py-2 bg-primary-interaction hover:bg-primary text-on-primary-interaction rounded-lg font-label text-[13px] font-medium text-center transition-colors"
            >
              Review reopened DEC-01
            </button>
            <button
              type="button"
              onClick={() => navigateToExperiment('EXP-05')}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-surface hover:bg-surface-hover text-text-primary border border-border rounded-lg font-label text-[13px] font-medium text-center transition-colors"
            >
              <FlaskConical className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>Targeted revalidation (EXP-05)</span>
            </button>
          </div>
        </motion.aside>
      </div>
    </main>
  );
};
