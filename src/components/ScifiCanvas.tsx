import { useEffect, useMemo, useRef, useState } from "react";

export interface ScifiCanvasProps {
  nodes: string[];
  className?: string;
}

interface MeshNode {
  id: number;
  label: string;
  shortLabel: string;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  phase: number;
  pulse: number;
  accent: string;
}

interface MeshEdge {
  id: number;
  from: number;
  to: number;
  degraded: boolean;
  recoveredAt: number;
}

interface Packet {
  path: number[];
  segIdx: number;
  t: number;
  speed: number;
  color: string;
  isProbe: boolean;
  rerouted: boolean;
}

interface MeshTelemetry {
  nodeCount: number;
  linkCount: number;
  reroutes: number;
  degraded: boolean;
}

const DEFAULT_RELAYS = ["gw-01", "bus-a", "mesh-b", "core-01", "edge-01", "sync-02"];

const ACCENTS = ["#00E5FF", "#8B5CF6", "#10B981"];

function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function compactLabel(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (cleaned.length <= 20) return cleaned;
  return `${cleaned.slice(0, 18)}…`;
}

function normalizeNodeLabels(rawNodes: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const item of rawNodes) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(trimmed);
  }
  return unique.length > 0 ? unique : DEFAULT_RELAYS;
}

function buildTopology(
  labels: string[],
  width: number,
  height: number,
  isCompact: boolean,
): { nodes: MeshNode[]; edges: MeshEdge[] } {
  const maxNodes = isCompact ? 6 : 12;
  const activeLabels = labels.slice(0, maxNodes);
  const seed = hashString(activeLabels.join("|") || "muja-os");
  const rand = seededRandom(seed);

  const nodes: MeshNode[] = [];
  const padX = Math.max(54, width * 0.08);
  const padY = Math.max(48, height * 0.14);
  const usableW = Math.max(120, width - padX * 2);
  const usableH = Math.max(100, height - padY * 2);

  // Place nodes along a balanced dual-ring/layered mesh so labels breathe
  const total = activeLabels.length;
  for (let i = 0; i < total; i++) {
    const label = activeLabels[i] ?? `svc-${i}`;
    const angle = (i / Math.max(1, total)) * Math.PI * 2 - Math.PI * 0.35;
    const ringFactor = i % 2 === 0 ? 0.43 : 0.27;
    const jitterX = (rand() - 0.5) * 0.08;
    const jitterY = (rand() - 0.5) * 0.1;

    const nx = Math.min(
      width - padX * 0.7,
      Math.max(padX * 0.7, width * 0.52 + Math.cos(angle) * usableW * (ringFactor + jitterX)),
    );
    const ny = Math.min(
      height - padY * 0.65,
      Math.max(padY * 0.65, height * 0.48 + Math.sin(angle) * usableH * (ringFactor + jitterY)),
    );

    nodes.push({
      id: i,
      label,
      shortLabel: compactLabel(label),
      baseX: nx,
      baseY: ny,
      x: nx,
      y: ny,
      phase: rand() * Math.PI * 2,
      pulse: 0,
      accent: ACCENTS[i % ACCENTS.length] ?? "#00E5FF",
    });
  }

  // Build resilient mesh: each node links to 2-3 nearest neighbors + 1 ring chord
  const edgeSet = new Set<string>();
  const edges: MeshEdge[] = [];

  const addEdge = (a: number, b: number) => {
    if (a === b) return;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const key = `${lo}:${hi}`;
    if (edgeSet.has(key)) return;
    edgeSet.add(key);
    edges.push({
      id: edges.length,
      from: lo,
      to: hi,
      degraded: false,
      recoveredAt: -10,
    });
  };

  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    if (!a) continue;
    const nearest = nodes
      .map((b) => ({ id: b.id, dist: Math.hypot(a.baseX - b.baseX, a.baseY - b.baseY) }))
      .filter((entry) => entry.id !== a.id)
      .sort((p, q) => p.dist - q.dist)
      .slice(0, isCompact ? 2 : 3);

    for (const neighbor of nearest) {
      addEdge(a.id, neighbor.id);
    }

    if (nodes.length >= 4 && i % 2 === 0) {
      addEdge(i, (i + Math.floor(nodes.length / 2)) % nodes.length);
    }
  }

  return { nodes, edges };
}

