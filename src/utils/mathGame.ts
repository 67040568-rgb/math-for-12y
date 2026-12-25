export type Operator = '+' | '−' | '×';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  grade: string;
  addMax: number;
  subMax: number;
  mulMin: number;
  mulMax: number;
}

export const DIFFICULTIES: DifficultyConfig[] = [
  {
    id: 'easy',
    label: 'ง่าย',
    grade: 'ป.1–ป.2',
    addMax: 15,
    subMax: 15,
    mulMin: 2,
    mulMax: 5,
  },
  {
    id: 'medium',
    label: 'ปานกลาง',
    grade: 'ป.3–ป.4',
    addMax: 35,
    subMax: 35,
    mulMin: 2,
    mulMax: 9,
  },
  {
    id: 'hard',
    label: 'ท้าทาย',
    grade: 'ป.5–ป.6',
    addMax: 80,
    subMax: 80,
    mulMin: 3,
    mulMax: 12,
  },
];

export const GAME_DURATION_SECONDS = 60;
export const POINTS_PER_CORRECT = 10;
export const HIGH_SCORE_STORAGE_KEY = 'quick_math_high_score_v1';

export interface MathQuestion {
  id: string;
  a: number;
  b: number;
  operator: Operator;
  answer: number;
  choices: number[];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function generateDistractors(
  answer: number,
  a: number,
  b: number,
  operator: Operator
): number[] {
  const candidates = new Set<number>();

  // Plausible arithmetic slips first
  if (operator === '×') {
    candidates.add(a * (b + 1));
    if (b > 1) candidates.add(a * (b - 1));
    candidates.add((a + 1) * b);
    if (a > 1) candidates.add((a - 1) * b);
  } else {
    candidates.add(answer + 1);
    candidates.add(answer - 1);
    candidates.add(answer + 2);
    candidates.add(answer - 2);
    candidates.add(answer + 10);
    candidates.add(answer - 10);
  }

  candidates.add(answer + randomInt(1, 5));
  candidates.add(answer - randomInt(1, 5));

  const valid = Array.from(candidates).filter(
    (num) => num !== answer && num >= 0 && Number.isInteger(num)
  );

  const selected = new Set<number>();
  for (const num of shuffleArray(valid)) {
    if (selected.size >= 3) break;
    selected.add(num);
  }

  // Safety net to always guarantee 3 unique non-negative distractors
  let offset = 1;
  while (selected.size < 3) {
    const plus = answer + offset;
    if (plus !== answer && !selected.has(plus)) {
      selected.add(plus);
    }
    if (selected.size < 3) {
      const minus = answer - offset;
      if (minus >= 0 && minus !== answer && !selected.has(minus)) {
        selected.add(minus);
      }
    }
    offset++;
  }

  return Array.from(selected);
}

export function generateQuestion(
  difficulty: Difficulty,
  previousSignature?: string
): MathQuestion {
  const config =
    DIFFICULTIES.find((item) => item.id === difficulty) ?? DIFFICULTIES[1];
  const operators: Operator[] = ['+', '−', '×'];

  let a = 0;
  let b = 0;
  let operator: Operator = '+';
  let answer = 0;
  let signature = '';

  for (let attempt = 0; attempt < 10; attempt++) {
    operator = operators[randomInt(0, operators.length - 1)];

    if (operator === '+') {
      a = randomInt(1, config.addMax);
      b = randomInt(1, config.addMax);
      answer = a + b;
    } else if (operator === '−') {
      a = randomInt(2, config.subMax);
      b = randomInt(1, a); // Always keep non-negative answers for elementary kids
      answer = a - b;
    } else {
      a = randomInt(config.mulMin, config.mulMax);
      b = randomInt(config.mulMin, config.mulMax);
      answer = a * b;
    }

    signature = `${a}${operator}${b}`;
    if (signature !== previousSignature) break;
  }

  const distractors = generateDistractors(answer, a, b, operator);
  const choices = shuffleArray([answer, ...distractors]);

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    a,
    b,
    operator,
    answer,
    choices,
  };
}

export function loadHighScore(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(score: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(Math.max(0, score)));
  } catch {
    // Ignore storage quota or private mode failures gracefully
  }
}
