import { useEffect, useRef, useState } from "react";

export type ScifiVisualMode = "auto" | "dijkstra" | "bst" | "tsp";

export interface ScifiCanvasProps {
  className?: string;
  variant?: "hero" | "banner" | "fullscreen";
  mode?: ScifiVisualMode;
  showTelemetry?: boolean;
}

interface GraphNode {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  label: string;
}

interface GraphEdge {
  from: number;
  to: number;
  weight: number;
}

interface BstNode {
  key: number;
  x: number;
  y: number;
  parentIdx: number | null;
}

interface DijkstraTrace {
  source: number;
  target: number;
  relaxedOrder: Array<[number, number]>;
  shortestPath: number[];
  totalCost: number;
}

interface TelemetryState {
  activeAlgo: "DIJKSTRA" | "BST_TRAVERSAL" | "TSP_2OPT";
  nodes: number;
  edges: number;
  optimalCost: number;
  bstKey: number;
}

const COLORS = {
  obsidian: "#070B14",
  cyan: "#00E5FF",
  violet: "#8B5CF6",
  emerald: "#10B981",
  slateMuted: "rgba(148, 163, 184, 0.14)",
  gridLine: "rgba(0, 229, 255, 0.04)",
};

const NODE_LABELS = [
  "S",
  "v1",
  "v2",
  "v3",
  "v4",
  "v5",
  "v6",
  "v7",
  "v8",
  "v9",
  "v10",
  "v11",
  "v12",
  "v13",
  "v14",
  "v15",
  "v16",
  "T",
];

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function buildGraph(
  width: number,
  height: number,
  count: number,
): {
  nodes: GraphNode[];
  edges: GraphEdge[];
} {
  const rand = seededRandom(42079);
  const nodes: GraphNode[] = [];
  const padX = Math.max(48, width * 0.08);
  const padY = Math.max(44, height * 0.14);
  const usableW = Math.max(120, width - padX * 2);
  const usableH = Math.max(100, height - padY * 2);

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    let x = padX + t * usableW + (rand() - 0.5) * (usableW / count) * 1.4;
    let y = padY + rand() * usableH;

    if (i === 0) {
      x = padX + usableW * 0.03;
      y = padY + usableH * 0.52;
    } else if (i === count - 1) {
      x = padX + usableW * 0.94;
      y = padY + usableH * 0.46;
    }

    x = Math.min(width - padX * 0.6, Math.max(padX * 0.6, x));
    y = Math.min(height - padY * 0.6, Math.max(padY * 0.6, y));

    nodes.push({
      id: i,
      x,
      y,
      vx: (rand() - 0.5) * 0.14,
      vy: (rand() - 0.5) * 0.14,
      label: NODE_LABELS[i] ?? `v${i}`,
    });
  }

  const edgeSet = new Set<string>();
  const edges: GraphEdge[] = [];

  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    if (!a) continue;
    const neighbors = nodes
      .map((b) => ({
        id: b.id,
        dist: Math.hypot(a.x - b.x, a.y - b.y),
      }))
      .filter((n) => n.id !== a.id)
      .sort((p, q) => p.dist - q.dist)
      .slice(0, 3);

    for (const n of neighbors) {
      const lo = Math.min(a.id, n.id);
      const hi = Math.max(a.id, n.id);
      const key = `${lo}-${hi}`;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        const weight = Math.max(1, Math.round(n.dist / 28));
        edges.push({ from: lo, to: hi, weight });
      }
    }
  }

  return { nodes, edges };
}

