import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import {
  chronology,
  colors,
  inYear,
  type Kind,
  type RecordItem,
  type Writing,
} from "../lib/chronology";
import { safeHttpUrl } from "../lib/portfolioFacts";
import { formatPublicationDate } from "../lib/publicationDate";
import type { YarbaPortfolioContent } from "../types/yarba";
import { PointList } from "./PointList";
import { ProjectLab } from "./ProjectLab";
import { Scene } from "./Scene";
import { highlights, Project } from "./sections/ProjectsSection";

const paint = (kind: Kind) => ({ "--kind": colors[kind] }) as CSSProperties;

function Moment({ r, data }: { r: RecordItem; data: YarbaPortfolioContent }) {
  const [demo, setDemo] = useState(false);
  const lab = r.project && highlights.find((h) => h.pattern.test(r.title));
  const href =
    r.href?.startsWith("/papers/") || r.href?.startsWith("/posts/")
      ? r.href
      : safeHttpUrl(r.href ?? "");
  const heading = (
    <>
      <span className="moment-date">
        <b>{r.kind}</b>
        {r.kind === "Research" ? formatPublicationDate(r.date) : r.date}
      </span>
      <span className="moment-title">
        {r.title}
        {r.subtitle && <small>{r.subtitle}</small>}
      </span>
    </>
  );
  return (
    <div className="moment" style={paint(r.kind)}>
      {href ? (
        <a href={href}>
          {heading}
          <span aria-hidden="true">↗</span>
        </a>
      ) : r.project || r.notes?.length ? (
        <details>
          <summary>{heading}</summary>
          <div className="moment-body">
            {r.notes && <PointList points={r.notes} />}
            {r.project && <Project project={r.project} />}
            {lab && (
              <button className="try-demo" type="button" onClick={() => setDemo(!demo)}>
                {demo ? "Close" : "Try"} {lab.title} demo
              </button>
            )}
            {lab && demo && (
              <ProjectLab projects={data.projects} topic={lab.image} close={() => setDemo(false)} />
            )}
          </div>
        </details>
      ) : (
        <div>{heading}</div>
      )}
    </div>
  );
}

// Group only contiguous papers in the same known month. An undated or
// year-only item never borrows a date from its neighbor.
function batches(items: RecordItem[], expanded: boolean) {
  const result: RecordItem[][] = [];
  for (const r of items) {
    const previous = result.at(-1);
    if (
      !expanded &&
      r.kind === "Research" &&
      r.span &&
      !r.span.annual &&
      previous?.[0].kind === "Research" &&
      previous[0].span?.start === r.span.start
    )
      previous.push(r);
    else result.push([r]);
  }
  return result;
}