function findRoute(nodeCount: number, edges: MeshEdge[], start: number, goal: number): number[] {
  if (start === goal || nodeCount === 0) return [start];

  const adj: number[][] = Array.from({ length: nodeCount }, () => []);
  for (const edge of edges) {
    if (edge.degraded) continue;
    adj[edge.from]?.push(edge.to);
    adj[edge.to]?.push(edge.from);
  }

  const visited = new Uint8Array(nodeCount);
  const prev = new Int32Array(nodeCount).fill(-1);
  const queue: number[] = [start];
  visited[start] = 1;

  let head = 0;
  while (head < queue.length) {
    const u = queue[head++];
    if (u === undefined) break;
    if (u === goal) break;
    const neighbors = adj[u] ?? [];
    for (const v of neighbors) {
      if (visited[v]) continue;
      visited[v] = 1;
      prev[v] = u;
      queue.push(v);
    }
  }

  if (!visited[goal]) return [];

  const path: number[] = [];
  let cur = goal;
  while (cur !== -1) {
    path.push(cur);
    if (cur === start) break;
    cur = prev[cur] ?? -1;
  }
  path.reverse();
  return path[0] === start ? path : [];
}

function spawnPacket(
  nodeCount: number,
  edges: MeshEdge[],
  rand: () => number,
  forceProbe = false,
): Packet | null {
  if (nodeCount < 2) return null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const start = Math.floor(rand() * nodeCount);
    let goal = Math.floor(rand() * nodeCount);
    if (goal === start) goal = (start + 1) % nodeCount;
    const path = findRoute(nodeCount, edges, start, goal);
    if (path.length >= 2) {
      const isProbe = forceProbe || rand() < 0.28;
      return {
        path,
        segIdx: 0,
        t: 0,
        speed: isProbe ? 0.55 + rand() * 0.25 : 0.72 + rand() * 0.42,
        color: isProbe ? "#10B981" : rand() < 0.6 ? "#00E5FF" : "#8B5CF6",
        isProbe,
        rerouted: false,
      };
    }
  }
  return null;
}

function paintStaticBackground(
  target: HTMLCanvasElement,
  width: number,
  height: number,
  dpr: number,
  isCompact: boolean,
): boolean {
  target.width = Math.floor(width * dpr);
  target.height = Math.floor(height * dpr);
  const bgCtx = target.getContext("2d");
  if (!bgCtx) return false;

  bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Obsidian base + atmospheric radial gradients
  bgCtx.fillStyle = "#070B14";
  bgCtx.fillRect(0, 0, width, height);

  const cyanGlow = bgCtx.createRadialGradient(
    width * 0.25,
    height * 0.36,
    12,
    width * 0.25,
    height * 0.36,
    Math.max(width, height) * 0.56,
  );
  cyanGlow.addColorStop(0, "rgba(0, 229, 255, 0.085)");
  cyanGlow.addColorStop(1, "rgba(7, 11, 20, 0)");
  bgCtx.fillStyle = cyanGlow;
  bgCtx.fillRect(0, 0, width, height);

  const violetGlow = bgCtx.createRadialGradient(
    width * 0.78,
    height * 0.32,
    12,
    width * 0.78,
    height * 0.32,
    Math.max(width, height) * 0.5,
  );
  violetGlow.addColorStop(0, "rgba(139, 92, 246, 0.095)");
  violetGlow.addColorStop(1, "rgba(7, 11, 20, 0)");
  bgCtx.fillStyle = violetGlow;
  bgCtx.fillRect(0, 0, width, height);

  // Subtle dot-matrix telemetry grid
  const gridStep = isCompact ? 44 : 38;
  bgCtx.fillStyle = "rgba(0, 229, 255, 0.08)";
  for (let gx = gridStep / 2; gx < width; gx += gridStep) {
    for (let gy = gridStep / 2; gy < height; gy += gridStep) {
      bgCtx.fillRect(gx, gy, 1, 1);
    }
  }

  return true;
}