function runDijkstra(
  nodes: GraphNode[],
  edges: GraphEdge[],
  source: number,
  target: number,
): DijkstraTrace {
  const n = nodes.length;
  const adj: Array<Array<{ to: number; weight: number }>> = Array.from({ length: n }, () => []);
  for (const e of edges) {
    adj[e.from]?.push({ to: e.to, weight: e.weight });
    adj[e.to]?.push({ to: e.from, weight: e.weight });
  }

  const dist = new Array<number>(n).fill(Number.POSITIVE_INFINITY);
  const prev = new Array<number>(n).fill(-1);
  const visited = new Array<boolean>(n).fill(false);
  const relaxedOrder: Array<[number, number]> = [];

  dist[source] = 0;

  for (let step = 0; step < n; step++) {
    let u = -1;
    let best = Number.POSITIVE_INFINITY;
    for (let i = 0; i < n; i++) {
      const d = dist[i] ?? Number.POSITIVE_INFINITY;
      if (!visited[i] && d < best) {
        best = d;
        u = i;
      }
    }
    if (u === -1 || best === Number.POSITIVE_INFINITY) break;
    visited[u] = true;

    const neighbors = adj[u] ?? [];
    for (const { to, weight } of neighbors) {
      if (visited[to]) continue;
      const alt = best + weight;
      const currentDist = dist[to] ?? Number.POSITIVE_INFINITY;
      if (alt < currentDist) {
        dist[to] = alt;
        prev[to] = u;
        relaxedOrder.push([u, to]);
      }
    }
  }

  const shortestPath: number[] = [];
  let cur = target;
  while (cur !== -1) {
    shortestPath.push(cur);
    if (cur === source) break;
    cur = prev[cur] ?? -1;
  }
  shortestPath.reverse();

  const totalCost = Number.isFinite(dist[target]) ? (dist[target] ?? 0) : 0;
  return {
    source,
    target,
    relaxedOrder,
    shortestPath: shortestPath[0] === source ? shortestPath : [source],
    totalCost,
  };
}

function buildTspTour(nodes: GraphNode[]): number[] {
  if (nodes.length === 0) return [];
  const visited = new Set<number>([0]);
  const tour: number[] = [0];
  let current = 0;

  while (visited.size < nodes.length) {
    const a = nodes[current];
    if (!a) break;
    let nextId = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const b of nodes) {
      if (visited.has(b.id)) continue;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < bestDist) {
        bestDist = d;
        nextId = b.id;
      }
    }
    if (nextId === -1) break;
    visited.add(nextId);
    tour.push(nextId);
    current = nextId;
  }
  tour.push(0);
  return tour;
}

function buildBstOverlay(width: number, height: number): BstNode[] {
  const originX = width * 0.78;
  const originY = Math.max(54, height * 0.16);
  const spreadX = Math.min(92, width * 0.09);
  const stepY = Math.min(48, height * 0.12);

  return [
    { key: 42, x: originX, y: originY, parentIdx: null },
    { key: 23, x: originX - spreadX, y: originY + stepY, parentIdx: 0 },
    { key: 67, x: originX + spreadX, y: originY + stepY, parentIdx: 0 },
    { key: 11, x: originX - spreadX * 1.5, y: originY + stepY * 2, parentIdx: 1 },
    { key: 31, x: originX - spreadX * 0.5, y: originY + stepY * 2, parentIdx: 1 },
    { key: 53, x: originX + spreadX * 0.5, y: originY + stepY * 2, parentIdx: 2 },
    { key: 89, x: originX + spreadX * 1.5, y: originY + stepY * 2, parentIdx: 2 },
  ];
}

const BST_INORDER_INDICES = [3, 1, 4, 0, 5, 2, 6];

