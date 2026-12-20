import { useEffect, useMemo, useRef, useState } from "react";
import type { YarbaPortfolioContent } from "../../types/yarba";
import { usePrefersReducedMotion, useViewportActive } from "./useViewportActive";

export interface TriviaQuestion {
  id: string;
  tag: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  quipCorrect: string;
  quipWrong: string;
  fact: string;
}

export interface MujaTriviaProps {
  content: YarbaPortfolioContent | null;
}

interface RankTier {
  title: string;
  badgeColor: string;
  quip: string;
}

const QUESTION_TIME_SECONDS = 20;
const MAX_QUESTIONS = 6;

const NEUTRAL_COMPANIES = [
  "CloudMesh Inc.",
  "VectorStack Labs",
  "Northstar Data Corp.",
  "Helios Systems",
];

const NEUTRAL_UNIVERSITIES = [
  "Pacific Institute of Technology",
  "Northern Polytechnic",
  "Meridian State University",
  "Coastal Science College",
];

const NEUTRAL_PROJECTS = [
  "Telemetry Indexer",
  "Edge Queue Router",
  "Schema Diff Engine",
  "Metrics Compactor",
];

const NEUTRAL_CATEGORIES = [
  "Audio Processing",
  "Game Shaders",
  "Embedded Firmware",
  "ERP Administration",
];

const NEUTRAL_AWARDS = [
  "Regional Design Citation",
  "Annual Open-Source Grant",
  "Systems Reliability Medal",
  "Community Engineering Prize",
];

const NEUTRAL_PUBLISHERS = [
  "Journal of Distributed Systems",
  "Applied Computing Review",
  "International Systems Symposium",
  "Computing Architecture Letters",
];

