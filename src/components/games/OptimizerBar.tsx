import { type CSSProperties, useState } from "react";
import { colors, type Method, methods, type Projection } from "./optimizer";
import "../../styles/optimizers.css";

export function useGolfOptions() {
  const [method, select] = useState<Method>("Momentum");
  const [compare, show] = useState(false);
  const [decay, setDecay] = useState(0.01);
  return { method, select, compare, show, decay, setDecay };
}
export type GolfOptions = ReturnType<typeof useGolfOptions>;
const hints: Record<Method, string> = {
  Momentum: "Carry speed downhill. Higher β keeps the ball moving longer.",
  SGD: "Follow the current gradient with a fixed learning rate.",
  AdaGrad: "Accumulate squared gradients. Frequently used directions slow down.",
  RMSprop: "Scale each axis by recent squared gradients (α = 0.9).",
  Adam: "Use bias-corrected averages of the gradient and its square (β₁ = 0.9, β₂ = 0.999).",
  AdamW: "Adam with decoupled weight decay.",
};

export function OptimizerBar({
  options,
  paths,
  disabled,
  resetMemory,
  terrain = false,
}: {
  options: GolfOptions;
  paths: Projection[];
  disabled: boolean;
  resetMemory: () => void;
  terrain?: boolean;
}) {
  const { method, select, compare, show, decay, setDecay } = options;
  return (
    <div className="optimizer-panel">
      <div className="optimizer-heading">
        <b>Optimizer</b>
        <button type="button" aria-pressed={compare} onClick={() => show(!compare)}>
          Compare paths
        </button>
      </div>
      <fieldset aria-label="Optimizer" disabled={disabled}>
        {methods.map((name) => {
          const result = paths.find((p) => p.method === name)?.result;
          return (
            <button
              key={name}
              type="button"
              style={{ "--path": colors[name] } as CSSProperties}
              aria-label={name}
              aria-description={result ? `${hints[name]} Projected result ${result}` : hints[name]}
              aria-pressed={name === method}
              title={hints[name]}
              onClick={() => {
                if (method !== name) {
                  resetMemory();
                  select(name);
                }
              }}
            >
              <span>{name}</span>
              {compare && <small>{result ?? "–"}</small>}
            </button>
          );
        })}
      </fieldset>
      <div className="optimizer-note">
        <span>
          {compare
            ? `Projected ${terrain ? "distance to the flag" : "distance to L*"} after a putt. Solid line = selected. Switching clears optimizer memory.`
            : method === "AdamW"
              ? `Adam with separate weight decay toward ${terrain ? "the map center" : "(0, 0)"}.`
              : hints[method]}
        </span>
        {method === "AdamW" && (
          <label>
            Decay λ
            <input
              aria-label="Weight decay"
              disabled={disabled}
              type="range"
              min="0"
              max=".1"
              step=".005"
              value={decay}
              onChange={(e) => setDecay(Number(e.target.value))}
            />
            <strong>{decay.toFixed(3)}</strong>
          </label>
        )}
      </div>
    </div>
  );
}
