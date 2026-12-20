import { useEffect, useMemo, useRef, useState } from "react";
import { usePrefersReducedMotion, useViewportActive } from "./useViewportActive";

interface GraphNode {
  id: number;
  label: string;
  x: number;
  y: number;
}

interface GraphEdge {
  u: number;
  v: number;
  weight: number;
}

interface WeightedGraph {
  seed: number;
  nodes: GraphNode[];
  edges: GraphEdge[];
  startId: number;
  targetId: number;
}

interface DijkstraStep {
  activeNode: number | null;
  settled: number[];
  distances: Record<number, number>;
  relaxedEdge: [number, number] | null;
  improved: boolean;
  message: string;
  done: boolean;
}

interface DijkstraResult {
  optimalCost: number;
  optimalPath: number[];
  steps: DijkstraStep[];
}

function createRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generateGraph(seed: number): WeightedGraph {
  const rand = createRng(seed);
  const w = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

  const nodes: GraphNode[] = [
    { id: 0, label: "S", x: 64, y: 170 },
    { id: 1, label: "A", x: 190, y: 66 },
    { id: 2, label: "B", x: 195, y: 172 },
    { id: 3, label: "C", x: 190, y: 278 },
    { id: 4, label: "D", x: 350, y: 66 },
    { id: 5, label: "E", x: 355, y: 172 },
    { id: 6, label: "F", x: 350, y: 278 },
    { id: 7, label: "G", x: 485, y: 112 },
    { id: 8, label: "H", x: 485, y: 230 },
    { id: 9, label: "T", x: 582, y: 170 },
  ];

  // Layered topology with cross-links so greedy local choices can be sub-optimal
  const edgePairs: Array<[number, number, number, number]> = [
    [0, 1, 2, 7],
    [0, 2, 3, 9],
    [0, 3, 2, 8],
    [1, 2, 1, 5],
    [2, 3, 1, 5],
    [1, 4, 3, 11],
    [1, 5, 2, 9],
    [2, 4, 2, 10],
    [2, 5, 2, 8],
    [2, 6, 3, 10],
    [3, 5, 2, 9],
    [3, 6, 2, 9],
    [4, 5, 1, 5],
    [5, 6, 1, 5],
    [4, 7, 2, 9],
    [5, 7, 2, 8],
    [5, 8, 2, 8],
    [6, 8, 2, 9],
    [7, 8, 1, 5],
    [7, 9, 2, 9],
    [8, 9, 2, 9],
  ];

  const edges: GraphEdge[] = edgePairs.map(([u, v, minW, maxW]) => ({
    u,
    v,
    weight: w(minW, maxW),
  }));

  return {
    seed,
    nodes,
    edges,
    startId: 0,
    targetId: 9,
  };
}

function getEdgeWeight(edges: GraphEdge[], u: number, v: number): number | null {
  for (const edge of edges) {
    if ((edge.u === u && edge.v === v) || (edge.u === v && edge.v === u)) {
      return edge.weight;
    }
  }
  return null;
}