function clean(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function dedupeKeepOrder(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const item = clean(raw);
    if (!item) continue;
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function buildOptions(
  id: string,
  correct: string,
  peerPool: string[],
  fallbackPool: string[],
): { options: [string, string, string, string]; correctIndex: number } {
  const correctKey = correct.toLowerCase();
  const distractors = dedupeKeepOrder([...peerPool, ...fallbackPool])
    .filter((item) => item.toLowerCase() !== correctKey)
    .slice(0, 3);

  const combined = [correct, ...distractors];
  const scored = combined.map((value, idx) => ({
    value,
    sortKey: stableHash(`${id}:${idx}:${value}`),
  }));
  scored.sort((a, b) => a.sortKey - b.sortKey);

  const options = scored.map((entry) => entry.value) as [string, string, string, string];
  const correctIndex = options.indexOf(correct);
  return { options, correctIndex };
}

function maskPhrase(text: string, secret: string): string {
  const trimmed = clean(text);
  const needle = clean(secret);
  if (!trimmed || !needle || needle.length < 3) return trimmed;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return trimmed.replace(new RegExp(escaped, "gi"), "[this entry]");
}

function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1).trimEnd()}…`;
}

export function buildTriviaQuestions(content: YarbaPortfolioContent | null): TriviaQuestion[] {
  if (!content) return [];

  const questions: TriviaQuestion[] = [];
  const profileLabel = clean(content.personal.full_name) || "this engineer";

  const workList = Array.isArray(content.work_experience) ? content.work_experience : [];
  const companies = dedupeKeepOrder(workList.map((role) => role.company));

  for (let i = 0; i < workList.length && questions.length < 2; i += 1) {
    const role = workList[i];
    const company = clean(role.company);
    const jobTitle = clean(role.job_title);
    if (!company || !jobTitle) continue;
    const timeframe = clean(role.time);
    const id = `work-company-${i}`;
    const { options, correctIndex } = buildOptions(id, company, companies, NEUTRAL_COMPANIES);
    questions.push({
      id,
      tag: "WORK TELEMETRY // ORG",
      prompt: `At which organization did ${profileLabel} hold the role "${jobTitle}"${timeframe ? ` (${timeframe})` : ""}?`,
      options,
      correctIndex,
      quipCorrect: "Verified against live work_experience records.",
      quipWrong: `Cache miss — live telemetry maps that role to ${company}.`,
      fact: [`${jobTitle} · ${company}`, clean(role.location), timeframe]
        .filter(Boolean)
        .join(" — "),
    });
  }

  const eduList = Array.isArray(content.education) ? content.education : [];
  const universities = dedupeKeepOrder(eduList.map((edu) => edu.university_name));
  for (let i = 0; i < eduList.length && questions.length < 3; i += 1) {
    const edu = eduList[i];
    const uni = clean(edu.university_name);
    const degree = clean(edu.degree);
    const degreeType = clean(edu.degree_type);
    if (!uni || (!degree && !degreeType)) continue;
    const degreeLabel = degreeType && degree ? `${degreeType} in ${degree}` : degreeType || degree;
    const id = `edu-uni-${i}`;
    const { options, correctIndex } = buildOptions(id, uni, universities, NEUTRAL_UNIVERSITIES);
    questions.push({
      id,
      tag: "CREDENTIALS // EDUCATION",
      prompt: `Which institution awarded the ${degreeLabel} listed in this profile?`,
      options,
      correctIndex,
      quipCorrect: "Exact transcript match.",
      quipWrong: `Mismatch — live education telemetry lists ${uni}.`,
      fact: [degreeLabel, uni, clean(edu.time)].filter(Boolean).join(" · "),
    });
  }

  const projectList = Array.isArray(content.projects) ? content.projects : [];
  const projectNames = dedupeKeepOrder(projectList.map((proj) => proj.name));
  for (let i = 0; i < projectList.length && questions.length < 4; i += 1) {
    const proj = projectList[i];
    const name = clean(proj.name);
    const firstBullet = Array.isArray(proj.bullet_points) ? clean(proj.bullet_points[0]) : "";
    if (!name || !firstBullet) continue;
    const clue = truncate(maskPhrase(firstBullet, name), 150);
    const id = `project-match-${i}`;
    const { options, correctIndex } = buildOptions(id, name, projectNames, NEUTRAL_PROJECTS);
    questions.push({
      id,
      tag: "SYSTEMS // PROJECT MATCH",
      prompt: `Which project in the live dossier matches this summary: "${clue}"?`,
      options,
      correctIndex,
      quipCorrect: "Signal locked to the right system entry.",
      quipWrong: `Wrong node — that description belongs to ${name}.`,
      fact: [name, clean(proj.date)].filter(Boolean).join(" · "),
    });
  }

  const skillList = Array.isArray(content.skills) ? content.skills : [];
  const categoryNames = dedupeKeepOrder(skillList.map((cat) => cat.category));
  for (let i = 0; i < skillList.length && questions.length < 5; i += 1) {
    const cat = skillList[i];
    const category = clean(cat.category);
    const items = Array.isArray(cat.skills) ? dedupeKeepOrder(cat.skills).slice(0, 3) : [];
    if (!category || items.length < 2) continue;
    const id = `skill-cat-${i}`;
    const { options, correctIndex } = buildOptions(id, category, categoryNames, NEUTRAL_CATEGORIES);
    questions.push({
      id,
      tag: "CAPABILITIES // SKILL INDEX",
      prompt: `Under which skill category are ${items.join(", ")} grouped?`,
      options,
      correctIndex,
      quipCorrect: "Index lookup hit.",
      quipWrong: `Those entries live under "${category}".`,
      fact: `${category}: ${items.join(", ")}`,
    });
  }

  const awardList = Array.isArray(content.awards) ? content.awards : [];
  const awardNames = dedupeKeepOrder(awardList.map((award) => award.name));
  for (let i = 0; i < awardList.length && questions.length < MAX_QUESTIONS; i += 1) {
    const award = awardList[i];
    const name = clean(award.name);
    const explanation = clean(award.explanation);
    if (!name || !explanation) continue;
    const clue = truncate(maskPhrase(explanation, name), 150);
    const id = `award-match-${i}`;
    const { options, correctIndex } = buildOptions(id, name, awardNames, NEUTRAL_AWARDS);
    questions.push({
      id,
      tag: "HONORS // AWARD",
      prompt: `Which recognition corresponds to: "${clue}"?`,
      options,
      correctIndex,
      quipCorrect: "Verified honor record.",
      quipWrong: `That citation corresponds to "${name}".`,
      fact: `${name} — ${truncate(explanation, 140)}`,
    });
  }

  const pubList = Array.isArray(content.publications) ? content.publications : [];
  const publishers = dedupeKeepOrder(pubList.map((pub) => pub.publisher));
  for (let i = 0; i < pubList.length && questions.length < MAX_QUESTIONS; i += 1) {
    const pub = pubList[i];
    const name = clean(pub.name);
    const publisher = clean(pub.publisher);
    if (!name || !publisher) continue;
    const id = `pub-venue-${i}`;
    const { options, correctIndex } = buildOptions(id, publisher, publishers, NEUTRAL_PUBLISHERS);
    questions.push({
      id,
      tag: "RESEARCH // VENUE",
      prompt: `Which venue published "${truncate(name, 110)}"?`,
      options,
      correctIndex,
      quipCorrect: "Citation verified.",
      quipWrong: `That entry lists ${publisher}.`,
      fact: [name, publisher, clean(pub.time)].filter(Boolean).join(" · "),
    });
  }

  return questions.slice(0, MAX_QUESTIONS);
}

function computeRank(correctCount: number, total: number): RankTier {
  const ratio = total > 0 ? correctCount / total : 0;
  if (ratio >= 1) {
    return {
      title: "Fellow",
      badgeColor: "text-[#00E5FF] border-[#00E5FF]/50 bg-[#00E5FF]/10",
      quip: `${correctCount}/${total}. Perfect cache hit rate across live YARBA telemetry.`,
    };
  }
  if (ratio >= 0.8) {
    return {
      title: "L7 Principal",
      badgeColor: "text-[#10B981] border-[#10B981]/50 bg-[#10B981]/10",
      quip: `${correctCount}/${total}. High signal-to-noise ratio — one minor miss.`,
    };
  }
  if (ratio >= 0.65) {
    return {
      title: "L6 Staff",
      badgeColor: "text-[#8B5CF6] border-[#8B5CF6]/50 bg-[#8B5CF6]/10",
      quip: `${correctCount}/${total}. Solid read across roles, systems, and credentials.`,
    };
  }
  if (ratio >= 0.35) {
    return {
      title: "L5 Senior",
      badgeColor: "text-amber-400 border-amber-400/50 bg-amber-400/10",
      quip: `${correctCount}/${total}. Decent warm-up — inspect the dossier and re-run.`,
    };
  }
  return {
    title: "L3 Intern",
    badgeColor: "text-rose-400 border-rose-400/50 bg-rose-400/10",
    quip: `${correctCount}/${total}. Cold cache detected — review the live profile and retry.`,
  };
}

export function MujaTrivia({ content }: MujaTriviaProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const isViewportActive = useViewportActive(containerRef);

  const questions = useMemo(() => buildTriviaQuestions(content), [content]);

  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_SECONDS);
  const timeLeftRef = useRef(QUESTION_TIME_SECONDS);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [finished, setFinished] = useState(false);

  const safeIndex = Math.min(questionIndex, Math.max(0, questions.length - 1));
  const currentQuestion = questions[safeIndex];
  const isAnswered = selectedOption !== null || timedOut;

  useEffect(() => {
    if (questions.length === 0 || finished || isAnswered || !isViewportActive) return;

    const timer = window.setInterval(() => {
      const next = timeLeftRef.current - 1;
      if (next <= 0) {
        timeLeftRef.current = 0;
        setTimeLeft(0);
        setTimedOut(true);
        setStreak(0);
      } else {
        timeLeftRef.current = next;
        setTimeLeft(next);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [finished, isAnswered, isViewportActive, questions.length]);

  if (questions.length === 0 || !currentQuestion) {
    return null;
  }

  function handleSelect(optionIndex: number) {
    if (isAnswered || finished || !currentQuestion) return;
    setSelectedOption(optionIndex);

    if (optionIndex === currentQuestion.correctIndex) {
      const nextStreak = streak + 1;
      const speedBonus = timeLeft * 10;
      const streakBonus = (nextStreak - 1) * 50;
      setScore((prev) => prev + 150 + speedBonus + streakBonus);
      setCorrectCount((prev) => prev + 1);
      setStreak(nextStreak);
      setBestStreak((prev) => Math.max(prev, nextStreak));
    } else {
      setStreak(0);
    }
  }

  function handleNext() {
    if (safeIndex + 1 >= questions.length) {
      setFinished(true);
      return;
    }
    setQuestionIndex((prev) => prev + 1);
    setSelectedOption(null);
    setTimedOut(false);
    timeLeftRef.current = QUESTION_TIME_SECONDS;
    setTimeLeft(QUESTION_TIME_SECONDS);
  }

  function handleRestart() {
    setQuestionIndex(0);
    setSelectedOption(null);
    setTimedOut(false);
    timeLeftRef.current = QUESTION_TIME_SECONDS;
    setTimeLeft(QUESTION_TIME_SECONDS);
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setBestStreak(0);
    setFinished(false);
  }

  if (finished) {
    const rank = computeRank(correctCount, questions.length);
    const accuracy = Math.round((correctCount / questions.length) * 100);

    return (
      <div
        ref={containerRef}
        className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 text-slate-100"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <p className="font-mono text-xs tracking-widest text-[#00E5FF] uppercase">
              {"LIVE DOSSIER BENCHMARK // REPORT"}
            </p>
            <h3 className="mt-1 text-2xl font-bold text-white">Engineering Rank Awarded</h3>
          </div>
          <span
            className={`inline-flex items-center rounded-lg border px-4 py-1.5 font-mono text-sm font-bold tracking-wide ${rank.badgeColor}`}
          >
            {rank.title}
          </span>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-300">{rank.quip}</p>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-[#070B14] p-3">
            <div className="font-mono text-[11px] text-slate-400">SCORE</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#00E5FF]">{score}</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#070B14] p-3">
            <div className="font-mono text-[11px] text-slate-400">ACCURACY</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#10B981]">
              {correctCount}/{questions.length} ({accuracy}%)
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#070B14] p-3">
            <div className="font-mono text-[11px] text-slate-400">BEST STREAK</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#8B5CF6]">{bestStreak}x</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#070B14] p-3">
            <div className="font-mono text-[11px] text-slate-400">RANK TIER</div>
            <div className="mt-1 font-mono text-base font-bold text-white">{rank.title}</div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-xs text-slate-400">
            Generated live from YARBA dossier telemetry ({questions.length} prompts)
          </span>
          <button
            type="button"
            onClick={handleRestart}
            className="cursor-pointer rounded-lg border border-[#00E5FF]/50 bg-[#00E5FF]/10 px-4 py-2 font-mono text-xs font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/20"
          >
            Re-run Benchmark
          </button>
        </div>
      </div>
    );
  }

  const timerPct = Math.max(0, Math.round((timeLeft / QUESTION_TIME_SECONDS) * 100));
  const isCorrect = selectedOption === currentQuestion.correctIndex;

  return (
    <div
      ref={containerRef}
      className="rounded-xl border border-slate-800 bg-[#0B1120] p-5 text-slate-100 sm:p-6"
    >
      {/* Telemetry header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 pb-4">
        <div>
          <p className="font-mono text-[11px] tracking-widest text-[#00E5FF] uppercase">
            {currentQuestion.tag}
          </p>
          <div className="mt-1 flex items-center gap-2 font-mono text-xs text-slate-400">
            <span>
              Q{safeIndex + 1}/{questions.length}
            </span>
            <span>·</span>
            <span>
              SCORE: <strong className="text-[#00E5FF]">{score}</strong>
            </span>
            <span>·</span>
            <span>
              STREAK: <strong className="text-[#8B5CF6]">{streak}x</strong>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="text-slate-400">TTL</span>
          <span
            className={`rounded border px-2 py-0.5 font-bold ${
              timeLeft <= 5 && !isAnswered
                ? "border-rose-500/60 bg-rose-500/15 text-rose-400"
                : "border-slate-700 bg-[#070B14] text-[#10B981]"
            }`}
          >
            {timeLeft}s
          </span>
        </div>
      </div>

      {/* Timer bar */}
      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full ${prefersReducedMotion ? "" : "transition-all duration-500"} ${
            timeLeft <= 5 ? "bg-rose-500" : "bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6]"
          }`}
          style={{ width: `${timerPct}%` }}
        />
      </div>

      {/* Question prompt */}
      <h3 className="mt-5 text-base font-semibold leading-snug text-white sm:text-lg">
        {currentQuestion.prompt}
      </h3>

      {/* Options */}
      <div className="mt-4 grid gap-2.5">
        {currentQuestion.options.map((option, idx) => {
          const letter = String.fromCharCode(65 + idx);
          let buttonStyle =
            "border-slate-800 bg-[#070B14] text-slate-200 hover:border-[#00E5FF]/50 hover:bg-slate-900/90";

          if (isAnswered) {
            if (idx === currentQuestion.correctIndex) {
              buttonStyle = "border-[#10B981] bg-[#10B981]/15 text-white";
            } else if (idx === selectedOption) {
              buttonStyle = "border-rose-500 bg-rose-500/15 text-rose-200";
            } else {
              buttonStyle = "border-slate-800/60 bg-[#070B14]/60 text-slate-500";
            }
          }

          return (
            <button
              key={`${currentQuestion.id}-${option}`}
              type="button"
              disabled={isAnswered}
              onClick={() => handleSelect(idx)}
              className={`flex w-full cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition disabled:cursor-default ${buttonStyle}`}
            >
              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-current/30 font-mono text-[11px] font-bold">
                {letter}
              </span>
              <span>{option}</span>
            </button>
          );
        })}
      </div>

      {/* Feedback & Next */}
      {isAnswered && (
        <div
          className={`mt-5 rounded-lg border p-4 ${
            isCorrect ? "border-[#10B981]/40 bg-[#10B981]/10" : "border-rose-500/40 bg-rose-500/10"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p
              className={`font-mono text-xs font-bold uppercase ${
                isCorrect ? "text-[#10B981]" : "text-rose-400"
              }`}
            >
              {timedOut
                ? "TIMEOUT // SLA EXCEEDED"
                : isCorrect
                  ? "PASS // VERIFIED"
                  : "ASSERTION FAILED"}
            </p>
            <button
              type="button"
              onClick={handleNext}
              className="cursor-pointer rounded-md border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-3.5 py-1.5 font-mono text-xs font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/25"
            >
              {safeIndex + 1 >= questions.length ? "View Final Rank →" : "Next Question →"}
            </button>
          </div>
          <p className="mt-2 text-sm font-medium text-white">
            {isCorrect ? currentQuestion.quipCorrect : currentQuestion.quipWrong}
          </p>
          <p className="mt-1 text-xs text-slate-300">{currentQuestion.fact}</p>
        </div>
      )}
    </div>
  );
}
