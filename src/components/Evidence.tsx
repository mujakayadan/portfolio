import {
  type CSSProperties,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Writing } from "../lib/chronology";
import { useIsActiveViewport, usePrefersReducedMotion } from "../lib/motion";
import { githubLogin } from "../lib/portfolioFacts";
import { buildWall, type District, districts, kinds, playlist } from "../lib/wall";
import { fetchPublicActivity, fetchPublicRepos } from "../services/githubApi";
import type { GithubFeed, GithubRepo } from "../types/github";
import type { YarbaPortfolioContent } from "../types/yarba";
import { Icon } from "./chat/Icon";
import { Skyline } from "./Skyline";
import "../styles/wall.css";

interface Props {
  ref: Ref<(id: string) => void>;
  content: YarbaPortfolioContent | null;
  initialRepos: GithubRepo[];
  initialFeed: GithubFeed | null;
  writing: Writing[];
}
const paint = (kind: District) => ({ "--ink": districts[kind].color }) as CSSProperties;
const stamp = (iso: string) => iso.slice(5, 16).replace("T", " ");

function useGithub(
  login: string | null,
  visible: boolean,
  initialRepos: GithubRepo[],
  initialFeed: GithubFeed | null,
) {
  const [repos, setRepos] = useState(initialRepos);
  const [feed, setFeed] = useState(initialFeed);
  const [offline, setOffline] = useState(false);
  const last = useRef(0);
  useEffect(() => {
    if (!login || !visible || typeof IntersectionObserver === "undefined") return;
    const controller = new AbortController();
    const tick = async () => {
      if (Date.now() - last.current < 300000) return;
      last.current = Date.now();
      const [list, activity] = await Promise.all([
        fetchPublicRepos(login, controller.signal),
        fetchPublicActivity(login, controller.signal),
      ]);
      if (controller.signal.aborted) {
        last.current = 0;
        return;
      }
      if (list.length) setRepos(list);
      if (activity) setFeed(activity);
      setOffline(!list.length || !activity);
    };
    void tick();
    const timer = window.setInterval(tick, 60000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [login, visible]);
  return { repos, feed, offline };
}

export function Evidence({ ref, content, initialRepos, initialFeed, writing }: Props) {
  const root = useRef<HTMLElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const [large, expand] = useState(false);
  const expandButton = useRef<HTMLButtonElement>(null);
  const wallHeight = useRef(0);
  const [paused, pause] = useState(false);
  const [hold, setHold] = useState(false);
  const [selected, select] = useState("");
  const [cursor, advance] = useState(0);
  const [query, search] = useState("");
  const inView = useIsActiveViewport(root);
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    const boot = document.getElementById("boot");
    const update = () => setCovered(document.hidden || !!boot?.hasAttribute("open"));
    update();
    const observer = new MutationObserver(update);
    if (boot) observer.observe(boot, { attributeFilter: ["open"] });
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const visible = (inView || large) && !covered;
  const reduced = usePrefersReducedMotion();
  const { repos, feed, offline } = useGithub(
    githubLogin(content),
    visible,
    initialRepos,
    initialFeed,
  );
  const items = useMemo(() => buildWall(content, repos, writing), [content, repos, writing]);
  const sequence = useMemo(() => playlist(items), [items]);
  const active = sequence.find((i) => i.id === selected) ?? sequence[0];
  const position = sequence.indexOf(active);
  const pick = useCallback((id: string) => {
    select(id);
    pause(true);
  }, []);
  const running = visible && !paused && !reduced && !hold;
  useImperativeHandle(
    ref,
    () => (id) => {
      pick(id);
      root.current?.scrollIntoView?.({
        block: "nearest",
        behavior: reduced ? "instant" : "smooth",
      });
    },
    [pick, reduced],
  );
  useEffect(() => {
    if (!running || !sequence.length) return;
    const timer = window.setInterval(() => {
      select(sequence[(position + 1) % sequence.length].id);
      advance((n) => n + 1);
    }, 7500);
    return () => window.clearInterval(timer);
  }, [sequence, position, running]);
  useEffect(() => {
    if (!large) return;
    const dialog = modal.current;
    if (!dialog?.open) dialog?.showModal();
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        select(
          sequence[
            (position + (e.key === "ArrowRight" ? 1 : -1) + sequence.length) % sequence.length
          ].id,
        );
        pause(true);
      }
    };
    dialog?.addEventListener("keydown", key);
    return () => dialog?.removeEventListener("keydown", key);
  }, [large, position, sequence]);

  if (!active)
    return (
      <aside className="evidence">
        <img src="/logo.webp" alt="Muja's owl logo" width="215" height="215" />
      </aside>
    );
  const counts = kinds.map((kind) => ({ kind, records: items.filter((i) => i.kind === kind) }));
  const events = feed?.items ?? [];
  const recent = events.length ? events[cursor % events.length] : null;
  const languages = new Map<string, number>();
  for (const r of repos)
    if (r.language && !r.fork) languages.set(r.language, (languages.get(r.language) ?? 0) + 1);
  const matches = items.filter((i) =>
    [i.title, i.note, i.value, i.source]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const close = () => {
    modal.current?.close();
    expand(false);
    if (large) requestAnimationFrame(() => expandButton.current?.focus({ preventScroll: true }));
    setHold(false);
    search("");
  };
  const board = (
    <div className="wall" style={paint(active.kind)}>
      <header>
        <span className="wall-name">
          <svg
            aria-hidden="true"
            width="19"
            height="18"
            viewBox="0 0 19 18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M2 15V9M7 15V2M12 15V6M17 15V4" />
          </svg>
          Activity wall
        </span>
        {large && <span className="wall-source">YARBA / GitHub / Research</span>}
        {!reduced && (
          <button
            type="button"
            title={paused ? "Resume rotation" : "Pause rotation"}
            aria-label={paused ? "Resume rotation" : "Pause rotation"}
            onClick={() => pause(!paused)}
          >
            <Icon name={paused ? "play" : "pause"} />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (large) close();
            else {
              setHold(false);
              wallHeight.current = root.current?.offsetHeight ?? 0;
              expand(true);
            }
          }}
          ref={expandButton}
          className="wall-expand"
          aria-label={large ? "Close activity wall" : "Expand activity wall"}
          title={large ? "Close" : "Expand activity wall"}
        >
          {!large && "Explore"}
          <Icon name={large ? "close" : "max"} />
        </button>
      </header>
      <div className="wall-layout">
        <div className="wall-center">
          <div className="districts">
            {counts.map(({ kind, records }) => (
              <button
                key={kind}
                type="button"
                style={paint(kind)}
                disabled={!records.length}
                aria-pressed={active.kind === kind}
                onClick={() => {
                  const index = records.indexOf(active);
                  pick(records[(index + 1) % records.length].id);
                }}
              >
                <strong>{records.length || "–"}</strong> <span>{districts[kind].name}</span>
              </button>
            ))}
          </div>
          <Skyline active={active} items={items} playing={running} onPick={pick} />
          <div className="wall-story">
            <a
              href={active.href}
              onClick={close}
              key={active.id}
              title={active.title}
              onMouseEnter={() => setHold(true)}
              onMouseLeave={() => setHold(false)}
              onFocus={() => setHold(true)}
              onBlur={() => setHold(false)}
            >
              <small>{active.source}</small>
              <span>{active.title} ↗</span>
              <div>
                <strong>{active.value}</strong> <em>{active.note}</em>
              </div>
            </a>
            <div className="wall-step">
              <button
                type="button"
                aria-label="Previous record"
                onClick={() =>
                  pick(sequence[(position - 1 + sequence.length) % sequence.length].id)
                }
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Next record"
                onClick={() => pick(sequence[(position + 1) % sequence.length].id)}
              >
                →
              </button>
            </div>
          </div>
          {!large &&
            (recent ? (
              <a
                className="ticker"
                key={recent.id}
                href={recent.href}
                title={recent.time}
                onMouseEnter={() => setHold(true)}
                onMouseLeave={() => setHold(false)}
                onFocus={() => setHold(true)}
                onBlur={() => setHold(false)}
              >
                <b>GitHub</b>
                <span>
                  {recent.action} · {recent.repo.split("/")[1]}
                </span>
                <time>{stamp(recent.time)} UTC</time>
              </a>
            ) : (
              <div className="ticker">
                <b>YARBA profile</b>
                <span>Choose a tower to inspect the record</span>
              </div>
            ))}
          {large && (
            <div className="scale">
              Select a tower to inspect it. Height reflects {districts[active.kind].scale} within{" "}
              {districts[active.kind].name.toLowerCase()}. Use ← → to browse.
            </div>
          )}
        </div>
        {large && (
          <>
            <div className="wall-index">
              <div className="wall-label">Index / {items.length}</div>
              <input
                type="search"
                aria-label="Find a record"
                placeholder="Search every tower…"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <div className="wall-scroll">
                {matches.map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    style={paint(i.kind)}
                    aria-pressed={i === active}
                    onClick={() => {
                      pick(i.id);
                      modal.current?.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
                    }}
                  >
                    {i.title}
                  </button>
                ))}
                {!matches.length && <p>No records match.</p>}
              </div>
            </div>
            <div className="wall-git">
              <div className="wall-label">GitHub / Public originals</div>
              {repos.length > 0 ? (
                <>
                  <p>
                    <strong>
                      ☆ {repos.reduce((n, r) => n + (r.fork ? 0 : r.stargazers_count), 0)}
                    </strong>{" "}
                    stars · {languages.size} languages
                  </p>
                  {[...languages]
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 5)
                    .map(([name, n]) => (
                      <div className="language" key={name}>
                        <span>{name}</span>
                        <meter
                          min={0}
                          max={repos.length}
                          value={n}
                          aria-label={`${name} repositories`}
                        />
                        {n}
                      </div>
                    ))}
                </>
              ) : (
                <p>Repository totals unavailable</p>
              )}
              <div className="wall-label">Public activity</div>
              {feed && (
                <small>
                  {offline ? "Snapshot" : "Checked"} {stamp(feed.checked)} UTC
                </small>
              )}
              <div className="wall-scroll">
                {events.map((e) => (
                  <a key={e.id} href={e.href}>
                    <time>{stamp(e.time)} UTC</time>
                    {e.action} · {e.repo.split("/")[1]} ↗
                  </a>
                ))}
                {!events.length && <p>No recent public events available.</p>}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
  return (
    <aside
      className="evidence"
      ref={root}
      style={large ? { minHeight: wallHeight.current } : undefined}
      aria-label="Engineering results"
    >
      {large ? (
        <dialog className="wall-dialog" ref={modal} onCancel={close} aria-label="Activity wall">
          {board}
        </dialog>
      ) : (
        board
      )}
    </aside>
  );
}