function hexToHalo(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(0, 229, 255, ${alpha})`;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const ScifiCanvas = ({ nodes, className = "" }: ScifiCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const labelsKey = useMemo(() => normalizeNodeLabels(nodes).join("\u0000"), [nodes]);
  const normalizedLabels = useMemo(() => labelsKey.split("\u0000"), [labelsKey]);

  const [telemetry, setTelemetry] = useState<MeshTelemetry>(() => ({
    nodeCount: Math.min(normalizedLabels.length, 12),
    linkCount: 0,
    reroutes: 0,
    degraded: false,
  }));
  const [isReducedMotion, setIsReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mq =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;

    let reducedMotion = mq?.matches ?? false;
    setIsReducedMotion(reducedMotion);
    let inView = true;
    let docVisible = typeof document === "undefined" ? true : document.visibilityState !== "hidden";

    const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
    let width = 0;
    let height = 0;
    let isCompact = false;

    const bgCanvas = document.createElement("canvas");
    let hasCachedBg = false;

    const rand = seededRandom(hashString(labelsKey || "muja-control-plane"));
    let topology = { nodes: [] as MeshNode[], edges: [] as MeshEdge[] };
    let packets: Packet[] = [];
    let degradedEdgeId = -1;
    let nextFailoverAt = 3.2;
    let recoverAt = -1;
    let rerouteCount = 0;

    const seedPackets = () => {
      packets = [];
      const targetCount = isCompact ? 4 : 9;
      for (let i = 0; i < targetCount; i++) {
        const pkt = spawnPacket(topology.nodes.length, topology.edges, rand, i % 3 === 0);
        if (pkt) {
          pkt.t = rand() * 0.65;
          packets.push(pkt);
        }
      }
    };

    const syncSize = () => {
      const nextW = container.clientWidth || 960;
      const nextH = container.clientHeight || 520;
      if (nextW === width && nextH === height) {
        return;
      }

      width = nextW;
      height = nextH;
      isCompact = width < 640;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      hasCachedBg = paintStaticBackground(bgCanvas, width, height, dpr, isCompact);

      topology = buildTopology(normalizedLabels, width, height, isCompact);
      degradedEdgeId = -1;
      seedPackets();

      setTelemetry({
        nodeCount: topology.nodes.length,
        linkCount: topology.edges.length,
        reroutes: rerouteCount,
        degraded: false,
      });
    };

    syncSize();

    let rafId = 0;
    const startTime = performance.now();
    let lastFrameTime = startTime;

    const rerouteAroundEdge = (badEdge: MeshEdge) => {
      for (const pkt of packets) {
        const u = pkt.path[pkt.segIdx];
        const v = pkt.path[pkt.segIdx + 1];
        const hitsBad =
          (u === badEdge.from && v === badEdge.to) || (u === badEdge.to && v === badEdge.from);
        if (!hitsBad && !pkt.path.includes(badEdge.from)) continue;
        const goal = pkt.path[pkt.path.length - 1];
        if (u === undefined || goal === undefined) continue;
        const alt = findRoute(topology.nodes.length, topology.edges, u, goal);
        if (alt.length >= 2) {
          pkt.path = alt;
          pkt.segIdx = 0;
          pkt.t = 0;
          pkt.rerouted = true;
          pkt.color = "#F59E0B";
          rerouteCount += 1;
        }
      }
    };

    const drawFrame = (now: number, isStatic: boolean) => {
      const elapsed = isStatic ? 2.4 : (now - startTime) / 1000;
      const dt = isStatic ? 0 : Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      // 1. Blit cached obsidian background + gradients + dot-matrix grid
      if (hasCachedBg && typeof ctx.drawImage === "function") {
        ctx.drawImage(bgCanvas, 0, 0, width, height);
      } else {
        ctx.fillStyle = "#070B14";
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Organic node drift + decay pulse rings
      for (const node of topology.nodes) {
        if (!isStatic) {
          node.x = node.baseX + Math.sin(elapsed * 0.42 + node.phase) * 7;
          node.y = node.baseY + Math.cos(elapsed * 0.36 + node.phase * 1.2) * 5;
          node.pulse = Math.max(0, node.pulse - dt * 1.4);
        } else {
          node.x = node.baseX;
          node.y = node.baseY;
          node.pulse = node.id % 3 === 0 ? 0.5 : 0;
        }
      }

      // 3. Scheduled link failover & recovery
      if (!isStatic && topology.edges.length > 3) {
        if (degradedEdgeId === -1 && elapsed >= nextFailoverAt) {
          const candidateIdx = Math.floor(rand() * topology.edges.length);
          const candidate = topology.edges[candidateIdx];
          if (candidate) {
            candidate.degraded = true;
            degradedEdgeId = candidate.id;
            recoverAt = elapsed + 2.8;
            rerouteAroundEdge(candidate);
            setTelemetry({
              nodeCount: topology.nodes.length,
              linkCount: topology.edges.length,
              reroutes: rerouteCount,
              degraded: true,
            });
          }
        } else if (degradedEdgeId !== -1 && elapsed >= recoverAt) {
          const edge = topology.edges[degradedEdgeId];
          if (edge) {
            edge.degraded = false;
            edge.recoveredAt = elapsed;
          }
          degradedEdgeId = -1;
          nextFailoverAt = elapsed + 4.4 + rand() * 2.2;
          setTelemetry({
            nodeCount: topology.nodes.length,
            linkCount: topology.edges.length,
            reroutes: rerouteCount,
            degraded: false,
          });
        }
      }

      // 4. Render mesh links
      for (const edge of topology.edges) {
        const a = topology.nodes[edge.from];
        const b = topology.nodes[edge.to];
        if (!a || !b) continue;

        const justRecovered = !isStatic && elapsed - edge.recoveredAt < 1.2;

        ctx.save();
        if (edge.degraded) {
          ctx.strokeStyle = "rgba(245, 158, 11, 0.55)";
          ctx.lineWidth = 1.4;
          ctx.setLineDash([5, 5]);
          ctx.lineDashOffset = isStatic ? 0 : -elapsed * 20;
        } else if (justRecovered) {
          ctx.strokeStyle = "rgba(16, 185, 129, 0.65)";
          ctx.lineWidth = 1.5;
        } else {
          ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
          ctx.lineWidth = 1;
        }

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Update & draw routing packets + probe pulses (low-alpha halo, zero shadowBlur)
      for (let i = 0; i < packets.length; i++) {
        const pkt = packets[i];
        if (!pkt) continue;

        if (!isStatic) {
          pkt.t += dt * pkt.speed;
          if (pkt.t >= 1) {
            pkt.t -= 1;
            pkt.segIdx += 1;
            const arrivedId = pkt.path[pkt.segIdx];
            if (arrivedId !== undefined) {
              const arrivedNode = topology.nodes[arrivedId];
              if (arrivedNode) {
                arrivedNode.pulse = pkt.isProbe ? 1 : 0.65;
              }
            }
            if (pkt.segIdx >= pkt.path.length - 1) {
              const fresh = spawnPacket(topology.nodes.length, topology.edges, rand, pkt.isProbe);
              if (fresh) packets[i] = fresh;
              continue;
            }
          }
        }

        const uId = pkt.path[pkt.segIdx];
        const vId = pkt.path[pkt.segIdx + 1];
        if (uId === undefined || vId === undefined) continue;
        const u = topology.nodes[uId];
        const v = topology.nodes[vId];
        if (!u || !v) continue;

        const tPos = isStatic ? 0.35 + ((i * 0.17) % 0.5) : pkt.t;
        const px = u.x + (v.x - u.x) * tPos;
        const py = u.y + (v.y - u.y) * tPos;
        const tailT = Math.max(0, tPos - 0.18);
        const tx = u.x + (v.x - u.x) * tailT;
        const ty = u.y + (v.y - u.y) * tailT;

        // Fading packet trail
        const trail = ctx.createLinearGradient(tx, ty, px, py);
        trail.addColorStop(0, "rgba(0,0,0,0)");
        trail.addColorStop(1, pkt.color);
        ctx.strokeStyle = trail;
        ctx.lineWidth = pkt.rerouted ? 2.2 : 1.7;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(px, py);
        ctx.stroke();

        // Low-alpha ambient halo instead of expensive shadowBlur
        ctx.fillStyle = hexToHalo(pkt.color, pkt.isProbe ? 0.24 : 0.19);
        ctx.beginPath();
        ctx.arc(px, py, pkt.isProbe ? 8.5 : 7, 0, Math.PI * 2);
        ctx.fill();

        // Crisp packet head glyph
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        if (pkt.isProbe) {
          ctx.moveTo(px, py - 3.6);
          ctx.lineTo(px + 3.6, py);
          ctx.lineTo(px, py + 3.6);
          ctx.lineTo(px - 3.6, py);
          ctx.closePath();
        } else {
          ctx.arc(px, py, pkt.rerouted ? 3 : 2.5, 0, Math.PI * 2);
        }
        ctx.fill();
      }

      // 6. Draw control-plane service nodes & labels
      ctx.font = isCompact
        ? '500 9.5px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace'
        : '500 10.5px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
      ctx.textBaseline = "middle";

      for (const node of topology.nodes) {
        if (node.pulse > 0.02) {
          const ringR = 8 + (1 - node.pulse) * 18;
          ctx.strokeStyle = `rgba(0, 229, 255, ${node.pulse * 0.5})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(node.x, node.y, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Outer ring
        ctx.fillStyle = "rgba(7, 11, 20, 0.9)";
        ctx.strokeStyle = node.accent;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(node.x, node.y, isCompact ? 4.4 : 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Core dot
        ctx.fillStyle = node.accent;
        ctx.beginPath();
        ctx.arc(node.x, node.y, 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Node label pill
        const text = node.shortLabel;
        const labelX = node.x + (node.x > width * 0.72 ? -10 : 10);
        const textAlign = node.x > width * 0.72 ? "right" : "left";
        ctx.textAlign = textAlign;
        ctx.fillStyle = "rgba(226, 232, 240, 0.62)";
        ctx.fillText(text, labelX, node.y);
      }
      ctx.textAlign = "left";
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      if (reducedMotion || !inView || !docVisible) {
        stopLoop();
        return;
      }
      drawFrame(now, false);
      rafId = window.requestAnimationFrame(tick);
    };

    const syncLoopState = () => {
      stopLoop();
      if (reducedMotion) {
        drawFrame(performance.now(), true);
        return;
      }
      if (inView && docVisible) {
        lastFrameTime = performance.now();
        drawFrame(lastFrameTime, false);
        rafId = window.requestAnimationFrame(tick);
      }
    };

    syncLoopState();

    const onMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      setIsReducedMotion(reducedMotion);
      syncLoopState();
    };
    mq?.addEventListener?.("change", onMotionChange);

    const onVisibilityChange = () => {
      docVisible = document.visibilityState !== "hidden";
      syncLoopState();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            inView = entry.isIntersecting;
          }
          syncLoopState();
        },
        { threshold: 0.01 },
      );
      intersectionObserver.observe(container);
    }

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
      stopLoop();
      mq?.removeEventListener?.("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      intersectionObserver?.disconnect();
      resizeObserver?.disconnect();
    };
  }, [labelsKey, normalizedLabels]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      data-component="control-plane-canvas"
      data-nodes={normalizedLabels.join(",")}
      data-reduced-motion={isReducedMotion ? "true" : "false"}
      className={`pointer-events-none absolute inset-0 h-full w-full select-none overflow-hidden bg-[#070B14] ${className}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#070B14]/35 via-transparent to-[#070B14]" />

      <div className="absolute bottom-3 right-4 hidden items-center gap-3 rounded border border-[#00E5FF]/20 bg-[#070B14]/75 px-2.5 py-1 font-mono text-[10px] tracking-wider text-slate-400 backdrop-blur-sm sm:flex">
        <span className="inline-flex items-center gap-1.5 text-[#00E5FF]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              telemetry.degraded
                ? "bg-[#F59E0B]"
                : isReducedMotion
                  ? "bg-[#10B981]"
                  : "bg-[#10B981] fx-pulse-dot"
            }`}
          />
          {telemetry.degraded ? "MESH.REROUTE" : "MESH.LIVE"}
        </span>
        <span className="text-slate-600">|</span>
        <span>SVC:{telemetry.nodeCount}</span>
        <span className="text-slate-600">|</span>
        <span>LINKS:{telemetry.linkCount}</span>
        <span className="text-slate-600">|</span>
        <span className={telemetry.reroutes > 0 ? "text-[#F59E0B]" : "text-[#10B981]"}>
          FAILOVER:{telemetry.reroutes}
        </span>
      </div>
    </div>
  );
};
