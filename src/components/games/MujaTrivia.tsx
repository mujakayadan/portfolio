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

import { buildTriviaQuestions } from "./dossier";

export { buildTriviaQuestions };

function computeRank(correctCount: number, total: number): RankTier {
  const ratio = total > 0 ? correctCount / total : 0;
  if (ratio >= 1) {
    return {
      title: "Fellow",
      badgeColor: "text-[#00E5FF] border-[#00E5FF]/50 bg-[#00E5FF]/10",
      quip: `${correctCount}/${total}. You may know me better than my autocomplete.`,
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

  const [round, setRound] = useState(0);
  const questions = useMemo(() => buildTriviaQuestions(content, round), [content, round]);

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
    setRound((r) => r + 1);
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
              {"DOSSIER QUIZ // RESULTS"}
            </p>
            <h3 className="mt-1 text-2xl font-bold text-white">Your dossier score</h3>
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
            From my projects, travels and other side quests ({questions.length} prompts)
          </span>
          <button
            type="button"
            onClick={handleRestart}
            className="cursor-pointer rounded-lg border border-[#00E5FF]/50 bg-[#00E5FF]/10 px-4 py-2 font-mono text-xs font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/20"
          >
            Deal another round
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
          <span className="text-slate-400">Time</span>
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
              {timedOut ? "Time’s up" : isCorrect ? "Correct" : "Plot twist"}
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