export const ScifiCanvas = ({
  className = "",
  variant = "hero",
  mode = "auto",
  showTelemetry = true,
}: ScifiCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryState>({
    activeAlgo: "DIJKSTRA",
    nodes: 18,
    edges: 34,
    optimalCost: 24,
    bstKey: 42,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mediaQuery =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    let reducedMotion = mediaQuery?.matches ?? false;

    let width = container.clientWidth || 960;
    let height = container.clientHeight || (variant === "banner" ? 220 : 540);
    const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);

    const nodeCount = variant === "banner" ? 12 : 18;
    let graph = buildGraph(width, height, nodeCount);
    let trace = runDijkstra(graph.nodes, graph.edges, 0, graph.nodes.length - 1);
    let tspTour = buildTspTour(graph.nodes);
    let bstNodes = buildBstOverlay(width, height);

    const syncSize = () => {
      width = container.clientWidth || 960;
      height = container.clientHeight || (variant === "banner" ? 220 : 540);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      graph = buildGraph(width, height, nodeCount);
      trace = runDijkstra(graph.nodes, graph.edges, 0, graph.nodes.length - 1);
      tspTour = buildTspTour(graph.nodes);
      bstNodes = buildBstOverlay(width, height);

      setTelemetry((prev) => ({
        ...prev,
        nodes: graph.nodes.length,
        edges: graph.edges.length,
        optimalCost: trace.totalCost,
      }));
    };

    syncSize();

    let rafId = 0;
    let startTime = performance.now();
    let lastTelemetryTick = 0;

    const drawFrame = (now: number, isStatic: boolean) => {
      const elapsed = isStatic ? 4.2 : (now - startTime) / 1000;

      // Determine active algorithm visual emphasis
      const cycleIndex = Math.floor(elapsed / 7) % 3;
      const effectiveMode: "dijkstra" | "bst" | "tsp" =
        mode === "auto" ? (cycleIndex === 0 ? "dijkstra" : cycleIndex === 1 ? "bst" : "tsp") : mode;

      // 1. Deep obsidian base + ambient radial glows
      ctx.fillStyle = COLORS.obsidian;
      ctx.fillRect(0, 0, width, height);

      const cyanGlow = ctx.createRadialGradient(
        width * 0.22,
        height * 0.35,
        12,
        width * 0.22,
        height * 0.35,
        Math.max(width, height) * 0.55,
      );
      cyanGlow.addColorStop(0, "rgba(0, 229, 255, 0.09)");
      cyanGlow.addColorStop(1, "rgba(7, 11, 20, 0)");
      ctx.fillStyle = cyanGlow;
      ctx.fillRect(0, 0, width, height);

      const violetGlow = ctx.createRadialGradient(
        width * 0.78,
        height * 0.3,
        12,
        width * 0.78,
        height * 0.3,
        Math.max(width, height) * 0.5,
      );
      violetGlow.addColorStop(0, "rgba(139, 92, 246, 0.11)");
      violetGlow.addColorStop(1, "rgba(7, 11, 20, 0)");
      ctx.fillStyle = violetGlow;
      ctx.fillRect(0, 0, width, height);

      // 2. Subtle sci-fi coordinate grid
      ctx.strokeStyle = COLORS.gridLine;
      ctx.lineWidth = 1;
      const gridStep = 48;
      ctx.beginPath();
      for (let gx = 0; gx < width; gx += gridStep) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = 0; gy < height; gy += gridStep) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      // Subtle organic node drift when animated
      if (!isStatic) {
        for (let i = 1; i < graph.nodes.length - 1; i++) {
          const node = graph.nodes[i];
          if (!node) continue;
          node.x += Math.sin(elapsed * 0.45 + i) * 0.08;
          node.y += Math.cos(elapsed * 0.38 + i * 1.3) * 0.08;
        }
      }

      // 3. Base weighted graph edges
      ctx.lineWidth = 1;
      ctx.strokeStyle = COLORS.slateMuted;
      for (const edge of graph.edges) {
        const a = graph.nodes[edge.from];
        const b = graph.nodes[edge.to];
        if (!a || !b) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // 4. Dijkstra relaxation wave (neural violet)
      const relaxCount = isStatic
        ? trace.relaxedOrder.length
        : Math.floor((elapsed * 3.4) % (trace.relaxedOrder.length + 6));
      const visibleRelax = Math.min(trace.relaxedOrder.length, relaxCount);

      for (let i = 0; i < visibleRelax; i++) {
        const pair = trace.relaxedOrder[i];
        if (!pair) continue;
        const a = graph.nodes[pair[0]];
        const b = graph.nodes[pair[1]];
        if (!a || !b) continue;

        const freshness = isStatic ? 0.35 : Math.max(0.18, 1 - (visibleRelax - i) / 8);
        ctx.strokeStyle = `rgba(139, 92, 246, ${freshness * (effectiveMode === "dijkstra" ? 0.72 : 0.35)})`;
        ctx.lineWidth = freshness > 0.7 ? 1.8 : 1.15;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // 5. TSP tour overlay when in TSP mode
      if (effectiveMode === "tsp" && tspTour.length > 2) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = isStatic ? 0 : -elapsed * 22;
        ctx.strokeStyle = "rgba(139, 92, 246, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < tspTour.length; i++) {
          const node = graph.nodes[tspTour[i] ?? 0];
          if (!node) continue;
          if (i === 0) ctx.moveTo(node.x, node.y);
          else ctx.lineTo(node.x, node.y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 6. Optimal Dijkstra shortest path (electric cyan) + traveling pulse packet
      if (trace.shortestPath.length > 1) {
        ctx.save();
        ctx.strokeStyle =
          effectiveMode === "dijkstra" ? "rgba(0, 229, 255, 0.85)" : "rgba(0, 229, 255, 0.45)";
        ctx.lineWidth = effectiveMode === "dijkstra" ? 2.4 : 1.5;
        ctx.shadowColor = COLORS.cyan;
        ctx.shadowBlur = effectiveMode === "dijkstra" ? 12 : 4;
        ctx.beginPath();
        for (let i = 0; i < trace.shortestPath.length; i++) {
          const node = graph.nodes[trace.shortestPath[i] ?? 0];
          if (!node) continue;
          if (i === 0) ctx.moveTo(node.x, node.y);
          else ctx.lineTo(node.x, node.y);
        }
        ctx.stroke();
        ctx.restore();

        // Moving packet along shortest path
        if (!isStatic) {
          const segCount = trace.shortestPath.length - 1;
          const progress = (elapsed * 0.55) % segCount;
          const segIdx = Math.floor(progress);
          const localT = progress - segIdx;
          const u = graph.nodes[trace.shortestPath[segIdx] ?? 0];
          const v = graph.nodes[trace.shortestPath[segIdx + 1] ?? 0];
          if (u && v) {
            const px = u.x + (v.x - u.x) * localT;
            const py = u.y + (v.y - u.y) * localT;
            ctx.save();
            ctx.fillStyle = "#FFFFFF";
            ctx.shadowColor = COLORS.cyan;
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(px, py, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // 7. Graph nodes
      const shortestSet = new Set(trace.shortestPath);
      ctx.font = '500 10px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
      for (const node of graph.nodes) {
        const isTerminal = node.id === trace.source || node.id === trace.target;
        const onPath = shortestSet.has(node.id);
        const radius = isTerminal ? 5.2 : onPath ? 3.8 : 2.6;

        ctx.save();
        if (isTerminal || onPath) {
          ctx.shadowColor = isTerminal ? COLORS.cyan : COLORS.violet;
          ctx.shadowBlur = isTerminal ? 12 : 6;
        }
        ctx.fillStyle = isTerminal ? COLORS.cyan : onPath ? "#E0F7FF" : "rgba(148, 163, 184, 0.55)";
        ctx.beginPath();
        ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (isTerminal) {
          ctx.fillStyle = "rgba(0, 229, 255, 0.9)";
          ctx.fillText(node.label, node.x + 8, node.y - 6);
        }
      }

      // 8. Subtle BST node pulse overlay (phosphor emerald)
      if (width >= 640 && variant !== "banner") {
        const activeStep = isStatic ? 3 : Math.floor(elapsed * 1.4) % BST_INORDER_INDICES.length;
        const activeBstIdx = BST_INORDER_INDICES[activeStep] ?? 0;
        const bstAlpha = effectiveMode === "bst" ? 0.9 : 0.42;

        // BST edges
        for (const node of bstNodes) {
          if (node.parentIdx === null) continue;
          const parent = bstNodes[node.parentIdx];
          if (!parent) continue;
          ctx.strokeStyle = `rgba(16, 185, 129, ${bstAlpha * 0.45})`;
          ctx.lineWidth = effectiveMode === "bst" ? 1.4 : 1;
          ctx.beginPath();
          ctx.moveTo(parent.x, parent.y);
          ctx.lineTo(node.x, node.y);
          ctx.stroke();
        }

        // BST nodes + active traversal pulse
        for (let i = 0; i < bstNodes.length; i++) {
          const node = bstNodes[i];
          if (!node) continue;
          const isActive = i === activeBstIdx;

          if (isActive) {
            const pulseRadius = isStatic ? 14 : 11 + Math.sin(elapsed * 6) * 3.5;
            ctx.strokeStyle = `rgba(16, 185, 129, ${bstAlpha * 0.65})`;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(node.x, node.y, pulseRadius, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.save();
          ctx.fillStyle = isActive ? COLORS.emerald : `rgba(16, 185, 129, ${bstAlpha * 0.35})`;
          ctx.strokeStyle = `rgba(16, 185, 129, ${bstAlpha * 0.85})`;
          ctx.lineWidth = 1;
          if (isActive) {
            ctx.shadowColor = COLORS.emerald;
            ctx.shadowBlur = 12;
          }
          ctx.beginPath();
          ctx.arc(node.x, node.y, isActive ? 5 : 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = isActive
            ? `rgba(16, 185, 129, ${Math.min(1, bstAlpha + 0.1)})`
            : `rgba(148, 163, 184, ${bstAlpha * 0.7})`;
          ctx.fillText(String(node.key), node.x + 7, node.y + 3);
        }

        if (!isStatic && now - lastTelemetryTick > 500) {
          lastTelemetryTick = now;
          const activeKey = bstNodes[activeBstIdx]?.key ?? 42;
          const activeAlgo: TelemetryState["activeAlgo"] =
            effectiveMode === "dijkstra"
              ? "DIJKSTRA"
              : effectiveMode === "bst"
                ? "BST_TRAVERSAL"
                : "TSP_2OPT";
          setTelemetry((prev) =>
            prev.activeAlgo === activeAlgo && prev.bstKey === activeKey
              ? prev
              : {
                  ...prev,
                  activeAlgo,
                  bstKey: activeKey,
                },
          );
        }
      }
    };

    const tick = (now: number) => {
      drawFrame(now, false);
      rafId = window.requestAnimationFrame(tick);
    };

    const startOrRenderStatic = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      startTime = performance.now();
      if (reducedMotion) {
        drawFrame(startTime, true);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    startOrRenderStatic();

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      startOrRenderStatic();
    };
    mediaQuery?.addEventListener?.("change", handleMotionChange);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        syncSize();
        if (reducedMotion) {
          drawFrame(performance.now(), true);
        }
      });
      resizeObserver.observe(container);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      mediaQuery?.removeEventListener?.("change", handleMotionChange);
      resizeObserver?.disconnect();
    };
  }, [variant, mode]);

  const heightClass =
    variant === "fullscreen"
      ? "fixed inset-0 -z-10"
      : variant === "banner"
        ? "h-44 sm:h-52 w-full"
        : "absolute inset-0 w-full h-full";

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden bg-[#070B14] ${heightClass} ${className}`}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#070B14]/35 via-transparent to-[#070B14]" />

      {showTelemetry && (
        <div className="hidden sm:flex items-center gap-3 absolute bottom-3 right-4 px-2.5 py-1 rounded border border-[#00E5FF]/20 bg-[#070B14]/75 backdrop-blur-sm font-mono text-[10px] tracking-wider text-slate-400">
          <span className="inline-flex items-center gap-1.5 text-[#00E5FF]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
            {telemetry.activeAlgo}
          </span>
          <span className="text-slate-600">|</span>
          <span>
            |V|={telemetry.nodes} |E|={telemetry.edges}
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-[#8B5CF6]">d*(S,T)={telemetry.optimalCost}</span>
          <span className="text-slate-600">|</span>
          <span className="text-[#10B981]">BST:{telemetry.bstKey}</span>
        </div>
      )}
    </div>
  );
};
