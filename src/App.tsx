import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Home,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DIFFICULTIES,
  GAME_DURATION_SECONDS,
  POINTS_PER_CORRECT,
  type Difficulty,
  type MathQuestion,
  type Operator,
  generateQuestion,
  loadHighScore,
  saveHighScore,
} from './utils/mathGame';
import {
  playCompleteSound,
  playCorrectSound,
  playStartSound,
  playTickSound,
  playWrongSound,
} from './utils/sound';

type GameState = 'TITLE' | 'PLAYING' | 'GAME_OVER';

type FeedbackState = {
  type: 'correct' | 'wrong';
  selectedValue: number;
  correctValue: number;
  key: number;
} | null;

const OPERATOR_STYLE: Record<Operator, { bg: string; text: string; label: string }> = {
  '+': { bg: 'bg-sky-100', text: 'text-sky-700', label: 'บวก' },
  '−': { bg: 'bg-amber-100', text: 'text-amber-700', label: 'ลบ' },
  '×': { bg: 'bg-emerald-100', text: 'text-emerald-700', label: 'คูณ' },
};

const FEEDBACK_DELAY_MS = 280;

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [highScore, setHighScore] = useState<number>(() => loadHighScore());
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const [timeLeft, setTimeLeft] = useState<number>(GAME_DURATION_SECONDS);
  const [score, setScore] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [wrongCount, setWrongCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [question, setQuestion] = useState<MathQuestion>(() => generateQuestion('medium'));
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const endTimeRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const nextQuestionTimeoutRef = useRef<number | null>(null);
  const lastTickSecondRef = useRef<number>(GAME_DURATION_SECONDS);
  const scoreRef = useRef<number>(0);
  const feedbackKeyRef = useRef<number>(0);
  const isTransitioningRef = useRef<boolean>(false);
  const soundEnabledRef = useRef<boolean>(true);
  const highScoreRef = useRef<number>(highScore);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    highScoreRef.current = highScore;
  }, [highScore]);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  const clearTimers = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (nextQuestionTimeoutRef.current !== null) {
      window.clearTimeout(nextQuestionTimeoutRef.current);
      nextQuestionTimeoutRef.current = null;
    }
    endTimeRef.current = null;
    isTransitioningRef.current = false;
  }, []);

  const finishGame = useCallback(() => {
    clearTimers();
    const finalScore = scoreRef.current;
    const prevBest = highScoreRef.current;
    const beaten = finalScore > prevBest && finalScore > 0;

    if (finalScore > prevBest) {
      setHighScore(finalScore);
      saveHighScore(finalScore);
    }

    setIsNewRecord(beaten);
    setTimeLeft(0);
    setFeedback(null);
    setGameState('GAME_OVER');

    if (soundEnabledRef.current) {
      playCompleteSound(beaten);
    }
  }, [clearTimers]);

  const startGame = useCallback(
    (selectedDifficulty?: Difficulty) => {
      const targetDifficulty = selectedDifficulty ?? difficulty;
      clearTimers();

      setDifficulty(targetDifficulty);
      setScore(0);
      scoreRef.current = 0;
      setCorrectCount(0);
      setWrongCount(0);
      setStreak(0);
      setIsNewRecord(false);
      setFeedback(null);
      setTimeLeft(GAME_DURATION_SECONDS);
      lastTickSecondRef.current = GAME_DURATION_SECONDS;
      setQuestion(generateQuestion(targetDifficulty));
      setGameState('PLAYING');

      if (soundEnabledRef.current) {
        playStartSound();
      }

      const endAt = Date.now() + GAME_DURATION_SECONDS * 1000;
      endTimeRef.current = endAt;

      timerIntervalRef.current = window.setInterval(() => {
        if (endTimeRef.current === null) return;
        const remainingMs = endTimeRef.current - Date.now();
        const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));

        if (
          remainingSec > 0 &&
          remainingSec <= 5 &&
          remainingSec < lastTickSecondRef.current
        ) {
          lastTickSecondRef.current = remainingSec;
          if (soundEnabledRef.current) {
            playTickSound();
          }
        }

        setTimeLeft(remainingSec);

        if (remainingMs <= 0) {
          finishGame();
        }
      }, 100);
    },
    [clearTimers, difficulty, finishGame]
  );

  const returnToTitle = useCallback(() => {
    clearTimers();
    setFeedback(null);
    setGameState('TITLE');
    setTimeLeft(GAME_DURATION_SECONDS);
  }, [clearTimers]);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  const handleSelectAnswer = useCallback(
    (choice: number) => {
      if (gameState !== 'PLAYING' || isTransitioningRef.current) return;
      isTransitioningRef.current = true;

      const isCorrect = choice === question.answer;
      feedbackKeyRef.current += 1;

      setFeedback({
        type: isCorrect ? 'correct' : 'wrong',
        selectedValue: choice,
        correctValue: question.answer,
        key: feedbackKeyRef.current,
      });

      if (isCorrect) {
        setScore((prev) => {
          const next = prev + POINTS_PER_CORRECT;
          scoreRef.current = next;
          return next;
        });
        setCorrectCount((prev) => prev + 1);
        setStreak((prev) => prev + 1);
        if (soundEnabledRef.current) {
          playCorrectSound();
        }
      } else {
        setWrongCount((prev) => prev + 1);
        setStreak(0);
        if (soundEnabledRef.current) {
          playWrongSound();
        }
      }

      const currentSig = `${question.a}${question.operator}${question.b}`;
      nextQuestionTimeoutRef.current = window.setTimeout(() => {
        nextQuestionTimeoutRef.current = null;
        if (endTimeRef.current === null || endTimeRef.current - Date.now() <= 0) {
          finishGame();
          return;
        }
        setFeedback(null);
        setQuestion(generateQuestion(difficulty, currentSig));
        isTransitioningRef.current = false;
      }, FEEDBACK_DELAY_MS);
    },
    [difficulty, finishGame, gameState, question]
  );

  // Keyboard shortcuts (1-4 to pick choices, Enter to start/restart)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (gameState === 'PLAYING') {
        const indexMap: Record<string, number> = {
          '1': 0,
          '2': 1,
          '3': 2,
          '4': 3,
        };
        const idx = indexMap[event.key];
        if (idx !== undefined && question.choices[idx] !== undefined) {
          event.preventDefault();
          handleSelectAnswer(question.choices[idx]);
        }
      } else if (event.key === 'Enter') {
        event.preventDefault();
        startGame();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, handleSelectAnswer, question.choices, startGame]);

  const totalAnswered = correctCount + wrongCount;
  const accuracy = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;
  const progressPercent = Math.max(0, Math.min(100, (timeLeft / GAME_DURATION_SECONDS) * 100));

  const timerTone =
    timeLeft <= 10
      ? { text: 'text-rose-600', bar: 'bg-rose-500' }
      : timeLeft <= 20
        ? { text: 'text-amber-600', bar: 'bg-amber-500' }
        : { text: 'text-sky-700', bar: 'bg-sky-500' };

  const currentOpStyle = OPERATOR_STYLE[question.operator];
  const activeDifficulty =
    DIFFICULTIES.find((item) => item.id === difficulty) ?? DIFFICULTIES[1];

  const encouragingMessage =
    score >= 150
      ? 'เก่งมากๆ เลย! คิดเลขไวสุดยอด'
      : score >= 80
        ? 'ยอดเยี่ยม! ฝึกอีกนิดจะยิ่งไวขึ้น'
        : score >= 30
          ? 'ดีมากเลย! ลองเล่นอีกครั้งเพื่อทำสถิติใหม่'
          : 'เริ่มต้นได้ดีมาก สู้ๆ นะ ลองเล่นอีกรอบกัน!';

  return (
    <div className="min-h-dvh w-full flex flex-col items-center justify-center px-4 py-5 sm:py-8">
      {/* Subtle full-viewport feedback flash when answering */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 transition-opacity duration-200 ${
          feedback?.type === 'correct'
            ? 'bg-emerald-400/18 opacity-100'
            : feedback?.type === 'wrong'
              ? 'bg-rose-500/18 opacity-100'
              : 'opacity-0'
        }`}
      />

      <main className="relative z-10 w-full max-w-[540px]">
        {/* ==================== TITLE SCREEN ==================== */}
        {gameState === 'TITLE' && (
          <section className="animate-qm-pop bg-white rounded-[28px] border-2 border-sky-100 shadow-[0_18px_40px_-18px_rgba(37,99,235,0.22)] p-6 sm:p-9 text-center">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-700 tabular-nums">
                <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                <span>สถิติสูงสุด {highScore}</span>
              </div>
              <button
                type="button"
                onClick={() => setSoundEnabled((prev) => !prev)}
                aria-label={soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-600 hover:bg-sky-50 hover:text-sky-700 transition-colors cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </button>
            </div>

            {/* Playful geometric operator emblem */}
            <div className="inline-flex items-center justify-center gap-2.5 mb-5" aria-hidden="true">
              <span className="font-display w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-sky-500 text-white text-3xl font-bold flex items-center justify-center shadow-[0_6px_0_#1d4ed8]">
                +
              </span>
              <span className="font-display w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-amber-400 text-slate-900 text-3xl font-bold flex items-center justify-center shadow-[0_6px_0_#d97706]">
                −
              </span>
              <span className="font-display w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-emerald-500 text-white text-3xl font-bold flex items-center justify-center shadow-[0_6px_0_#15803d]">
                ×
              </span>
            </div>

            <h1 className="font-display text-4xl sm:text-[42px] font-bold tracking-tight text-slate-900 leading-tight mb-2 [text-wrap:balance]">
              คิดเลขเร็วสนุก
            </h1>
            <p className="text-slate-600 text-base sm:text-lg mb-2">
              ฝึกบวก ลบ คูณ ให้คล่องและไวใน 60 วินาที
            </p>
            <p className="text-xs sm:text-sm text-slate-500 mb-7 tabular-nums">
              60 วินาที · ตอบถูก +10 คะแนน · บันทึกคะแนนสูงสุดอัตโนมัติ
            </p>

            {/* Difficulty selector (interactive segmented buttons) */}
            <div className="mb-7">
              <div className="text-sm font-semibold text-slate-700 mb-2.5">
                เลือกระดับความยาก
              </div>
              <div
                role="radiogroup"
                aria-label="เลือกระดับความยาก"
                className="grid grid-cols-3 gap-2 p-1.5 bg-sky-50 rounded-2xl border border-sky-100"
              >
                {DIFFICULTIES.map((level) => {
                  const active = difficulty === level.id;
                  return (
                    <button
                      key={level.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setDifficulty(level.id)}
                      className={`py-2.5 px-2 rounded-xl transition-all duration-150 cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white text-blue-700 shadow-sm font-bold'
                          : 'text-slate-600 hover:text-slate-900 font-medium'
                      }`}
                    >
                      <div className="text-sm sm:text-base leading-tight">{level.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {level.grade}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => startGame()}
              className="w-full min-h-[64px] rounded-2xl bg-blue-600 hover:bg-blue-700 active:translate-y-0.5 text-white font-bold text-xl sm:text-2xl shadow-[0_6px_0_#1e40af] active:shadow-[0_2px_0_#1e40af] transition-all flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Play className="w-6 h-6 fill-current" />
              <span>เริ่มเกม</span>
            </button>
          </section>
        )}

        {/* ==================== PLAYING SCREEN ==================== */}
        {gameState === 'PLAYING' && (
          <section className="flex flex-col gap-4 sm:gap-5">
            {/* Compact Top HUD */}
            <header className="bg-white rounded-2xl border-2 border-sky-100 shadow-sm px-4 py-3 sm:px-5 sm:py-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={returnToTitle}
                    aria-label="กลับหน้าแรก"
                    className="w-10 h-10 -ml-1.5 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer shrink-0"
                  >
                    <Home className="w-5 h-5" />
                  </button>
                  <div className={`flex items-center gap-1.5 font-display text-2xl sm:text-3xl font-bold tabular-nums ${timerTone.text}`}>
                    <Clock className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                    <span>{timeLeft}</span>
                    <span className="font-sans text-xs sm:text-sm font-semibold text-slate-500 ml-0.5">
                      วิ
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-[11px] font-semibold text-slate-500 leading-none mb-0.5">
                      คะแนน
                    </div>
                    <div className="font-display text-2xl sm:text-3xl font-bold text-blue-700 leading-none tabular-nums">
                      {score}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((prev) => !prev)}
                    aria-label={soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
                    className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer shrink-0"
                  >
                    {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              {/* 60s visual countdown bar */}
              <div
                className="mt-3 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden"
                role="progressbar"
                aria-label="เวลาที่เหลือ"
                aria-valuenow={timeLeft}
                aria-valuemin={0}
                aria-valuemax={GAME_DURATION_SECONDS}
              >
                <div
                  className={`h-full rounded-full transition-[width] duration-150 ease-linear ${timerTone.bar}`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </header>

            {/* Large Question Card */}
            <div
              key={question.id}
              className={`relative bg-white rounded-[28px] border-2 px-5 py-8 sm:px-8 sm:py-11 text-center shadow-[0_14px_32px_-16px_rgba(15,23,42,0.16)] transition-colors duration-150 ${
                feedback?.type === 'correct'
                  ? 'border-emerald-500 bg-emerald-50/70'
                  : feedback?.type === 'wrong'
                    ? 'border-rose-500 bg-rose-50/70 animate-qm-shake'
                    : 'border-sky-100 animate-qm-pop'
              }`}
            >
              {/* Subtle top info line (unboxed metadata) */}
              <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-slate-500 mb-5 tabular-nums">
                <span className={`${currentOpStyle.text}`}>โจทย์{currentOpStyle.label}</span>
                <span aria-hidden="true">·</span>
                <span>ระดับ{activeDifficulty.label}</span>
                {streak >= 2 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-600">ตอบถูกต่อเนื่อง {streak}</span>
                  </>
                )}
              </div>

              {/* Giant equation */}
              <div
                className="font-display flex items-center justify-center gap-3 sm:gap-5 text-5xl sm:text-7xl font-bold text-slate-900 tabular-nums select-none leading-none min-h-[72px] sm:min-h-[88px]"
                aria-live="polite"
              >
                <span>{question.a}</span>
                <span
                  className={`inline-flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 rounded-2xl text-4xl sm:text-5xl ${currentOpStyle.bg} ${currentOpStyle.text}`}
                >
                  {question.operator}
                </span>
                <span>{question.b}</span>
                <span className="text-slate-400">=</span>
                <span className="text-blue-600">?</span>
              </div>

              {/* Clear non-hue-only feedback banner */}
              <div className="h-7 mt-5 flex items-center justify-center">
                {feedback?.type === 'correct' && (
                  <div
                    key={feedback.key}
                    className="animate-qm-float inline-flex items-center gap-1.5 text-emerald-700 font-bold text-base sm:text-lg"
                  >
                    <Check className="w-5 h-5 stroke-[3]" />
                    <span>ถูกต้อง! +{POINTS_PER_CORRECT} คะแนน</span>
                  </div>
                )}
                {feedback?.type === 'wrong' && (
                  <div
                    key={feedback.key}
                    className="animate-qm-float inline-flex items-center gap-1.5 text-rose-700 font-bold text-base sm:text-lg tabular-nums"
                  >
                    <X className="w-5 h-5 stroke-[3]" />
                    <span>ยังไม่ถูกนะ · คำตอบคือ {feedback.correctValue}</span>
                  </div>
                )}
              </div>
            </div>

            {/* 4 Big Mobile-First Answer Buttons (2x2 grid) */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {question.choices.map((choice, index) => {
                const isSelected = feedback?.selectedValue === choice;
                const isCorrectChoice = choice === question.answer;

                let buttonClass =
                  'bg-white text-slate-900 border-sky-200 border-b-sky-300 hover:bg-sky-50 hover:border-sky-300 active:translate-y-0.5 active:border-b-2';

                if (feedback) {
                  if (feedback.type === 'correct' && isSelected) {
                    buttonClass =
                      'bg-emerald-500 text-white border-emerald-600 border-b-emerald-700 scale-[1.02]';
                  } else if (feedback.type === 'wrong' && isSelected) {
                    buttonClass =
                      'bg-rose-500 text-white border-rose-600 border-b-rose-700';
                  } else if (feedback.type === 'wrong' && isCorrectChoice) {
                    buttonClass =
                      'bg-emerald-50 text-emerald-800 border-emerald-400 border-b-emerald-500';
                  } else {
                    buttonClass =
                      'bg-white/70 text-slate-400 border-slate-200 border-b-slate-200';
                  }
                }

                return (
                  <button
                    key={`${question.id}-${index}`}
                    type="button"
                    disabled={feedback !== null}
                    onClick={() => handleSelectAnswer(choice)}
                    className={`relative font-display min-h-[92px] sm:min-h-[108px] rounded-2xl border-2 border-b-[6px] text-4xl sm:text-5xl font-bold tabular-nums transition-all duration-150 flex items-center justify-center cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-400/50 ${buttonClass}`}
                  >
                    <span className="hidden sm:inline font-sans absolute top-2.5 left-3.5 text-xs font-semibold opacity-40">
                      {index + 1}
                    </span>
                    <span>{choice}</span>
                  </button>
                );
              })}
            </div>

            {/* Quiet footer hint */}
            <p className="text-center text-xs text-slate-500 tabular-nums">
              สถิติสูงสุด {highScore} · ตอบถูก {correctCount} ข้อ
            </p>
          </section>
        )}

        {/* ==================== GAME OVER / SUMMARY SCREEN ==================== */}
        {gameState === 'GAME_OVER' && (
          <section className="animate-qm-bounce-in bg-white rounded-[28px] border-2 border-sky-100 shadow-[0_18px_40px_-18px_rgba(37,99,235,0.22)] p-6 sm:p-9 text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-amber-100 text-amber-500 mb-4 shadow-[0_6px_0_#fde68a]">
              <Trophy className="w-10 h-10 stroke-[2.2]" />
            </div>

            {isNewRecord && (
              <div className="text-sm sm:text-base font-extrabold text-amber-600 mb-1">
                ทำลายสถิติใหม่!
              </div>
            )}

            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 mb-1.5">
              หมดเวลาแล้ว!
            </h2>
            <p className="text-slate-600 text-sm sm:text-base mb-6">
              {encouragingMessage}
            </p>

            {/* Primary Score Display */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="rounded-2xl bg-blue-50 border-2 border-blue-100 py-5 px-3">
                <div className="text-xs sm:text-sm font-semibold text-blue-700 mb-1">
                  คะแนนรวม
                </div>
                <div className="font-display text-4xl sm:text-5xl font-bold text-blue-700 tabular-nums leading-none">
                  {score}
                </div>
              </div>

              <div className="rounded-2xl bg-amber-50 border-2 border-amber-100 py-5 px-3">
                <div className="text-xs sm:text-sm font-semibold text-amber-700 mb-1">
                  คะแนนสูงสุด
                </div>
                <div className="font-display text-4xl sm:text-5xl font-bold text-amber-600 tabular-nums leading-none">
                  {highScore}
                </div>
              </div>
            </div>

            {/* Clean 3-column breakdown */}
            <div className="grid grid-cols-3 divide-x divide-slate-200 border-y border-slate-100 py-4 mb-7 tabular-nums">
              <div>
                <div className="font-display text-2xl font-bold text-emerald-600 leading-none mb-1">
                  {correctCount}
                </div>
                <div className="text-xs font-medium text-slate-500">ตอบถูก</div>
              </div>
              <div>
                <div className="font-display text-2xl font-bold text-rose-600 leading-none mb-1">
                  {wrongCount}
                </div>
                <div className="text-xs font-medium text-slate-500">ตอบผิด</div>
              </div>
              <div>
                <div className="font-display text-2xl font-bold text-slate-800 leading-none mb-1">
                  {accuracy}%
                </div>
                <div className="text-xs font-medium text-slate-500">ความแม่นยำ</div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => startGame()}
                className="w-full min-h-[60px] rounded-2xl bg-blue-600 hover:bg-blue-700 active:translate-y-0.5 text-white font-bold text-xl shadow-[0_6px_0_#1e40af] active:shadow-[0_2px_0_#1e40af] transition-all flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5 stroke-[2.5]" />
                <span>เล่นอีกครั้ง</span>
              </button>

              <button
                type="button"
                onClick={returnToTitle}
                className="w-full min-h-[48px] rounded-2xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-semibold text-base transition-colors cursor-pointer"
              >
                กลับหน้าแรก / เปลี่ยนระดับ
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
