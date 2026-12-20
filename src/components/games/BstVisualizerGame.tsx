import { useEffect, useMemo, useRef, useState } from "react";
import { usePrefersReducedMotion, useViewportActive } from "./useViewportActive";

interface BstNode {
  key: number;
  left: BstNode | null;
  right: BstNode | null;
}

interface PositionedNode {
  key: number;
  x: number;
  y: number;
  parentX: number | null;
  parentY: number | null;
}

type TraversalKind = "inorder" | "preorder" | "bfs";

const INITIAL_KEYS = [50, 28, 74, 16, 40, 62, 88, 34];

function insertNode(root: BstNode | null, key: number): BstNode {
  if (!root) return { key, left: null, right: null };
  if (key < root.key) return { ...root, left: insertNode(root.left, key) };
  if (key > root.key) return { ...root, right: insertNode(root.right, key) };
  return root;
}

function findMin(node: BstNode): BstNode {
  let curr = node;
  while (curr.left) curr = curr.left;
  return curr;
}

function deleteNode(root: BstNode | null, key: number): BstNode | null {
  if (!root) return null;
  if (key < root.key) return { ...root, left: deleteNode(root.left, key) };
  if (key > root.key) return { ...root, right: deleteNode(root.right, key) };

  if (!root.left) return root.right;
  if (!root.right) return root.left;

  const successor = findMin(root.right);
  return {
    key: successor.key,
    left: root.left,
    right: deleteNode(root.right, successor.key),
  };
}

function buildTree(keys: number[]): BstNode | null {
  let root: BstNode | null = null;
  for (const key of keys) {
    root = insertNode(root, key);
  }
  return root;
}

function buildBalanced(sorted: number[], lo: number, hi: number): BstNode | null {
  if (lo > hi) return null;
  const mid = Math.floor((lo + hi) / 2);
  return {
    key: sorted[mid],
    left: buildBalanced(sorted, lo, mid - 1),
    right: buildBalanced(sorted, mid + 1, hi),
  };
}

function getHeight(root: BstNode | null): number {
  if (!root) return 0;
  return 1 + Math.max(getHeight(root.left), getHeight(root.right));
}

function countNodes(root: BstNode | null): number {
  if (!root) return 0;
  return 1 + countNodes(root.left) + countNodes(root.right);
}

function getInOrder(root: BstNode | null, out: number[] = []): number[] {
  if (!root) return out;
  getInOrder(root.left, out);
  out.push(root.key);
  getInOrder(root.right, out);
  return out;
}

function getPreOrder(root: BstNode | null, out: number[] = []): number[] {
  if (!root) return out;
  out.push(root.key);
  getPreOrder(root.left, out);
  getPreOrder(root.right, out);
  return out;
}

function getBfs(root: BstNode | null): number[] {
  if (!root) return [];
  const queue: BstNode[] = [root];
  const out: number[] = [];
  while (queue.length > 0) {
    const curr = queue.shift();
    if (!curr) break;
    out.push(curr.key);
    if (curr.left) queue.push(curr.left);
    if (curr.right) queue.push(curr.right);
  }
  return out;
}

function layoutTree(root: BstNode | null): PositionedNode[] {
  const result: PositionedNode[] = [];
  if (!root) return result;

  const visit = (
    node: BstNode | null,
    depth: number,
    x: number,
    spread: number,
    parentX: number | null,
    parentY: number | null,
  ) => {
    if (!node) return;
    const clampedX = Math.max(30, Math.min(650, x));
    const y = 42 + depth * 64;
    result.push({ key: node.key, x: clampedX, y, parentX, parentY });
    const nextSpread = Math.max(34, spread * 0.52);
    visit(node.left, depth + 1, clampedX - spread, nextSpread, clampedX, y);
    visit(node.right, depth + 1, clampedX + spread, nextSpread, clampedX, y);
  };

  visit(root, 0, 340, 155, null, null);
  return result;
}

