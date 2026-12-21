import { useId, useRef, useState } from "react";

const pageSize = 3;
export function PointList({ points, className }: { points: string[]; className?: string }) {
  const [limit, setLimit] = useState(pageSize);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const remaining = points.length - limit;
  return (
    <>
      <ul id={id} ref={list} className={className}>
        {points.slice(0, limit).map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      {points.length > pageSize && (
        <div className="point-controls">
          {remaining > 0 && (
            <button type="button" aria-controls={id} onClick={() => setLimit((n) => n + pageSize)}>
              Show {Math.min(pageSize, remaining)} more ↓
            </button>
          )}
          {limit > pageSize && (
            <button
              type="button"
              aria-controls={id}
              onClick={() => {
                setLimit(pageSize);
                if ((list.current?.getBoundingClientRect().top ?? 0) < 90)
                  list.current?.scrollIntoView?.({ block: "start" });
              }}
            >
              Show fewer ↑
            </button>
          )}
          <small aria-live="polite">
            {Math.min(limit, points.length)} of {points.length}
          </small>
        </div>
      )}
    </>
  );
}