function runDijkstra(graph: WeightedGraph): DijkstraResult {
  const adj = new Map<number, Array<{ to: number; weight: number }>>();
  for (const node of graph.nodes) {
    adj.set(node.id, []);
  }
  for (const edge of graph.edges) {
    adj.get(edge.u)?.push({ to: edge.v, weight: edge.weight });
    adj.get(edge.v)?.push({ to: edge.u, weight: edge.weight });
  }

  const dist: Record<number, number> = {};
  const prev: Record<number, number | null> = {};
  const visited = new Set<number>();
  const steps: DijkstraStep[] = [];

  for (const node of graph.nodes) {
    dist[node.id] = Number.POSITIVE_INFINITY;
    prev[node.id] = null;
  }
  dist[graph.startId] = 0;

  const labelOf = (id: number) => graph.nodes.find((n) => n.id === id)?.label ?? String(id);

  steps.push({
    activeNode: graph.startId,
    settled: [],
    distances: { ...dist },
    relaxedEdge: null,
    improved: false,
    message: `init: dist[${labelOf(graph.startId)}] = 0, all other nodes = ∞`,
    done: false,
  });

  while (visited.size < graph.nodes.length) {
    let bestNode = -1;
    let bestDist = Number.POSITIVE_INFINITY;

    for (const node of graph.nodes) {
      if (!visited.has(node.id) && dist[node.id] < bestDist) {
        bestDist = dist[node.id];
        bestNode = node.id;
      }
    }

    if (bestNode === -1) break;
    visited.add(bestNode);

    steps.push({
      activeNode: bestNode,
      settled: Array.from(visited),
      distances: { ...dist },
      relaxedEdge: null,
      improved: false,
      message: `pop-min(${labelOf(bestNode)}) with settled cost ${bestDist}`,
      done: false,
    });

    if (bestNode === graph.targetId) {
      break;
    }

    for (const neighbor of adj.get(bestNode) ?? []) {
      if (visited.has(neighbor.to)) continue;
      const candidate = dist[bestNode] + neighbor.weight;
      const previous = dist[neighbor.to];
      const improved = candidate < previous;

      if (improved) {
        dist[neighbor.to] = candidate;
        prev[neighbor.to] = bestNode;
      }

      steps.push({
        activeNode: bestNode,
        settled: Array.from(visited),
        distances: { ...dist },
        relaxedEdge: [bestNode, neighbor.to],
        improved,
        message: improved
          ? `relax(${labelOf(bestNode)}→${labelOf(neighbor.to)}): ${dist[bestNode]} + ${neighbor.weight} = ${candidate} < ${previous === Number.POSITIVE_INFINITY ? "∞" : previous}`
          : `skip(${labelOf(bestNode)}→${labelOf(neighbor.to)}): ${candidate} ≥ ${previous}`,
        done: false,
      });
    }
  }

  const optimalPath: number[] = [];
  let cursor: number | null = graph.targetId;
  while (cursor !== null) {
    optimalPath.push(cursor);
    cursor = prev[cursor];
  }
  optimalPath.reverse();

  steps.push({
    activeNode: graph.targetId,
    settled: Array.from(visited),
    distances: { ...dist },
    relaxedEdge: null,
    improved: true,
    message: `converged: optimal path ${optimalPath.map(labelOf).join(" → ")} (cost ${dist[graph.targetId]})`,
    done: true,
  });

  return {
    optimalCost: dist[graph.targetId],
    optimalPath,
    steps,
  };
}

function edgeInPath(path: number[], u: number, v: number): boolean {
  for (let i = 0; i < path.length - 1; i += 1) {
    const a = path[i];
    const b = path[i + 1];
    if ((a === u && b === v) || (a === v && b === u)) {
      return true;
    }
  }
  return false;
}