export function BstVisualizerGame() {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const isViewportActive = useViewportActive(containerRef);

  const [root, setRoot] = useState<BstNode | null>(() => buildTree(INITIAL_KEYS));
  const [inputValue, setInputValue] = useState("");
  const [statusMessage, setStatusMessage] = useState(
    "Insert or delete integer keys, rebalance to O(log n), or animate traversals.",
  );

  const [traversalKind, setTraversalKind] = useState<TraversalKind | null>(null);
  const [traversalOrder, setTraversalOrder] = useState<number[]>([]);
  const [traversalStep, setTraversalStep] = useState(-1);

  const positioned = useMemo(() => layoutTree(root), [root]);
  const nodeCount = useMemo(() => countNodes(root), [root]);
  const treeHeight = useMemo(() => getHeight(root), [root]);
  const balanceFactor = useMemo(() => {
    if (!root) return 0;
    return getHeight(root.left) - getHeight(root.right);
  }, [root]);

  const isAnimating =
    traversalKind !== null && traversalStep >= 0 && traversalStep < traversalOrder.length;

  useEffect(() => {
    if (!isAnimating || !isViewportActive) return;

    if (prefersReducedMotion) {
      setTraversalStep(traversalOrder.length);
      return;
    }

    const timer = window.setTimeout(() => {
      setTraversalStep((prev) => prev + 1);
    }, 520);

    return () => window.clearTimeout(timer);
  }, [isAnimating, isViewportActive, prefersReducedMotion, traversalOrder.length]);

  const activeKey =
    traversalStep >= 0 && traversalStep < traversalOrder.length
      ? traversalOrder[traversalStep]
      : null;

  const visitedKeys = useMemo(() => {
    if (traversalStep < 0) return new Set<number>();
    return new Set(traversalOrder.slice(0, traversalStep));
  }, [traversalOrder, traversalStep]);

  function stopTraversal() {
    setTraversalKind(null);
    setTraversalOrder([]);
    setTraversalStep(-1);
  }

  function parseInputKey(): number | null {
    const parsed = Number.parseInt(inputValue.trim(), 10);
    if (Number.isNaN(parsed) || parsed < -999 || parsed > 999) {
      setStatusMessage("Enter an integer key between -999 and 999.");
      return null;
    }
    return parsed;
  }

  function handleInsert() {
    const key = parseInputKey();
    if (key === null) return;
    stopTraversal();
    setRoot((prev) => insertNode(prev, key));
    setInputValue("");
    setStatusMessage(`Inserted key ${key} into BST.`);
  }

  function handleDelete() {
    const key = parseInputKey();
    if (key === null) return;
    stopTraversal();
    setRoot((prev) => deleteNode(prev, key));
    setInputValue("");
    setStatusMessage(`Deleted key ${key} (if present).`);
  }

  function handleRandomize() {
    stopTraversal();
    const set = new Set<number>();
    while (set.size < 8) {
      set.add(10 + Math.floor(Math.random() * 89));
    }
    const keys = Array.from(set);
    setRoot(buildTree(keys));
    setStatusMessage(`Generated random BST with ${keys.length} keys.`);
  }

  function handleRebalance() {
    stopTraversal();
    const sorted = getInOrder(root);
    if (sorted.length === 0) return;
    setRoot(buildBalanced(sorted, 0, sorted.length - 1));
    setStatusMessage(
      `Rebalanced ${sorted.length} keys into minimum height (${Math.floor(Math.log2(sorted.length)) + 1}).`,
    );
  }

  function startTraversal(kind: TraversalKind) {
    if (!root) {
      setStatusMessage("Tree is empty — insert keys or click Randomize first.");
      return;
    }
    const order =
      kind === "inorder"
        ? getInOrder(root)
        : kind === "preorder"
          ? getPreOrder(root)
          : getBfs(root);
    setTraversalKind(kind);
    setTraversalOrder(order);
    setTraversalStep(0);
    const label =
      kind === "inorder"
        ? "In-Order (Sorted)"
        : kind === "preorder"
          ? "Pre-Order (Root → L → R)"
          : "BFS (Level-Order)";
    setStatusMessage(`Running ${label} traversal across ${order.length} nodes...`);
  }

  const isBalanced = Math.abs(balanceFactor) <= 1;

  return (
    <div
      ref={containerRef}
      className="rounded-xl border border-slate-800 bg-[#0B1120] p-5 sm:p-6 text-slate-100"
    >
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <p className="font-mono text-[11px] tracking-widest text-[#8B5CF6] uppercase">
            {"CONTROL PLANE // INDEX BALANCER"}
          </p>
          <h3 className="mt-1 text-lg font-bold text-white">Live Key Index &amp; Scan Tracer</h3>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleInsert();
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <input
            type="number"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Key (e.g. 42)"
            aria-label="BST integer key"
            className="w-28 rounded-md border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-white placeholder-slate-500 focus:border-[#00E5FF] focus:outline-none"
          />
          <button
            type="submit"
            className="cursor-pointer rounded-md border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-3 py-1.5 font-mono text-xs font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/25"
          >
            Insert
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="cursor-pointer rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 font-mono text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={handleRandomize}
            className="cursor-pointer rounded-md border border-slate-700 bg-[#070B14] px-3 py-1.5 font-mono text-xs text-slate-300 transition hover:border-slate-500"
          >
            Randomize
          </button>
          <button
            type="button"
            onClick={handleRebalance}
            className="cursor-pointer rounded-md border border-[#10B981]/50 bg-[#10B981]/15 px-3 py-1.5 font-mono text-xs font-semibold text-[#10B981] transition hover:bg-[#10B981]/25"
          >
            Rebalance
          </button>
        </form>
      </div>

      {/* Telemetry Row */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">INDEXED KEYS</div>
          <div className="mt-0.5 font-mono text-base font-bold text-white">{nodeCount}</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">DEPTH</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[#00E5FF]">{treeHeight}</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">SKEW FACTOR</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[#8B5CF6]">
            {balanceFactor > 0 ? `+${balanceFactor}` : balanceFactor}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">INDEX HEALTH</div>
          <div
            className={`mt-0.5 font-mono text-xs font-bold ${
              isBalanced ? "text-[#10B981]" : "text-amber-400"
            }`}
          >
            {isBalanced ? "BALANCED O(log n)" : "SKEWED — REBALANCE"}
          </div>
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-[#070B14]">
        <svg
          viewBox="0 0 680 340"
          className="h-auto w-full select-none"
          role="img"
          aria-label="Interactive Binary Search Tree visualization"
        >
          {/* Edges */}
          {positioned.map((node) => {
            if (node.parentX === null || node.parentY === null) return null;
            const isHighlighted = activeKey === node.key || visitedKeys.has(node.key);
            return (
              <line
                key={`edge-${node.key}`}
                x1={node.parentX}
                y1={node.parentY}
                x2={node.x}
                y2={node.y}
                stroke={isHighlighted ? "#10B981" : "#334155"}
                strokeWidth={isHighlighted ? 2.5 : 1.75}
                className={prefersReducedMotion ? "" : "transition-all duration-300"}
              />
            );
          })}

          {/* Nodes */}
          {positioned.map((node) => {
            const isActive = activeKey === node.key;
            const isVisited = visitedKeys.has(node.key);

            let fill = "#0F172A";
            let stroke = "#00E5FF";

            if (isActive) {
              fill = "#3B0764";
              stroke = "#00E5FF";
            } else if (isVisited) {
              fill = "#064E3B";
              stroke = "#10B981";
            }

            return (
              // biome-ignore lint/a11y/useSemanticElements: interactive SVG tree node cannot use HTML <button>
              <g
                key={`node-${node.key}`}
                role="button"
                tabIndex={0}
                aria-label={`BST node ${node.key}`}
                onClick={() => setInputValue(String(node.key))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setInputValue(String(node.key));
                  }
                }}
                className={`cursor-pointer ${prefersReducedMotion ? "" : "transition-all duration-300"}`}
              >
                {isActive && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={25}
                    fill="none"
                    stroke="#00E5FF"
                    strokeOpacity="0.55"
                    strokeWidth="2.5"
                  />
                )}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={18}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isActive ? 3 : 2}
                />
                <text
                  x={node.x}
                  y={node.y + 4}
                  textAnchor="middle"
                  className="fill-white font-mono text-xs font-bold"
                >
                  {node.key}
                </text>
              </g>
            );
          })}

          {positioned.length === 0 && (
            <text x="340" y="175" textAnchor="middle" className="fill-slate-500 font-mono text-xs">
              Empty tree — insert a key or click Randomize
            </text>
          )}
        </svg>
      </div>

      {/* Traversals & Output */}
      <div className="mt-4 flex flex-col gap-3 rounded-lg border border-slate-800 bg-[#070B14] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => startTraversal("inorder")}
              className={`cursor-pointer rounded-md border px-3 py-1.5 font-mono text-xs font-semibold transition ${
                traversalKind === "inorder"
                  ? "border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:border-[#00E5FF]/50"
              }`}
            >
              In-Order
            </button>
            <button
              type="button"
              onClick={() => startTraversal("preorder")}
              className={`cursor-pointer rounded-md border px-3 py-1.5 font-mono text-xs font-semibold transition ${
                traversalKind === "preorder"
                  ? "border-[#8B5CF6] bg-[#8B5CF6]/20 text-[#C4B5FD]"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:border-[#8B5CF6]/50"
              }`}
            >
              Pre-Order
            </button>
            <button
              type="button"
              onClick={() => startTraversal("bfs")}
              className={`cursor-pointer rounded-md border px-3 py-1.5 font-mono text-xs font-semibold transition ${
                traversalKind === "bfs"
                  ? "border-[#10B981] bg-[#10B981]/20 text-[#10B981]"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:border-[#10B981]/50"
              }`}
            >
              BFS
            </button>
          </div>
          <span className="font-mono text-xs text-slate-400">{statusMessage}</span>
        </div>

        {traversalOrder.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2.5">
            <span className="mr-1 font-mono text-[10px] text-slate-400 uppercase">SEQUENCE:</span>
            {traversalOrder.map((key, idx) => {
              const reached = idx < traversalStep;
              const current = idx === traversalStep;
              return (
                <span
                  key={`${traversalKind}-${key}`}
                  className={`rounded border px-2 py-0.5 font-mono text-xs font-semibold transition ${
                    current
                      ? "border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]"
                      : reached
                        ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981]"
                        : "border-slate-800 bg-slate-900 text-slate-500"
                  }`}
                >
                  {key}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
