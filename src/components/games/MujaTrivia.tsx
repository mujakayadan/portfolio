import { useEffect, useState } from "react";

interface TriviaQuestion {
  id: string;
  tag: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  quipCorrect: string;
  quipWrong: string;
  fact: string;
}

interface RankTier {
  title: string;
  badgeColor: string;
  quip: string;
}

const QUESTION_TIME_SECONDS = 20;

const QUESTIONS: TriviaQuestion[] = [
  {
    id: "egg-sexing",
    tag: "NATURE SCIENTIFIC REPORTS // CV",
    prompt:
      "Muja's Nature Scientific Reports paper tackles non-invasive pre-incubation egg sexing using morphology + deep learning. What accuracy threshold did the pipeline clear?",
    options: [
      "~55% (barely beating a coin flip)",
      ">80% pre-incubation accuracy",
      "68% only after 14 days of incubation",
      "99.9% using handheld X-ray tomography",
    ],
    correctIndex: 1,
    quipCorrect: "Clean read. Pre-incubation >80% accuracy without cracking a single shell.",
    quipWrong: "Not quite — the pipeline cleared >80% accuracy before incubation even starts.",
    fact: "Published in Nature Scientific Reports, combining geometric morphometrics with neural classification for non-invasive avian sexing.",
  },
  {
    id: "tesla-ml",
    tag: "PRODUCTION ML // AUTONOMY",
    prompt:
      "At Tesla in Palo Alto, what production AI/ML problem domain has Muja engineered models for?",
    options: [
      "Autonomous perception & cabin monitoring models",
      "High-frequency Dogecoin arbitrage bots",
      "Supercharger parking lot reservation CRUD",
      "Legacy COBOL mainframe billing migrations",
    ],
    correctIndex: 0,
    quipCorrect: "Bullseye. Real-time perception & cabin monitoring under strict edge latency.",
    quipWrong: "Nope — Muja works on production AI/ML perception and cabin monitoring at Tesla.",
    fact: "Production perception pipelines demand tight quantization, low-latency inference, and rock-solid generalization across edge cases.",
  },
  {
    id: "genoformer",
    tag: "GENOMICS // FOUNDATION MODEL",
    prompt:
      "What core bioinformatics bottleneck is Muja's 'Genoformer' transformer architecture engineered to solve?",
    options: [
      "Rendering 3D protein ribbons in WebGL",
      "Cross-chip SNP representation & genomic imputation across heterogeneous arrays",
      "Compressing FASTQ files into PNG sprites",
      "Predicting coffee intake from git commit timestamps",
    ],
    correctIndex: 1,
    quipCorrect:
      "Exact match. Cross-chip SNP foundation modeling with attention over variant loci.",
    quipWrong:
      "Missed that locus — Genoformer is a cross-chip SNP foundation model for genomic imputation.",
    fact: "Different genotyping microarrays sample disjoint SNP subsets; Genoformer bridges those arrays with transformer attention.",
  },
  {
    id: "lean4-foliation",
    tag: "FORMAL METHODS // PHYSICS",
    prompt:
      "How did Muja machine-check his 5D/11D static foliation & orbifold unification derivations?",
    options: [
      "Hand-waved on a whiteboard with 'left as an exercise'",
      "Prompted an LLM and trusted vibes",
      "Formally verified in the Lean 4 theorem prover",
      "Tested with 3 random floats in Excel",
    ],
    correctIndex: 2,
    quipCorrect: "Q.E.D. If Lean 4's kernel accepts the proof term, there are zero hand-waves.",
    quipWrong: "Zero vibes allowed — the unification results are formally verified in Lean 4.",
    fact: "Lean 4 provides dependent type checking so every algebraic and geometric step in the 5D/11D foliation derivation is kernel-verified.",
  },
  {
    id: "yarba",
    tag: "SYSTEMS // FULL-STACK AI",
    prompt:
      "What is YARBA, the distributed AI platform Muja built and dogfoods to power this very portfolio?",
    options: [
      "Yet Another Rust Binary Assembler",
      "An AI resume & live portfolio content platform",
      "A Kubernetes YAML linter for Ruby apps",
      "A browser extension that hides Jira tickets",
    ],
    correctIndex: 1,
    quipCorrect: "Shipped and live. This portfolio hydrates directly from YARBA's public API.",
    quipWrong: "Plot twist: YARBA is Muja's AI resume & portfolio platform powering this site.",
    fact: "YARBA exposes a structured public portfolio API consumed at SSG build time and refreshed live in the browser.",
  },
  {
    id: "academics",
    tag: "CREDENTIALS // HONORS",
    prompt:
      "Which academic combo and national research honor belong on Muja's engineering dossier?",
    options: [
      "1 bootcamp certificate + a hackathon sticker",
      "2 M.S. degrees (University of Padua & MIU) + TUBITAK award",
      "Ph.D. in Medieval Cartography + Fields Medal",
      "Self-taught exclusively via StackOverflow copy-paste",
    ],
    correctIndex: 1,
    quipCorrect: "Verified. Dual M.S. across Italy & the US, plus the TUBITAK Regional Award.",
    quipWrong: "Check the transcript: 2 M.S. degrees (University of Padua & MIU) + TUBITAK award.",
    fact: "Dual graduate training spanning European mathematical/scientific rigor (University of Padua) and US CS systems (MIU), plus TUBITAK recognition.",
  },
];