export function Timeline({ data, writing }: { data: YarbaPortfolioContent; writing: Writing[] }) {
  const { records, years, lanes } = useMemo(
    () => chronology(data, writing, new Date()),
    [data, writing],
  );
  const [selected, setYear] = useState<number>();
  const [filter, setFilter] = useState<Kind>();
  const year = selected && years.includes(selected) ? selected : undefined;
  const index = year ? years.indexOf(year) : -1;
  const matching = records.filter((r) => !year || inYear(r, year));
  const shown = matching.filter((r) => !filter || r.kind === filter);
  const groups = new Map<number, RecordItem[]>();
  for (const r of shown) {
    const group = year ?? (r.span ? Math.floor((r.span.end - 1) / 12) : 0);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)?.push(r);
  }
  const [departure, setDeparture] = useState<number>();
  const jump = (value?: number) => {
    setDeparture(year ?? years.at(-1));
    setYear(value);
    setFilter(undefined);
  };
  const dated = years.length > 0;
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rail.current;
    if (!el || !years.length) return;
    const middle = ((index < 0 ? years.length : index + 0.5) * el.scrollWidth) / years.length;
    el.scrollLeft = middle - el.clientWidth / 2;
  }, [index, years.length]);
  return (
    <div className="chronicle">
      {dated && (
        <div className="navigator">
          <div className="dial">
            <Scene world="portfolio" destination={year} />
            {departure && year && (
              <div key={`warp-${year}`} className="warp" aria-hidden="true">
                {Array.from(
                  { length: Math.min(5, Math.abs(year - departure)) },
                  (_, i) => departure + Math.sign(year - departure) * i,
                ).map((value, i) => (
                  <span key={value} style={{ animationDelay: `${i * 75}ms` }}>
                    {value}
                  </span>
                ))}
              </div>
            )}
            <small>TIME COORDINATES</small>
            <strong key={year ?? 0}>
              {year ??
                (years.length === 1 ? years[0] : `${years[0]}–${String(years.at(-1)).slice(2)}`)}
            </strong>
            <div>
              <button
                type="button"
                aria-label={year ? "Previous year" : "Earliest year"}
                disabled={index === 0}
                onClick={() => jump(year ? years[index - 1] : years[0])}
              >
                ←
              </button>
              <button type="button" disabled={!year} onClick={() => jump()}>
                All years
              </button>
              <button
                type="button"
                aria-label={year ? "Next year" : "Latest year"}
                disabled={index === years.length - 1}
                onClick={() => jump(year ? years[index + 1] : years.at(-1))}
              >
                →
              </button>
            </div>
          </div>
          <div className="tracks">
            <p>Pick a year to see what overlapped</p>
            <div className="track-scroll" ref={rail}>
              <div
                className="map"
                style={{ height: 100 + lanes * 10, minWidth: years.length * 43 }}
              >
                {years.map((y) => (
                  <button
                    type="button"
                    aria-pressed={year === y}
                    key={y}
                    title={records
                      .filter((r) => r.span?.range && inYear(r, y))
                      .map((r) => r.title)
                      .join("\n")}
                    onClick={() => jump(y === year ? undefined : y)}
                  >
                    <span>{y}</span>
                    <span aria-hidden="true" className="blips">
                      {records
                        .filter((r) => !r.span?.range && inYear(r, y))
                        .map((r) => (
                          <i key={r.id} style={paint(r.kind)} />
                        ))}
                    </span>
                  </button>
                ))}
                {records.map(
                  (r) =>
                    r.span &&
                    r.lane >= 0 && (
                      <i
                        key={r.id}
                        aria-hidden="true"
                        style={{
                          ...paint(r.kind),
                          top: 39 + r.lane * 10,
                          left: `${((r.span.start - years[0] * 12) * 100) / (years.length * 12)}%`,
                          width: `${((r.span.end - r.span.start) * 100) / (years.length * 12)}%`,
                          opacity: year && !inYear(r, year) ? 0.32 : 1,
                        }}
                      />
                    ),
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="kinds">
        <button type="button" aria-pressed={!filter} onClick={() => setFilter(undefined)}>
          All {matching.length}
        </button>
        {(Object.keys(colors) as Kind[]).map((k) => {
          const count = matching.filter((r) => r.kind === k).length;
          return (
            count > 0 && (
              <button
                key={k}
                type="button"
                aria-pressed={filter === k}
                onClick={() => setFilter(filter === k ? undefined : k)}
                style={paint(k)}
              >
                {k} {count}
              </button>
            )
          );
        })}
      </div>
      <p role="status" className="sr-only">
        {shown.length} entries for {year ?? "all years"}
      </p>
      <div key={year ?? 0} className="epochs">
        {[...groups].map(([y, items]) => (
          <div key={y} className="epoch">
            <h3>
              {y || "Undated"}{" "}
              <a aria-label="Return to timeline controls" href="#timeline">
                ↑
              </a>
            </h3>
            <div>
              {batches(items, filter === "Research").map((batch) =>
                batch.length === 1 ? (
                  <Moment key={batch[0].id} r={batch[0]} data={data} />
                ) : (
                  <div className="moment" style={paint("Research")} key={batch[0].date}>
                    <details>
                      <summary>
                        <span className="moment-date">
                          <b>Research</b>
                          {formatPublicationDate(batch[0].date)}
                        </span>
                        <span className="moment-title">
                          {batch.length} publications<small>Browse titles and open papers</small>
                        </span>
                      </summary>
                      <div className="batch">
                        {batch.map((r) => (
                          <Moment key={r.id} r={r} data={data} />
                        ))}
                      </div>
                    </details>
                  </div>
                ),
              )}
            </div>
          </div>
        ))}
        {!shown.length && (
          <p>
            No entries in this period.{" "}
            <button type="button" onClick={() => jump()}>
              See all years
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
