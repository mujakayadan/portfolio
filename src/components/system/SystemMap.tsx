import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useIsActiveViewport, usePrefersReducedMotion } from "../../lib/motion";
import { Scene } from "../Scene";
import {
  getSystemNode,
  REQUEST_TRACE_HOPS,
  SYSTEM_EDGES,
  SYSTEM_LAYERS,
  SYSTEM_NODES,
  type SystemDetailEntry,
  type SystemNodeId,
} from "./pipelineData";

const TRACE_STEP_MS = 1150;
const SVG_WIDTH = 1084;
const SVG_HEIGHT = 556;

function tagBadgeClasses(tag: SystemDetailEntry["tag"]): string {
  switch (tag) {
    case "GET":
      return "border-[#10B981]/40 bg-[#10B981]/10 text-[#34D399]";
    case "POST":
      return "border-[#00E5FF]/40 bg-[#00E5FF]/10 text-[#22D3EE]";
    case "CI":
      return "border-[#8B5CF6]/40 bg-[#8B5CF6]/10 text-[#C4B5FD]";
    case "PLANNED":
      return "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FCD34D]";
    case "FILE":
      return "border-slate-600/60 bg-slate-800/70 text-slate-300";
    default:
      return "border-slate-700 bg-slate-900/70 text-slate-300";
  }
}