function computeRank(correctCount: number): RankTier {
  if (correctCount >= 6) {
    return {
      title: "Fellow",
      badgeColor: "text-[#00E5FF] border-[#00E5FF]/50 bg-[#00E5FF]/10",
      quip: "6/6. You read the papers, checked the Lean 4 proofs, and inspected the network tab. Instant L8+ hire.",
    };
  }
  if (correctCount === 5) {
    return {
      title: "L7 Principal",
      badgeColor: "text-[#10B981] border-[#10B981]/50 bg-[#10B981]/10",
      quip: "5/6. Sharp signal-to-noise ratio. One minor cache miss, still ready to lead architecture review.",
    };
  }
  if (correctCount === 4) {
    return {
      title: "L6 Staff",
      badgeColor: "text-[#8B5CF6] border-[#8B5CF6]/50 bg-[#8B5CF6]/10",
      quip: "4/6. Solid systems intuition across ML, formal proofs, and production infra.",
    };
  }
  if (correctCount >= 2) {
    return {
      title: "L5 Senior",
      badgeColor: "text-amber-400 border-amber-400/50 bg-amber-400/10",
      quip: "Respectable throughput. Skim /papers after this and you will clear Staff on the next run.",
    };
  }
  return {
    title: "L3 Intern",
    badgeColor: "text-rose-400 border-rose-400/50 bg-rose-400/10",
    quip: "Cold start detected. Warm up your cache with Muja's research dossier and re-benchmark.",
  };
}

export function MujaTrivia() {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_SECONDS);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [finished, setFinished] = useState(false);

  const currentQuestion = QUESTIONS[questionIndex];
  const isAnswered = selectedOption !== null || timedOut;

  useEffect(() => {
    if (finished || isAnswered) return;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setTimedOut(true);
          setStreak(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [finished, isAnswered]);

  function handleSelect(optionIndex: number) {
    if (isAnswered || finished) return;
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
    if (questionIndex + 1 >= QUESTIONS.length) {
      setFinished(true);
      return;
    }
    setQuestionIndex((prev) => prev + 1);
    setSelectedOption(null);
    setTimedOut(false);
    setTimeLeft(QUESTION_TIME_SECONDS);
  }

  function handleRestart() {
    setQuestionIndex(0);
    setSelectedOption(null);
    setTimedOut(false);
    setTimeLeft(QUESTION_TIME_SECONDS);
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setBestStreak(0);
    setFinished(false);
  }

  if (finished) {
    const rank = computeRank(correctCount);
    const accuracy = Math.round((correctCount / QUESTIONS.length) * 100);

    return (
      <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <p className="font-mono text-xs tracking-widest text-[#00E5FF] uppercase">
              {"BENCHMARK COMPLETE // TELEMETRY REPORT"}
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
              {correctCount}/{QUESTIONS.length} ({accuracy}%)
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
            Scale: L3 Intern → L5 Senior → L6 Staff → L7 Principal → Fellow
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
    <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5 sm:p-6 text-slate-100">
      {/* Telemetry header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 pb-4">
        <div>
          <p className="font-mono text-[11px] tracking-widest text-[#00E5FF] uppercase">
            {currentQuestion.tag}
          </p>
          <div className="mt-1 flex items-center gap-2 font-mono text-xs text-slate-400">
            <span>
              Q{questionIndex + 1}/{QUESTIONS.length}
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
          className={`h-full transition-all duration-500 ${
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
              key={option}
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
              {questionIndex + 1 >= QUESTIONS.length ? "View Final Rank →" : "Next Question →"}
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