export function GraphPathGame() {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const isViewportActive = useViewportActive(containerRef);

  const [graphSeed, setGraphSeed] = useState(42);
  const graph = useMemo(() => generateGraph(graphSeed), [graphSeed]);
  const dijkstra = useMemo(() => runDijkstra(graph), [graph]);

  const [userPath, setUserPath] = useState<number[]>([0]);
  const [replayIndex, setReplayIndex] = useState<number | null>(null);
  const replayIndexRef = useRef<number | null>(null);
  const [isPlayingReplay, setIsPlayingReplay] = useState(false);

  const currentTip = userPath[userPath.length - 1];
  const reachedTarget = currentTip === graph.targetId;

  const userCost = useMemo(() => {
    let total = 0;
    for (let i = 0; i < userPath.length - 1; i += 1) {
      total += getEdgeWeight(graph.edges, userPath[i], userPath[i + 1]) ?? 0;
    }
    return total;
  }, [graph.edges, userPath]);

  const validNextNodes = useMemo(() => {
    if (reachedTarget) return new Set<number>();
    const set = new Set<number>();
    for (const edge of graph.edges) {
      if (edge.u === currentTip && !userPath.includes(edge.v)) {
        set.add(edge.v);
      } else if (edge.v === currentTip && !userPath.includes(edge.u)) {
        set.add(edge.u);
      }
    }
    return set;
  }, [currentTip, graph.edges, reachedTarget, userPath]);

  useEffect(() => {
    if (!isPlayingReplay || !isViewportActive) return;

    if (prefersReducedMotion) {
      const lastIndex = dijkstra.steps.length - 1;
      replayIndexRef.current = lastIndex;
      setIsPlayingReplay(false);
      setReplayIndex(lastIndex);
      return;
    }

    const timer = window.setInterval(() => {
      const prev = replayIndexRef.current;
      const next = prev === null ? 0 : prev + 1;
      const lastIndex = dijkstra.steps.length - 1;
      if (next >= lastIndex) {
        replayIndexRef.current = lastIndex;
        setReplayIndex(lastIndex);
        setIsPlayingReplay(false);
      } else {
        replayIndexRef.current = next;
        setReplayIndex(next);
      }
    }, 520);

    return () => window.clearInterval(timer);
  }, [dijkstra.steps.length, isPlayingReplay, isViewportActive, prefersReducedMotion]);

  const activeStep = replayIndex !== null ? dijkstra.steps[replayIndex] : null;
  const showOptimalHighlight = Boolean(activeStep?.done) || (reachedTarget && replayIndex === null);

  function handleNodeClick(nodeId: number) {
    if (reachedTarget) return;
    if (!validNextNodes.has(nodeId)) return;
    setUserPath((prev) => [...prev, nodeId]);
  }

  function handleUndo() {
    if (userPath.length <= 1) return;
    setUserPath((prev) => prev.slice(0, -1));
  }

  function handleResetPath() {
    setUserPath([graph.startId]);
    replayIndexRef.current = null;
    setReplayIndex(null);
    setIsPlayingReplay(false);
  }

  function handleNewGraph() {
    setGraphSeed((prev) => prev + 17);
    setUserPath([0]);
    replayIndexRef.current = null;
    setReplayIndex(null);
    setIsPlayingReplay(false);
  }

  function handleStartReplay() {
    replayIndexRef.current = 0;
    setReplayIndex(0);
    setIsPlayingReplay(true);
  }

  function handleStepReplay() {
    setIsPlayingReplay(false);
    const prev = replayIndexRef.current;
    const next = prev === null ? 0 : Math.min(dijkstra.steps.length - 1, prev + 1);
    replayIndexRef.current = next;
    setReplayIndex(next);
  }

  const labelOf = (id: number) => graph.nodes.find((n) => n.id === id)?.label ?? String(id);
  const delta = userCost - dijkstra.optimalCost;

  return (
    <div
      ref={containerRef}
      className="rounded-xl border border-slate-800 bg-[#0B1120] p-5 sm:p-6 text-slate-100"
    >
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <p className="font-mono text-[11px] tracking-widest text-[#00E5FF] uppercase">
            {"CONTROL PLANE // PACKET ROUTER"}
          </p>
          <h3 className="mt-1 text-lg font-bold text-white">
            Route ingress <span className="text-[#00E5FF]">S</span> to egress{" "}
            <span className="text-[#10B981]">T</span> at minimum hop latency
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={userPath.length <= 1}
            className="cursor-pointer rounded-md border border-slate-700 bg-[#070B14] px-3 py-1.5 font-mono text-xs text-slate-300 transition hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={handleResetPath}
            className="cursor-pointer rounded-md border border-slate-700 bg-[#070B14] px-3 py-1.5 font-mono text-xs text-slate-300 transition hover:border-slate-500"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={handleNewGraph}
            className="cursor-pointer rounded-md border border-[#8B5CF6]/50 bg-[#8B5CF6]/15 px-3 py-1.5 font-mono text-xs font-semibold text-[#C4B5FD] transition hover:bg-[#8B5CF6]/25"
          >
            New Topology
          </button>
        </div>
      </div>

      {/* Live metrics */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">ACTIVE ROUTE</div>
          <div className="mt-0.5 truncate font-mono text-xs font-semibold text-[#00E5FF]">
            {userPath.map(labelOf).join(" → ")}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">ROUTE LATENCY</div>
          <div className="mt-0.5 font-mono text-base font-bold text-white">{userCost}ms</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">MIN LATENCY</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[#10B981]">
            {reachedTarget || activeStep?.done ? `${dijkstra.optimalCost}ms` : "???"}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">DISPATCH</div>
          <div className="mt-0.5 font-mono text-xs font-bold">
            {reachedTarget ? (
              delta === 0 ? (
                <span className="text-[#10B981]">OPTIMAL ROUTE</span>
              ) : (
                <span className="text-amber-400">+{delta}ms OVER MIN</span>
              )
            ) : (
              <span className="text-slate-300">ROUTING</span>
            )}
          </div>
        </div>
      </div>

      {/* SVG Graph Canvas */}
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-[#070B14]">
        <svg
          viewBox="0 0 640 340"
          className="h-auto w-full select-none"
          role="img"
          aria-label="Interactive weighted graph for Dijkstra shortest path game"
        >
          <defs>
            <pattern id="arcade-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path
                d="M 32 0 L 0 0 0 32"
                fill="none"
                stroke="#1E293B"
                strokeOpacity="0.35"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="640" height="340" fill="url(#arcade-grid)" />

          {/* Edges */}
          {graph.edges.map((edge) => {
            const uNode = graph.nodes[edge.u];
            const vNode = graph.nodes[edge.v];
            const isUserEdge = edgeInPath(userPath, edge.u, edge.v);
            const isOptimalEdge =
              showOptimalHighlight && edgeInPath(dijkstra.optimalPath, edge.u, edge.v);
            const isRelaxing =
              activeStep?.relaxedEdge !== null &&
              activeStep?.relaxedEdge !== undefined &&
              ((activeStep.relaxedEdge[0] === edge.u && activeStep.relaxedEdge[1] === edge.v) ||
                (activeStep.relaxedEdge[0] === edge.v && activeStep.relaxedEdge[1] === edge.u));

            let stroke = "#334155";
            let strokeWidth = 2;
            let strokeDasharray: string | undefined;

            if (isRelaxing) {
              stroke = activeStep?.improved ? "#F59E0B" : "#94A3B8";
              strokeWidth = 3.5;
            } else if (isOptimalEdge && isUserEdge) {
              stroke = "#10B981";
              strokeWidth = 4;
            } else if (isOptimalEdge) {
              stroke = "#10B981";
              strokeWidth = 3.5;
              strokeDasharray = "6 4";
            } else if (isUserEdge) {
              stroke = "#00E5FF";
              strokeWidth = 3.5;
            }

            const midX = (uNode.x + vNode.x) / 2;
            const midY = (uNode.y + vNode.y) / 2;

            return (
              <g key={`${edge.u}-${edge.v}`}>
                <line
                  x1={uNode.x}
                  y1={uNode.y}
                  x2={vNode.x}
                  y2={vNode.y}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray}
                  strokeLinecap="round"
                />
                <rect
                  x={midX - 11}
                  y={midY - 9}
                  width="22"
                  height="18"
                  rx="4"
                  fill="#070B14"
                  stroke={isRelaxing ? "#F59E0B" : isUserEdge ? "#00E5FF" : "#1E293B"}
                  strokeWidth="1"
                />
                <text
                  x={midX}
                  y={midY + 4}
                  textAnchor="middle"
                  className="fill-slate-200 font-mono text-[10px] font-semibold"
                >
                  {edge.weight}
                </text>
              </g>
            );
          })}

          {/* Nodes */}
          {graph.nodes.map((node) => {
            const isStart = node.id === graph.startId;
            const isTarget = node.id === graph.targetId;
            const isInUserPath = userPath.includes(node.id);
            const isClickable = validNextNodes.has(node.id);
            const isActiveReplay = activeStep?.activeNode === node.id;
            const isSettled = activeStep?.settled.includes(node.id) ?? false;

            let fill = "#0F172A";
            let stroke = "#475569";

            if (isActiveReplay) {
              fill = "#3B0764";
              stroke = "#8B5CF6";
            } else if (isTarget) {
              fill = isInUserPath ? "#064E3B" : "#0F172A";
              stroke = "#10B981";
            } else if (isStart || isInUserPath) {
              fill = "#083344";
              stroke = "#00E5FF";
            } else if (isSettled) {
              fill = "#064E3B";
              stroke = "#10B981";
            } else if (isClickable) {
              fill = "#111827";
              stroke = "#00E5FF";
            }

            const replayDist = activeStep?.distances[node.id];

            return (
              // biome-ignore lint/a11y/useSemanticElements: interactive SVG graph node cannot use HTML <button>
              <g
                key={node.id}
                onClick={() => handleNodeClick(node.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleNodeClick(node.id);
                  }
                }}
                role="button"
                tabIndex={isClickable ? 0 : -1}
                aria-label={`Node ${node.label}${isStart ? " (Start)" : isTarget ? " (Target)" : ""}${isClickable ? " - clickable next hop" : ""}`}
                className={isClickable ? "cursor-pointer" : "cursor-default"}
              >
                {isClickable && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={24}
                    fill="none"
                    stroke="#00E5FF"
                    strokeOpacity="0.35"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                )}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={18}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isActiveReplay || isClickable ? 2.8 : 2}
                />
                <text
                  x={node.x}
                  y={node.y + 4}
                  textAnchor="middle"
                  className="fill-white font-mono text-xs font-bold"
                >
                  {node.label}
                </text>

                {replayDist !== undefined && (
                  <text
                    x={node.x}
                    y={node.y - 24}
                    textAnchor="middle"
                    className="fill-[#00E5FF] font-mono text-[10px] font-semibold"
                  >
                    d={replayDist === Number.POSITIVE_INFINITY ? "∞" : replayDist}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Solver Trace Bar */}
      <div className="mt-4 flex flex-col gap-3 rounded-lg border border-slate-800 bg-[#070B14] p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[10px] tracking-wider text-[#8B5CF6] uppercase">
            SHORTEST-PATH SOLVER TRACE{" "}
            {replayIndex !== null ? `(${replayIndex + 1}/${dijkstra.steps.length})` : ""}
          </div>
          <p className="mt-1 truncate font-mono text-xs text-slate-300">
            {activeStep
              ? activeStep.message
              : reachedTarget
                ? delta === 0
                  ? `Optimal route locked (${dijkstra.optimalCost}ms). Run trace to inspect edge relaxations.`
                  : `Solver found ${dijkstra.optimalCost}ms via ${dijkstra.optimalPath.map(labelOf).join(" → ")}. Trace to compare.`
                : "Click a dashed neighbor hop to route from S to T, or trace the solver."}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={isPlayingReplay ? () => setIsPlayingReplay(false) : handleStartReplay}
            className="cursor-pointer rounded-md border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-3 py-1.5 font-mono text-xs font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/25"
          >
            {isPlayingReplay ? "Pause Trace" : "Trace Solver"}
          </button>
          <button
            type="button"
            onClick={handleStepReplay}
            className="cursor-pointer rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-200 transition hover:border-slate-500"
          >
            Step
          </button>
        </div>
      </div>
    </div>
  );
}