export function SystemMap() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pathRefs = useRef<Map<string, SVGPathElement>>(new Map());
  const packetRef = useRef<SVGGElement | null>(null);

  const [paused, pause] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<SystemNodeId>("yarba-api");
  const [isTracing, setIsTracing] = useState(false);
  const [traceHopIndex, setTraceHopIndex] = useState<number>(-1);
  const [traceCompleted, setTraceCompleted] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const active = useIsActiveViewport(containerRef);
  const activeHop = traceHopIndex >= 0 ? (REQUEST_TRACE_HOPS[traceHopIndex] ?? null) : null;
  const animationsAllowed = !reducedMotion && active;

  useEffect(() => {
    if (!isTracing || !active) return;
    const timer = window.setTimeout(() => {
      const next = traceHopIndex + 1;
      if (next >= REQUEST_TRACE_HOPS.length) {
        setIsTracing(false);
        setTraceCompleted(true);
        setTraceHopIndex(REQUEST_TRACE_HOPS.length - 1);
        return;
      }
      const hop = REQUEST_TRACE_HOPS[next];
      if (hop) setSelectedId(hop.to);
      setTraceHopIndex(next);
    }, TRACE_STEP_MS);
    return () => window.clearTimeout(timer);
  }, [isTracing, traceHopIndex, active]);

  useEffect(() => {
    const packetEl = packetRef.current;
    if (!activeHop || !packetEl) return;

    const pathEl = pathRefs.current.get(activeHop.edgeId);
    if (!pathEl || typeof pathEl.getTotalLength !== "function") return;

    const totalLen = pathEl.getTotalLength();
    if (!Number.isFinite(totalLen) || totalLen <= 0) return;

    const placeAt = (ratio: number) => {
      const point = pathEl.getPointAtLength(Math.max(0, Math.min(1, ratio)) * totalLen);
      packetEl.setAttribute("transform", `translate(${point.x}, ${point.y})`);
    };

    if (!animationsAllowed || !isTracing) {
      placeAt(1);
      return;
    }

    let rafId = 0;
    const startedAt = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / TRACE_STEP_MS);
      const eased = 1 - (1 - progress) * (1 - progress);
      placeAt(eased);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    placeAt(0);
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeHop, animationsAllowed, isTracing]);

  const handleToggleTrace = useCallback(() => {
    if (isTracing) {
      setIsTracing(false);
      return;
    }
    if (traceHopIndex >= 0 && !traceCompleted) {
      setIsTracing(true);
      return;
    }
    setTraceCompleted(false);
    setTraceHopIndex(0);
    const firstHop = REQUEST_TRACE_HOPS[0];
    if (firstHop) setSelectedId(firstHop.to);
    setIsTracing(true);
  }, [isTracing, traceCompleted, traceHopIndex]);

  const handleResetTrace = useCallback(() => {
    setIsTracing(false);
    setTraceCompleted(false);
    setTraceHopIndex(-1);
    setSelectedId("yarba-api");
  }, []);

  const selectedNode = useMemo(() => getSystemNode(selectedId), [selectedId]);

  useEffect(() => {
    const view = viewport.current;
    if (!view || !activeHop || view.scrollWidth <= view.clientWidth) return;
    const node = getSystemNode(activeHop.to);
    view.scrollTo({
      left: ((node.x + node.width / 2) * view.scrollWidth) / SVG_WIDTH - view.clientWidth / 2,
      behavior: reducedMotion ? "instant" : "smooth",
    });
  }, [activeHop, reducedMotion]);
  const connectedNeighbors = useMemo(() => {
    const upstream = SYSTEM_EDGES.filter((edge) => edge.to === selectedId).map((edge) => ({
      node: getSystemNode(edge.from),
      label: edge.label,
    }));
    const downstream = SYSTEM_EDGES.filter((edge) => edge.from === selectedId).map((edge) => ({
      node: getSystemNode(edge.to),
      label: edge.label,
    }));
    return { upstream, downstream };
  }, [selectedId]);

  const completedHopIds = useMemo(() => {
    if (traceHopIndex < 0) return new Set<string>();
    return new Set(REQUEST_TRACE_HOPS.slice(0, traceHopIndex + 1).map((hop) => hop.edgeId));
  }, [traceHopIndex]);

  const traceLogHops = useMemo(() => {
    if (traceHopIndex < 0) return [];
    return REQUEST_TRACE_HOPS.slice(0, traceHopIndex + 1);
  }, [traceHopIndex]);

  return (
    <div ref={containerRef} className="space-y-6">
      <header className="chip">
        <Scene world="system" paused={paused} />
        <div>
          <p>MK / 01 &nbsp; + &nbsp; mujakayadan.com</p>
          <h1>System map</h1>
          <span>From source to edge</span>
        </div>
        <button type="button" className="freeze" onClick={() => pause(!paused)}>
          {paused ? "Play" : "Pause"} circuit
        </button>
      </header>
      {/* Control bar */}
      <div className="scifi-panel rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-0.5 text-[#34D399]">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full bg-[#10B981] ${
                  animationsAllowed ? "animate-pulse" : ""
                }`}
              />
              {isTracing
                ? `TRACING HOP ${traceHopIndex + 1}/${REQUEST_TRACE_HOPS.length}`
                : traceCompleted
                  ? "TRACE COMPLETE"
                  : traceHopIndex >= 0
                    ? "TRACE PAUSED"
                    : "SIMULATOR READY"}
            </span>
            <span className="rounded-full border border-slate-700/80 bg-slate-900/70 px-2.5 py-0.5 text-slate-400">
              {`${SYSTEM_NODES.length} NODES // ${SYSTEM_EDGES.length} LINKS`}
            </span>
            {reducedMotion && (
              <span className="rounded-full border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2.5 py-0.5 text-[#FCD34D]">
                REDUCED MOTION
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-400" role="status">
            {activeHop
              ? `${activeHop.protocol} / ${activeHop.title}`
              : "Select a node or follow a paper from a Git commit to your browser."}
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            className="step-hop"
            disabled={traceCompleted}
            onClick={() => {
              setIsTracing(false);
              const index = Math.min(traceHopIndex + 1, REQUEST_TRACE_HOPS.length - 1);
              setSelectedId(REQUEST_TRACE_HOPS[index].to);
              setTraceHopIndex(index);
              setTraceCompleted(index === REQUEST_TRACE_HOPS.length - 1);
            }}
          >
            Step +1
          </button>
          {(traceHopIndex >= 0 || traceCompleted) && (
            <button
              type="button"
              onClick={handleResetTrace}
              className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 font-mono text-xs text-slate-300 transition-colors hover:border-slate-500 hover:text-white cursor-pointer"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleTrace}
            aria-pressed={isTracing}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-xs font-semibold transition-all cursor-pointer border ${
              isTracing
                ? "border-[#F59E0B]/60 bg-[#F59E0B]/20 text-[#FCD34D] hover:bg-[#F59E0B]/30"
                : "border-[#00E5FF]/60 bg-[#00E5FF]/15 text-[#67E8F9] hover:bg-[#00E5FF]/25 shadow-[0_0_20px_rgba(0,229,255,0.16)]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                isTracing
                  ? `bg-[#F59E0B] ${animationsAllowed ? "animate-ping" : ""}`
                  : "bg-[#00E5FF]"
              }`}
            />
            {isTracing
              ? "Stop trace"
              : traceHopIndex >= 0 && !traceCompleted
                ? "Trace a request (resume)"
                : "Trace a request"}
          </button>
        </div>
      </div>

      {/* Main grid: interactive SVG pipeline + node inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 scifi-panel rounded-2xl p-3 sm:p-4 overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-1 pb-3 border-b border-slate-800/80 mb-3">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              {"MUJA//OS // TOPOLOGY.SVG"}
            </span>
            <span className="font-mono text-[11px] text-slate-500 hidden sm:inline">
              click node to inspect • tab + enter supported
            </span>
          </div>

          <div ref={viewport} className="overflow-x-auto scifi-scrollbar">
            <div className="relative min-w-[760px]">
              <svg
                viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
                className="w-full h-auto block select-none"
                role="img"
                aria-label="MUJA//OS end-to-end architecture pipeline diagram"
              >
                <defs>
                  <pattern id="muja-sys-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                    <path
                      d="M 32 0 L 0 0 0 32"
                      fill="none"
                      stroke="rgba(0,229,255,0.05)"
                      strokeWidth="1"
                    />
                  </pattern>
                  <marker
                    id="sys-arrow-cyan"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#00E5FF" />
                  </marker>
                  <marker
                    id="sys-arrow-violet"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#8B5CF6" />
                  </marker>
                  <marker
                    id="sys-arrow-emerald"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#10B981" />
                  </marker>
                  <marker
                    id="sys-arrow-amber"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="#F59E0B" />
                  </marker>
                  <filter id="sys-glow" x="-60%" y="-60%" width="220%" height="220%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Background grid */}
                <rect x="0" y="0" width={SVG_WIDTH} height={SVG_HEIGHT} rx="12" fill="#070B14" />
                <rect
                  x="0"
                  y="0"
                  width={SVG_WIDTH}
                  height={SVG_HEIGHT}
                  rx="12"
                  fill="url(#muja-sys-grid)"
                />

                {/* Layer headers */}
                {SYSTEM_LAYERS.map((layer) => (
                  <g key={layer.id}>
                    <text
                      x={layer.x}
                      y="26"
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="10"
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                      letterSpacing="1.4"
                    >
                      {`${layer.index} // ${layer.label}`}
                    </text>
                    <line
                      x1={layer.x - 86}
                      x2={layer.x + 86}
                      y1="34"
                      y2="34"
                      stroke="rgba(148,163,184,0.2)"
                      strokeWidth="1"
                    />
                  </g>
                ))}

                {/* Edges */}
                <g>
                  {SYSTEM_EDGES.map((edge) => {
                    const isHopActive = activeHop?.edgeId === edge.id;
                    const isVisited = completedHopIds.has(edge.id);
                    const isNodeConnected = edge.from === selectedId || edge.to === selectedId;
                    const markerName =
                      edge.accent === "#8B5CF6"
                        ? "sys-arrow-violet"
                        : edge.accent === "#10B981"
                          ? "sys-arrow-emerald"
                          : edge.accent === "#F59E0B"
                            ? "sys-arrow-amber"
                            : "sys-arrow-cyan";
                    const strokeOpacity = isHopActive
                      ? 1
                      : isVisited
                        ? 0.85
                        : isNodeConnected
                          ? 0.85
                          : 0.34;
                    const strokeWidth = isHopActive ? 2.8 : isNodeConnected || isVisited ? 2 : 1.4;

                    return (
                      <g key={edge.id}>
                        <path
                          ref={(el) => {
                            if (el) {
                              pathRefs.current.set(edge.id, el);
                            } else {
                              pathRefs.current.delete(edge.id);
                            }
                          }}
                          d={edge.path}
                          fill="none"
                          stroke={edge.accent}
                          strokeOpacity={strokeOpacity}
                          strokeWidth={strokeWidth}
                          strokeDasharray={isHopActive ? "7 5" : edge.dashed ? "5 5" : undefined}
                          markerEnd={`url(#${markerName})`}
                          filter={isHopActive && animationsAllowed ? "url(#sys-glow)" : undefined}
                        >
                          {animationsAllowed &&
                            (isHopActive || (isNodeConnected && !edge.dashed)) && (
                              <animate
                                attributeName="stroke-dashoffset"
                                from="24"
                                to="0"
                                dur={isHopActive ? "0.7s" : "2.4s"}
                                repeatCount="indefinite"
                              />
                            )}
                        </path>
                        <text
                          x={edge.labelX}
                          y={edge.labelY}
                          textAnchor="middle"
                          fill={isHopActive || isNodeConnected ? "#E2E8F0" : "#64748B"}
                          fontSize="9"
                          fontFamily="JetBrains Mono, ui-monospace, monospace"
                        >
                          {edge.label}
                        </text>
                      </g>
                    );
                  })}
                </g>

                {/* Nodes */}
                <g>
                  {SYSTEM_NODES.map((node) => {
                    const isSelected = node.id === selectedId;
                    const isHopEndpoint = activeHop?.from === node.id || activeHop?.to === node.id;
                    const cx = node.x + node.width / 2;
                    const statusDotColor =
                      node.status === "asset"
                        ? "#F59E0B"
                        : node.status === "edge"
                          ? "#8B5CF6"
                          : node.status === "ci-gate"
                            ? "#00E5FF"
                            : "#10B981";

                    return (
                      <g key={node.id} data-node-id={node.id}>
                        {(isSelected || isHopEndpoint) && (
                          <rect
                            x={node.x - 3}
                            y={node.y - 3}
                            width={node.width + 6}
                            height={node.height + 6}
                            rx="13"
                            fill="none"
                            stroke={node.accent}
                            strokeOpacity={isHopEndpoint ? 0.9 : 0.6}
                            strokeWidth="1.5"
                            filter={animationsAllowed ? "url(#sys-glow)" : undefined}
                          />
                        )}
                        <rect
                          x={node.x}
                          y={node.y}
                          width={node.width}
                          height={node.height}
                          rx="10"
                          fill={isSelected ? "#111A2E" : "#0B1120"}
                          stroke={
                            isSelected || isHopEndpoint ? node.accent : "rgba(148,163,184,0.28)"
                          }
                          strokeWidth={isSelected ? 1.8 : 1.1}
                        />
                        {/* Top accent bar */}
                        <rect
                          x={node.x + 1}
                          y={node.y + 1}
                          width={node.width - 2}
                          height="3"
                          rx="2"
                          fill={node.accent}
                          fillOpacity={isSelected || isHopEndpoint ? 0.95 : 0.55}
                        />
                        {/* Status chip */}
                        <circle cx={node.x + 14} cy={node.y + 18} r="3" fill={statusDotColor} />
                        <text
                          x={node.x + 23}
                          y={node.y + 21}
                          fill={node.accent}
                          fontSize="8.5"
                          fontFamily="JetBrains Mono, ui-monospace, monospace"
                          letterSpacing="0.8"
                        >
                          {node.statusLabel}
                        </text>
                        {/* Title */}
                        <text
                          x={cx}
                          y={node.y + 42}
                          textAnchor="middle"
                          fill="#F1F5F9"
                          fontSize="12.5"
                          fontWeight="600"
                          fontFamily="Inter, system-ui, sans-serif"
                        >
                          {node.shortLabel}
                        </text>
                        {/* Sublabel */}
                        <text
                          x={cx}
                          y={node.y + 59}
                          textAnchor="middle"
                          fill="#94A3B8"
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, ui-monospace, monospace"
                        >
                          {node.sublabel}
                        </text>
                      </g>
                    );
                  })}
                </g>

                {/* Glowing trace packet */}
                {activeHop && (
                  <g ref={packetRef} filter={animationsAllowed ? "url(#sys-glow)" : undefined}>
                    <circle r="11" fill="#00E5FF" fillOpacity="0.22" />
                    <circle r="5.5" fill="#00E5FF" stroke="#FFFFFF" strokeWidth="1.5" />
                  </g>
                )}
              </svg>

              {/* Semantic button overlay matching SVG node hitboxes 1:1 */}
              <div className="pointer-events-none absolute inset-0">
                {SYSTEM_NODES.map((node) => {
                  const isSelected = node.id === selectedId;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      aria-label={`${node.label}: ${node.sublabel}`}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedId(node.id)}
                      style={{
                        left: `${(node.x / SVG_WIDTH) * 100}%`,
                        top: `${(node.y / SVG_HEIGHT) * 100}%`,
                        width: `${(node.width / SVG_WIDTH) * 100}%`,
                        height: `${(node.height / SVG_HEIGHT) * 100}%`,
                      }}
                      className="pointer-events-auto absolute rounded-[10px] cursor-pointer bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#070B14]"
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Inspector panel */}
        <aside
          aria-label="Selected node inspector"
          data-testid="system-inspector"
          className="xl:col-span-4 scifi-panel rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider mb-1">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: selectedNode.accent }}
                />
                <span style={{ color: selectedNode.accent }}>{selectedNode.statusLabel}</span>
                <span className="text-slate-600">{"//"}</span>
                <span className="text-slate-400">{selectedNode.id}</span>
              </div>
              <h2
                key={selectedNode.id}
                className="inspector-heading text-lg font-semibold text-slate-100 leading-snug"
              >
                {selectedNode.label}
              </h2>
              <p className="font-mono text-xs text-slate-400 mt-0.5">{selectedNode.sublabel}</p>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-300">{selectedNode.summary}</p>

          <div className="space-y-2">
            <h3 className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Endpoints &amp; Contracts
            </h3>
            <ul className="space-y-2">
              {selectedNode.details.map((entry) => (
                <li
                  key={`${entry.label}-${entry.value}`}
                  className="rounded-lg border border-slate-800 bg-[#070B14]/80 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="text-[11px] font-medium text-slate-300">{entry.label}</span>
                    {entry.tag && (
                      <span
                        className={`rounded border px-1.5 py-0 font-mono text-[9px] font-semibold ${tagBadgeClasses(entry.tag)}`}
                      >
                        {entry.tag}
                      </span>
                    )}
                  </div>
                  <code className="block break-all font-mono text-[11px] text-[#67E8F9]">
                    {entry.value}
                  </code>
                </li>
              ))}
            </ul>
          </div>

          {selectedNode.items && selectedNode.items.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                {selectedNode.itemsTitle ?? "Connected Items"}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {selectedNode.items.map((item) => (
                  <span
                    key={item}
                    className="rounded-md border border-[#00E5FF]/25 bg-[#00E5FF]/10 px-2 py-0.5 font-mono text-[11px] text-slate-200"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          {selectedNode.notes && (
            <p className="rounded-lg border border-slate-800/80 bg-slate-900/50 px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-400">
              {selectedNode.notes}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">
                Upstream
              </h3>
              {connectedNeighbors.upstream.length === 0 ? (
                <span className="font-mono text-[11px] text-slate-600">root source</span>
              ) : (
                <div className="flex flex-col gap-1">
                  {connectedNeighbors.upstream.map(({ node, label }) => (
                    <button
                      key={`${node.id}-${label}`}
                      type="button"
                      onClick={() => setSelectedId(node.id)}
                      className="text-left font-mono text-[11px] text-slate-300 hover:text-[#00E5FF] transition-colors cursor-pointer"
                    >
                      &larr; {node.shortLabel}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">
                Downstream
              </h3>
              {connectedNeighbors.downstream.length === 0 ? (
                <span className="font-mono text-[11px] text-slate-600">terminal sink</span>
              ) : (
                <div className="flex flex-col gap-1">
                  {connectedNeighbors.downstream.map(({ node, label }) => (
                    <button
                      key={`${node.id}-${label}`}
                      type="button"
                      onClick={() => setSelectedId(node.id)}
                      className="text-left font-mono text-[11px] text-slate-300 hover:text-[#00E5FF] transition-colors cursor-pointer"
                    >
                      {node.shortLabel} &rarr;
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Trace log readout */}
      <section
        aria-label="Request trace log"
        data-testid="trace-log"
        className="scifi-panel rounded-2xl p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800/80">
          <h2 className="font-mono text-xs uppercase tracking-wider text-slate-300">
            {"Trace Log // End-to-End Hop Readout"}
          </h2>
          <span className="font-mono text-[11px] text-slate-500">
            {traceLogHops.length}/{REQUEST_TRACE_HOPS.length} hops
          </span>
        </div>

        {traceLogHops.length === 0 ? (
          <p className="font-mono text-xs text-slate-500">
            Idle. Click <span className="text-[#00E5FF]">Trace a request</span> to dispatch a
            synthetic packet through all {REQUEST_TRACE_HOPS.length} pipeline hops.
          </p>
        ) : (
          <ol className="space-y-2">
            {traceLogHops.map((hop, idx) => {
              const isCurrent = idx === traceHopIndex;
              return (
                <li
                  key={hop.id}
                  className={`flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-3 rounded-lg border px-3 py-2 font-mono text-xs transition-colors ${
                    isCurrent
                      ? "border-[#00E5FF]/50 bg-[#00E5FF]/10 text-slate-100"
                      : "border-slate-800/80 bg-[#070B14]/70 text-slate-400"
                  }`}
                >
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[#00E5FF]">{String(idx + 1).padStart(2, "0")}</span>
                    <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] text-[#34D399]">
                      {hop.protocol}
                    </span>
                    <span className="font-semibold text-slate-200">{hop.title}</span>
                  </div>
                  <span className="text-[11px] leading-relaxed">{hop.detail}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
