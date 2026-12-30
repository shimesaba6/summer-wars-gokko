import { AnswerType, GradeId, MathProblem } from '../types/game';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randNonZero(min: number, max: number): number {
  let n = 0;
  while (n === 0) {
    n = randInt(min, max);
  }
  return n;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function lcm(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b);
}

export function reduceFraction(num: number, den: number): { num: number; den: number } {
  if (den === 0) throw new Error('Division by zero in fraction');
  const sign = den < 0 ? -1 : 1;
  const g = gcd(num, den);
  return {
    num: (num * sign) / g,
    den: (den * sign) / g,
  };
}

function formatDecimalFromScaled(value: number, scale: number): string {
  const negative = value < 0;
  const abs = Math.abs(Math.round(value));
  const intPart = Math.floor(abs / scale);
  const fracPart = abs % scale;
  if (fracPart === 0) {
    return `${negative && intPart > 0 ? '-' : ''}${intPart}`;
  }
  const digits = String(scale).length - 1;
  const fracStr = String(fracPart).padStart(digits, '0').replace(/0+$/, '');
  return `${negative ? '-' : ''}${intPart}.${fracStr}`;
}

interface PolyTerm {
  coeff: number;
  sym: string;
}

function formatPoly(terms: PolyTerm[]): string {
  const nonZero = terms.filter((t) => t.coeff !== 0);
  if (nonZero.length === 0) return '0';
  return nonZero
    .map((t, idx) => {
      const abs = Math.abs(t.coeff);
      const isNeg = t.coeff < 0;
      const body =
        t.sym === ''
          ? `${abs}`
          : abs === 1
            ? t.sym
            : `${abs}${t.sym}`;
      if (idx === 0) {
        return isNeg ? `-${body}` : body;
      }
      return isNeg ? ` - ${body}` : ` + ${body}`;
    })
    .join('');
}

function formatSignedParen(n: number): string {
  return n < 0 ? `(${n})` : `${n}`;
}

function formatComplex(re: number, im: number): string {
  return formatPoly([
    { coeff: re, sym: '' },
    { coeff: im, sym: 'i' },
  ]);
}

function buildHint(answerType: AnswerType, answer: string): string {
  if (answerType === 'fraction') {
    return '分数は a/b の形式で入力（約分すること・負の数は -a/b）';
  }
  if (answerType === 'decimal') {
    return '小数は半角数字と . で入力（例: 3.5）';
  }
  if (answer.startsWith('-')) {
    return '半角数字で入力（負の数は - を先頭につける）';
  }
  return '半角数字で整数を入力';
}

// =========================================================
// Grade Generators
// =========================================================

function genE1(): MathProblem {
  const mode = pick(['add1', 'subBorrow', 'addSubTeens'] as const);
  if (mode === 'add1') {
    const a = randInt(3, 9);
    const b = randInt(3, 9);
    const ans = a + b;
    return {
      grade: 'e1',
      category: 'たし算',
      promptText: 'つぎの けいさんを しよう！',
      latex: `${a} + ${b} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: '半角数字で入力',
      explanation: `${a} + ${b} = ${ans}`,
    };
  }
  if (mode === 'subBorrow') {
    const b = randInt(3, 9);
    const ans = randInt(2, 9);
    const a = b + ans; // 11..18 mostly
    return {
      grade: 'e1',
      category: 'ひき算',
      promptText: 'つぎの けいさんを しよう！',
      latex: `${a} - ${b} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: '半角数字で入力',
      explanation: `${a} - ${b} = ${ans}`,
    };
  }
  const isAdd = Math.random() < 0.5;
  if (isAdd) {
    const a = randInt(10, 14);
    const b = randInt(2, 20 - a);
    const ans = a + b;
    return {
      grade: 'e1',
      category: 'たし算',
      promptText: 'つぎの けいさんを しよう！',
      latex: `${a} + ${b} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: '半角数字で入力',
      explanation: `${a} + ${b} = ${ans}`,
    };
  } else {
    const a = randInt(13, 19);
    const b = randInt(2, a - 10);
    const ans = a - b;
    return {
      grade: 'e1',
      category: 'ひき算',
      promptText: 'つぎの けいさんを しよう！',
      latex: `${a} - ${b} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: '半角数字で入力',
      explanation: `${a} - ${b} = ${ans}`,
    };
  }
}

function genE2(): MathProblem {
  const mode = pick(['add2', 'sub2', 'kuku'] as const);
  if (mode === 'add2') {
    const a = randInt(16, 58);
    const b = randInt(14, 98 - a);
    const ans = a + b;
    return {
      grade: 'e2',
      category: '2桁のたし算',
      promptText: '次の計算の答えを求めよう！',
      latex: `${a} + ${b} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: '半角数字で入力',
      explanation: `${a} + ${b} = ${ans}`,
    };
  }
  if (mode === 'sub2') {
    const a = randInt(42, 95);
    const b = randInt(14, a - 12);
    const ans = a - b;
    return {
      grade: 'e2',
      category: '2桁のひき算',
      promptText: '次の計算の答えを求めよう！',
      latex: `${a} - ${b} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: '半角数字で入力',
      explanation: `${a} - ${b} = ${ans}`,
    };
  }
  const a = randInt(3, 9);
  const b = randInt(3, 9);
  const ans = a * b;
  return {
    grade: 'e2',
    category: '九九（かけ算）',
    promptText: '次の計算の答えを求めよう！',
    latex: `${a} \\times ${b} = \\text{?}`,
    answer: `${ans}`,
    answerType: 'integer',
    hint: '半角数字で入力',
    explanation: `${a} × ${b} = ${ans}`,
  };
}

function genE3(): MathProblem {
  const mode = pick(['addSub3', 'mul2x1', 'divKuku'] as const);
  if (mode === 'addSub3') {
    const isAdd = Math.random() < 0.5;
    if (isAdd) {
      const a = randInt(12, 58) * 10 + pick([0, 0, 5]);
      const b = randInt(12, 39) * 10 + pick([0, 0, 5]);
      const ans = a + b;
      return {
        grade: 'e3',
        category: '3桁のたし算',
        promptText: '次の計算をせよ。',
        latex: `${a} + ${b} = \\text{?}`,
        answer: `${ans}`,
        answerType: 'integer',
        hint: '半角数字で入力',
        explanation: `${a} + ${b} = ${ans}`,
      };
    } else {
      const a = randInt(35, 89) * 10;
      const b = randInt(12, Math.floor(a / 10) - 11) * 10;
      const ans = a - b;
      return {
        grade: 'e3',
        category: '3桁のひき算',
        promptText: '次の計算をせよ。',
        latex: `${a} - ${b} = \\text{?}`,
        answer: `${ans}`,
        answerType: 'integer',
        hint: '半角数字で入力',
        explanation: `${a} - ${b} = ${ans}`,
      };
    }
  }
  if (mode === 'mul2x1') {
    const a = randInt(12, 48);
    const b = randInt(3, 9);
    const ans = a * b;
    return {
      grade: 'e3',
      category: '2桁×1桁',
      promptText: '次の計算をせよ。',
      latex: `${a} \\times ${b} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: '半角数字で入力',
      explanation: `${a} × ${b} = ${ans}`,
    };
  }
  const divisor = randInt(2, 9);
  const quotient = randInt(3, 9);
  const dividend = divisor * quotient;
  return {
    grade: 'e3',
    category: 'わり算',
    promptText: '次の計算をせよ。',
    latex: `${dividend} \\div ${divisor} = \\text{?}`,
    answer: `${quotient}`,
    answerType: 'integer',
    hint: '半角数字で入力',
    explanation: `${dividend} ÷ ${divisor} = ${quotient}`,
  };
}

function genE4(): MathProblem {
  const mode = pick(['mul2x2', 'div3x1', 'decAddSub'] as const);
  if (mode === 'mul2x2') {
    const a = randInt(12, 29);
    const b = randInt(11, 19);
    const ans = a * b;
    return {
      grade: 'e4',
      category: '2桁×2桁',
      promptText: '次の計算をせよ。',
      latex: `${a} \\times ${b} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: '半角数字で入力',
      explanation: `${a} × ${b} = ${ans}`,
    };
  }
  if (mode === 'div3x1') {
    const divisor = randInt(3, 9);
    const minQ = Math.ceil(100 / divisor);
    const maxQ = Math.min(49, Math.floor(420 / divisor));
    const quotient = randInt(minQ, maxQ);
    const dividend = divisor * quotient;
    return {
      grade: 'e4',
      category: '3桁÷1桁',
      promptText: '次の計算をせよ。',
      latex: `${dividend} \\div ${divisor} = \\text{?}`,
      answer: `${quotient}`,
      answerType: 'integer',
      hint: '半角数字で入力',
      explanation: `${dividend} ÷ ${divisor} = ${quotient}`,
    };
  }
  // 小数の足し算・引き算 (小数第1位)
  const isAdd = Math.random() < 0.5;
  if (isAdd) {
    let a10 = randInt(12, 88);
    let b10 = randInt(11, 68);
    while (a10 % 10 === 0 || b10 % 10 === 0 || (a10 + b10) % 10 === 0) {
      a10 = randInt(12, 88);
      b10 = randInt(11, 68);
    }
    const sum10 = a10 + b10;
    const ans = formatDecimalFromScaled(sum10, 10);
    const aStr = formatDecimalFromScaled(a10, 10);
    const bStr = formatDecimalFromScaled(b10, 10);
    return {
      grade: 'e4',
      category: '小数のたし算',
      promptText: '次の小数の計算をせよ。',
      latex: `${aStr} + ${bStr} = \\text{?}`,
      answer: ans,
      answerType: 'decimal',
      hint: buildHint('decimal', ans),
      explanation: `${aStr} + ${bStr} = ${ans}`,
    };
  } else {
    let a10 = randInt(32, 98);
    let b10 = randInt(11, a10 - 11);
    while (a10 % 10 === 0 || b10 % 10 === 0 || (a10 - b10) % 10 === 0) {
      a10 = randInt(32, 98);
      b10 = randInt(11, a10 - 11);
    }
    const diff10 = a10 - b10;
    const ans = formatDecimalFromScaled(diff10, 10);
    const aStr = formatDecimalFromScaled(a10, 10);
    const bStr = formatDecimalFromScaled(b10, 10);
    return {
      grade: 'e4',
      category: '小数のひき算',
      promptText: '次の小数の計算をせよ。',
      latex: `${aStr} - ${bStr} = \\text{?}`,
      answer: ans,
      answerType: 'decimal',
      hint: buildHint('decimal', ans),
      explanation: `${aStr} - ${bStr} = ${ans}`,
    };
  }
}

function genE5(): MathProblem {
  const mode = pick(['decMul', 'decDiv', 'fracAddSub'] as const);
  if (mode === 'decMul') {
    const cleanPairs: Array<[number, number]> = [
      [12, 5], [14, 5], [16, 5], [18, 5], [24, 5], [26, 5], [32, 5],
      [12, 15], [14, 15], [16, 15], [18, 15], [22, 15], [24, 15],
      [12, 25], [16, 25], [24, 25], [32, 25],
      [15, 4], [15, 6], [15, 8], [25, 4], [25, 6], [25, 8],
      [12, 4], [13, 3], [14, 2], [21, 3], [16, 3], [23, 2],
    ];
    const [a10, b10] = pick(cleanPairs);
    const prod100 = a10 * b10;
    const ans = formatDecimalFromScaled(prod100, 100);
    const aStr = formatDecimalFromScaled(a10, 10);
    const bStr = formatDecimalFromScaled(b10, 10);
    const answerType: AnswerType = ans.includes('.') ? 'decimal' : 'integer';
    return {
      grade: 'e5',
      category: '小数のかけ算',
      promptText: '次の小数の計算をせよ。',
      latex: `${aStr} \\times ${bStr} = \\text{?}`,
      answer: ans,
      answerType,
      hint: buildHint(answerType, ans),
      explanation: `${aStr} × ${bStr} = ${ans}`,
    };
  }
  if (mode === 'decDiv') {
    // divisor10 (0.2..1.5), quotient10 (integer or clean .5)
    const pairs: Array<[number, number]> = [
      [3, 40], [4, 60], [4, 90], [6, 70], [6, 90], [7, 80], [8, 60], [8, 90], [9, 60],
      [12, 30], [12, 40], [12, 50], [15, 30], [15, 40], [15, 60],
      [14, 30], [16, 30], [18, 30],
      [4, 25], [6, 15], [8, 15], [12, 25], [14, 15], [16, 15],
    ];
    const [div10, q10] = pick(pairs);
    const dividend100 = div10 * q10;
    const dividendStr = formatDecimalFromScaled(dividend100, 100);
    const divStr = formatDecimalFromScaled(div10, 10);
    const ans = formatDecimalFromScaled(q10, 10);
    const answerType: AnswerType = ans.includes('.') ? 'decimal' : 'integer';
    return {
      grade: 'e5',
      category: '小数のわり算',
      promptText: '次の小数の計算をせよ。',
      latex: `${dividendStr} \\div ${divStr} = \\text{?}`,
      answer: ans,
      answerType,
      hint: buildHint(answerType, ans),
      explanation: `${dividendStr} ÷ ${divStr} = ${ans}`,
    };
  }
  // 分母が12以下の簡単な分数の加減算
  const dens = [2, 3, 4, 5, 6, 8, 10, 12];
  for (let tries = 0; tries < 200; tries++) {
    const d1 = pick(dens);
    const d2 = pick(dens);
    if (d1 === d2 || lcm(d1, d2) > 24) continue;
    const n1 = randInt(1, d1 - 1);
    const n2 = randInt(1, d2 - 1);
    if (gcd(n1, d1) !== 1 || gcd(n2, d2) !== 1) continue;
    const isAdd = Math.random() < 0.55;
    const rawNum = isAdd ? n1 * d2 + n2 * d1 : n1 * d2 - n2 * d1;
    if (rawNum <= 0) continue;
    const red = reduceFraction(rawNum, d1 * d2);
    if (red.den === 1 || red.den > 24) continue;
    const op = isAdd ? '+' : '-';
    const ans = `${red.num}/${red.den}`;
    return {
      grade: 'e5',
      category: '分数の加減算',
      promptText: '次の分数を計算せよ（既約分数で答えよ）。',
      latex: `\\frac{${n1}}{${d1}} ${op} \\frac{${n2}}{${d2}} = \\text{?}`,
      answer: ans,
      answerType: 'fraction',
      hint: buildHint('fraction', ans),
      explanation: `${n1}/${d1} ${op} ${n2}/${d2} = ${ans}`,
    };
  }
  // Fallback guaranteed
  return {
    grade: 'e5',
    category: '分数の加減算',
    promptText: '次の分数を計算せよ（既約分数で答えよ）。',
    latex: `\\frac{1}{4} + \\frac{1}{6} = \\text{?}`,
    answer: '5/12',
    answerType: 'fraction',
    hint: buildHint('fraction', '5/12'),
    explanation: '3/12 + 2/12 = 5/12',
  };
}

function genE6(): MathProblem {
  const mode = pick(['fracMulDiv', 'mixedOps'] as const);
  if (mode === 'fracMulDiv') {
    const isMul = Math.random() < 0.5;
    for (let tries = 0; tries < 250; tries++) {
      const n1 = randInt(2, 11);
      const d1 = randInt(2, 12);
      const n2 = randInt(2, 11);
      const d2 = randInt(2, 12);
      if (gcd(n1, d1) !== 1 || gcd(n2, d2) !== 1) continue;
      const rawNum = isMul ? n1 * n2 : n1 * d2;
      const rawDen = isMul ? d1 * d2 : d1 * n2;
      // Ensure satisfying cross-cancellation happens
      const cancelGcd = gcd(rawNum, rawDen);
      if (cancelGcd < 2) continue;
      const red = reduceFraction(rawNum, rawDen);
      if (red.den === 1 || red.den > 15 || red.num > 25) continue;
      const opLatex = isMul ? '\\times' : '\\div';
      const opText = isMul ? '×' : '÷';
      const ans = `${red.num}/${red.den}`;
      return {
        grade: 'e6',
        category: '分数の乗除',
        promptText: '次の分数を計算せよ（既約分数で答えよ）。',
        latex: `\\frac{${n1}}{${d1}} ${opLatex} \\frac{${n2}}{${d2}} = \\text{?}`,
        answer: ans,
        answerType: 'fraction',
        hint: buildHint('fraction', ans),
        explanation: `${n1}/${d1} ${opText} ${n2}/${d2} = ${ans}`,
      };
    }
  }
  // カッコ付きの短い四則混合計算
  const variant = pick([0, 1, 2] as const);
  if (variant === 0) {
    const a = randInt(4, 15);
    const b = randInt(3, 12);
    const c = randInt(2, 5);
    const d = randInt(4, (a + b) * c - 5);
    const ans = (a + b) * c - d;
    return {
      grade: 'e6',
      category: '四則混合計算',
      promptText: '次の計算をせよ。',
      latex: `(${a} + ${b}) \\times ${c} - ${d} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: '半角数字で入力',
      explanation: `${a + b} × ${c} - ${d} = ${ans}`,
    };
  }
  if (variant === 1) {
    const a = randInt(3, 9);
    const b = randInt(2, 8);
    const c = randInt(2, 5);
    const total = (a + b) * c + randInt(6, 30);
    const ans = total - (a + b) * c;
    return {
      grade: 'e6',
      category: '四則混合計算',
      promptText: '次の計算をせよ。',
      latex: `${total} - (${a} + ${b}) \\times ${c} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: '半角数字で入力',
      explanation: `${total} - ${(a + b) * c} = ${ans}`,
    };
  }
  const divisor = randInt(2, 6);
  const q = randInt(4, 14);
  const b = randInt(3, 15);
  const a = divisor * q - b;
  const e = randInt(3, 18);
  const ans = q + e;
  return {
    grade: 'e6',
    category: '四則混合計算',
    promptText: '次の計算をせよ。',
    latex: `(${a} + ${b}) \\div ${divisor} + ${e} = \\text{?}`,
    answer: `${ans}`,
    answerType: 'integer',
    hint: '半角数字で入力',
    explanation: `${a + b} ÷ ${divisor} + ${e} = ${ans}`,
  };
}

function genM1(): MathProblem {
  const mode = pick(['signedOps', 'linear1', 'linear2'] as const);
  if (mode === 'signedOps') {
    if (Math.random() < 0.5) {
      const a = randInt(2, 6);
      const b = randInt(2, 7);
      const c = randNonZero(-6, 6);
      const isSub = Math.random() < 0.5;
      const ans = isSub ? a * a - b * c : a * a + b * c;
      const op = isSub ? '-' : '+';
      return {
        grade: 'm1',
        category: '正負の数の計算',
        promptText: '次の計算をせよ。',
        latex: `(-${a})^2 ${op} ${b} \\times ${formatSignedParen(c)} = \\text{?}`,
        answer: `${ans}`,
        answerType: 'integer',
        hint: buildHint('integer', `${ans}`),
        explanation: `${a * a} ${op} (${b * c}) = ${ans}`,
      };
    } else {
      const a = randInt(2, 6);
      const q = randInt(2, 8);
      const d = a * q;
      const b = randInt(2, 6);
      const c = randInt(2, 6);
      const ans = -q + b * c;
      return {
        grade: 'm1',
        category: '正負の数の計算',
        promptText: '次の計算をせよ。',
        latex: `(-${d}) \\div ${a} + (-${b}) \\times (-${c}) = \\text{?}`,
        answer: `${ans}`,
        answerType: 'integer',
        hint: buildHint('integer', `${ans}`),
        explanation: `${-q} + ${b * c} = ${ans}`,
      };
    }
  }
  if (mode === 'linear1') {
    const x = randNonZero(-8, 8);
    const a = randInt(2, 7);
    const b = randNonZero(-15, 15);
    const c = a * x + b;
    const lhs = formatPoly([
      { coeff: a, sym: 'x' },
      { coeff: b, sym: '' },
    ]);
    return {
      grade: 'm1',
      category: '一次方程式',
      promptText: '次の方程式の解 x を求めよ。',
      latex: `${lhs} = ${c}`,
      answer: `${x}`,
      answerType: 'integer',
      hint: buildHint('integer', `${x}`),
      explanation: `${a}x = ${c - b} より x = ${x}`,
    };
  }
  // linear2: ax + b = cx + d
  const x = randNonZero(-7, 7);
  const diff = pick([-4, -3, -2, 2, 3, 4, 5]);
  const c = randInt(1, 5);
  const a = c + diff;
  const b = randNonZero(-12, 12);
  const d = diff * x + b;
  const lhs = formatPoly([
    { coeff: a, sym: 'x' },
    { coeff: b, sym: '' },
  ]);
  const rhs = formatPoly([
    { coeff: c, sym: 'x' },
    { coeff: d, sym: '' },
  ]);
  return {
    grade: 'm1',
    category: '一次方程式',
    promptText: '次の方程式の解 x を求めよ。',
    latex: `${lhs} = ${rhs}`,
    answer: `${x}`,
    answerType: 'integer',
    hint: buildHint('integer', `${x}`),
    explanation: `${diff}x = ${d - b} より x = ${x}`,
  };
}

function genM2(): MathProblem {
  const mode = pick(['simultaneous', 'substitution'] as const);
  if (mode === 'simultaneous') {
    const x = randNonZero(-6, 6);
    const y = randNonZero(-6, 6);
    const variant = pick([0, 1] as const);
    let a1: number, b1: number, a2: number, b2: number;
    if (variant === 0) {
      // Opposite y coefficients: quick addition!
      a1 = randInt(1, 4);
      a2 = randInt(1, 4);
      b1 = randInt(1, 3);
      b2 = -b1;
    } else {
      // Equal x coefficients: quick subtraction!
      a1 = randInt(1, 3);
      a2 = a1;
      b1 = randInt(2, 4);
      b2 = randInt(-3, 1);
      if (b1 === b2 || b2 === 0) b2 = -1;
    }
    const c1 = a1 * x + b1 * y;
    const c2 = a2 * x + b2 * y;
    const eq1 = `${formatPoly([
      { coeff: a1, sym: 'x' },
      { coeff: b1, sym: 'y' },
    ])} = ${c1}`;
    const eq2 = `${formatPoly([
      { coeff: a2, sym: 'x' },
      { coeff: b2, sym: 'y' },
    ])} = ${c2}`;
    const askX = Math.random() < 0.5;
    const targetVar = askX ? 'x' : 'y';
    const ans = askX ? x : y;
    return {
      grade: 'm2',
      category: '連立方程式',
      promptText: `次の連立方程式について、${targetVar} の値を求めよ。`,
      latex: `\\begin{cases} ${eq1} \\\\ ${eq2} \\end{cases}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: buildHint('integer', `${ans}`),
      explanation: `解は (x, y) = (${x}, ${y}) なので ${targetVar} = ${ans}`,
    };
  }
  // 文字式の代入計算
  const x = randNonZero(-4, 4);
  const y = randNonZero(-4, 4);
  const a = randInt(1, 3);
  const b = randNonZero(-4, 4);
  const c = randNonZero(-5, 5);
  const expr = formatPoly([
    { coeff: a, sym: 'x^2' },
    { coeff: b, sym: 'xy' },
    { coeff: c, sym: 'y' },
  ]);
  const ans = a * x * x + b * x * y + c * y;
  return {
    grade: 'm2',
    category: '文字式の代入',
    promptText: `x = ${x}, y = ${y} のとき、次の式の値を求めよ。`,
    latex: expr,
    answer: `${ans}`,
    answerType: 'integer',
    hint: buildHint('integer', `${ans}`),
    explanation: `代入すると ${a * x * x} + (${b * x * y}) + (${c * y}) = ${ans}`,
  };
}

function genM3(): MathProblem {
  const mode = pick(['quadratic', 'sqrtMul', 'sqrtDiv', 'sqrtDiffSq'] as const);
  if (mode === 'quadratic') {
    let r1 = randInt(-7, 6);
    let r2 = randInt(r1 + 1, 7);
    while (r1 + r2 === 0 || r1 === 0 || r2 === 0) {
      r1 = randInt(-7, 6);
      r2 = randInt(r1 + 1, 7);
    }
    const b = -(r1 + r2);
    const c = r1 * r2;
    const poly = formatPoly([
      { coeff: 1, sym: 'x^2' },
      { coeff: b, sym: 'x' },
      { coeff: c, sym: '' },
    ]);
    const askLarger = Math.random() < 0.5;
    const ans = askLarger ? r2 : r1;
    return {
      grade: 'm3',
      category: '二次方程式',
      promptText: `次の二次方程式の「${askLarger ? '大きい方' : '小さい方'}の解」を求めよ。`,
      latex: `${poly} = 0`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: buildHint('integer', `${ans}`),
      explanation: `因数分解すると解は x = ${r1}, ${r2}。${askLarger ? '大きい方' : '小さい方'}は ${ans}`,
    };
  }
  if (mode === 'sqrtMul') {
    const m = pick([2, 3, 5, 6]);
    const a = randInt(1, 3);
    let b = randInt(1, 3);
    if (a === 1 && b === 1) b = 2;
    const left = m * a * a;
    const right = m * b * b;
    const ans = m * a * b;
    return {
      grade: 'm3',
      category: '平方根の計算',
      promptText: '次の計算をせよ。',
      latex: `\\sqrt{${left}} \\times \\sqrt{${right}} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: '半角数字で整数を入力',
      explanation: `(${a}√${m}) × (${b}√${m}) = ${ans}`,
    };
  }
  if (mode === 'sqrtDiv') {
    const m = pick([2, 3, 5]);
    const k = randInt(1, 2);
    const q = randInt(2, 6);
    const top = m * (k * q) * (k * q);
    const bot = m * k * k;
    return {
      grade: 'm3',
      category: '平方根の計算',
      promptText: '次の計算をせよ。',
      latex: `\\sqrt{${top}} \\div \\sqrt{${bot}} = \\text{?}`,
      answer: `${q}`,
      answerType: 'integer',
      hint: '半角数字で整数を入力',
      explanation: `√(${top}/${bot}) = √${q * q} = ${q}`,
    };
  }
  const nonSquares = [2, 3, 5, 6, 7, 10, 11];
  const a = pick(nonSquares);
  let b = pick(nonSquares);
  while (b === a) b = pick(nonSquares);
  const c = randNonZero(-5, 5);
  const ans = a - b + c;
  const tail = c > 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
  return {
    grade: 'm3',
    category: '平方根の展開',
    promptText: '次の計算をせよ。',
    latex: `(\\sqrt{${a}} + \\sqrt{${b}})(\\sqrt{${a}} - \\sqrt{${b}}) ${tail} = \\text{?}`,
    answer: `${ans}`,
    answerType: 'integer',
    hint: buildHint('integer', `${ans}`),
    explanation: `(${a} - ${b}) ${tail} = ${ans}`,
  };
}

function genH1(): MathProblem {
  const mode = pick(['vertex', 'perm', 'comb'] as const);
  if (mode === 'vertex') {
    const a = pick([-2, -1, 1, 2]);
    const p = randNonZero(-4, 4);
    const q = randInt(-9, 9);
    const b = -2 * a * p;
    const c = a * p * p + q;
    const poly = formatPoly([
      { coeff: a, sym: 'x^2' },
      { coeff: b, sym: 'x' },
      { coeff: c, sym: '' },
    ]);
    const kind = a > 0 ? '最小値' : '最大値';
    return {
      grade: 'h1',
      category: '二次関数の最大・最小',
      promptText: `次の二次関数の${kind}を求めよ。`,
      latex: `y = ${poly}`,
      answer: `${q}`,
      answerType: 'integer',
      hint: buildHint('integer', `${q}`),
      explanation: `y = ${a === 1 ? '' : a === -1 ? '-' : a}(x ${p > 0 ? '-' : '+'} ${Math.abs(p)})² ${q >= 0 ? '+' : '-'} ${Math.abs(q)} より、${kind}は ${q}`,
    };
  }
  if (mode === 'perm') {
    const n = randInt(4, 7);
    const r = pick([2, 3]);
    let ans = 1;
    for (let i = 0; i < r; i++) ans *= n - i;
    return {
      grade: 'h1',
      category: '順列',
      promptText: '次の順列の値を求めよ。',
      latex: `{}_{${n}}\\mathrm{P}_{${r}} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: '半角数字で整数を入力',
      explanation: `${n}P${r} = ${ans}`,
    };
  }
  const n = randInt(5, 9);
  const r = pick([2, 3]);
  let num = 1;
  let den = 1;
  for (let i = 0; i < r; i++) {
    num *= n - i;
    den *= i + 1;
  }
  const ans = num / den;
  return {
    grade: 'h1',
    category: '組み合わせ',
    promptText: '次の組み合わせの値を求めよ。',
    latex: `{}_{${n}}\\mathrm{C}_{${r}} = \\text{?}`,
    answer: `${ans}`,
    answerType: 'integer',
    hint: '半角数字で整数を入力',
    explanation: `${n}C${r} = ${ans}`,
  };
}

function genH2(): MathProblem {
  const mode = pick(['logSum', 'logDiff', 'integral', 'sequence'] as const);
  if (mode === 'logSum') {
    const bases = [
      { b: 2, maxE: 5 },
      { b: 3, maxE: 3 },
      { b: 5, maxE: 2 },
    ];
    const t1 = pick(bases);
    const t2 = pick(bases);
    const e1 = randInt(1, t1.maxE);
    const e2 = randInt(1, t2.maxE);
    const isAdd = Math.random() < 0.65;
    const v1 = Math.pow(t1.b, e1);
    const v2 = Math.pow(t2.b, e2);
    const ans = isAdd ? e1 + e2 : e1 - e2;
    const op = isAdd ? '+' : '-';
    return {
      grade: 'h2',
      category: '対数の計算',
      promptText: '次の対数の値を求めよ。',
      latex: `\\log_{${t1.b}} ${v1} ${op} \\log_{${t2.b}} ${v2} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: buildHint('integer', `${ans}`),
      explanation: `${e1} ${op} ${e2} = ${ans}`,
    };
  }
  if (mode === 'logDiff') {
    const b = pick([2, 3]);
    const m = b === 2 ? pick([3, 5, 7]) : pick([2, 4, 5]);
    const k = b === 2 ? randInt(2, 4) : randInt(2, 3);
    const big = m * Math.pow(b, k);
    return {
      grade: 'h2',
      category: '対数の計算',
      promptText: '次の対数の値を求めよ。',
      latex: `\\log_{${b}} ${big} - \\log_{${b}} ${m} = \\text{?}`,
      answer: `${k}`,
      answerType: 'integer',
      hint: '半角数字で整数を入力',
      explanation: `log_${b}(${big}/${m}) = log_${b}(${Math.pow(b, k)}) = ${k}`,
    };
  }
  if (mode === 'integral') {
    const lower = pick([-1, 0, 0, 1]);
    const upper = lower + pick([2, 3]);
    const A = pick([-1, 1, 2]); // 3A x^2 -> A x^3
    const B = randInt(-2, 2); // 2B x -> B x^2
    const C = randInt(-3, 3); // C -> C x
    const integrand = formatPoly([
      { coeff: 3 * A, sym: 'x^2' },
      { coeff: 2 * B, sym: 'x' },
      { coeff: C, sym: '' },
    ]);
    const F = (x: number) => A * x * x * x + B * x * x + C * x;
    const ans = F(upper) - F(lower);
    return {
      grade: 'h2',
      category: '定積分',
      promptText: '次の定積分の値を求めよ。',
      latex: `\\int_{${lower}}^{${upper}} (${integrand})\\,dx = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: buildHint('integer', `${ans}`),
      explanation: `原始関数 F(x) = ${formatPoly([
        { coeff: A, sym: 'x^3' },
        { coeff: B, sym: 'x^2' },
        { coeff: C, sym: 'x' },
      ])} より F(${upper}) - F(${lower}) = ${ans}`,
    };
  }
  // 等差または等比数列
  if (Math.random() < 0.55) {
    const a1 = randInt(-5, 10);
    const d = randNonZero(-4, 6);
    const n = randInt(5, 10);
    const ans = a1 + (n - 1) * d;
    return {
      grade: 'h2',
      category: '等差数列',
      promptText: `初項 ${a1}、公差 ${d} の等差数列について、第 ${n} 項を求めよ。`,
      latex: `a_1 = ${a1},\\quad d = ${d} \\quad \\Longrightarrow \\quad a_{${n}} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: buildHint('integer', `${ans}`),
      explanation: `a_${n} = ${a1} + (${n}-1)×(${d}) = ${ans}`,
    };
  } else {
    const r = pick([-2, 2, 3]);
    const n = r === 3 ? 4 : randInt(4, 5);
    const a1 = randNonZero(-3, 4);
    const ans = a1 * Math.pow(r, n - 1);
    return {
      grade: 'h2',
      category: '等比数列',
      promptText: `初項 ${a1}、公比 ${r} の等比数列について、第 ${n} 項を求めよ。`,
      latex: `a_1 = ${a1},\\quad r = ${r} \\quad \\Longrightarrow \\quad a_{${n}} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: buildHint('integer', `${ans}`),
      explanation: `a_${n} = ${a1} × (${r})^${n - 1} = ${ans}`,
    };
  }
}

function genH3(): MathProblem {
  const mode = pick(['limitFactor', 'limitInf', 'derivative', 'complex'] as const);
  if (mode === 'limitFactor') {
    const a = randNonZero(-4, 5);
    let k = randInt(-5, 5);
    while (k === a) k = randInt(-5, 5);
    const b = -(a + k);
    const c = a * k;
    const numPoly = formatPoly([
      { coeff: 1, sym: 'x^2' },
      { coeff: b, sym: 'x' },
      { coeff: c, sym: '' },
    ]);
    const denPoly = formatPoly([
      { coeff: 1, sym: 'x' },
      { coeff: -a, sym: '' },
    ]);
    const ans = a - k;
    return {
      grade: 'h3',
      category: '極限',
      promptText: '次の極限値を求めよ。',
      latex: `\\lim_{x \\to ${a}} \\frac{${numPoly}}{${denPoly}} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: buildHint('integer', `${ans}`),
      explanation: `分子を因数分解して約分すると x ${k > 0 ? '-' : '+'} ${Math.abs(k)} → ${ans}`,
    };
  }
  if (mode === 'limitInf') {
    const s = randInt(1, 4);
    const ans = randNonZero(-6, 6);
    const p = s * ans;
    const q = randNonZero(-6, 6);
    const r = randNonZero(-7, 7);
    const t = randNonZero(-5, 5);
    const u = randNonZero(-6, 6);
    const numPoly = formatPoly([
      { coeff: p, sym: 'x^2' },
      { coeff: q, sym: 'x' },
      { coeff: r, sym: '' },
    ]);
    const denPoly = formatPoly([
      { coeff: s, sym: 'x^2' },
      { coeff: t, sym: 'x' },
      { coeff: u, sym: '' },
    ]);
    return {
      grade: 'h3',
      category: '極限',
      promptText: '次の極限値を求めよ。',
      latex: `\\lim_{x \\to \\infty} \\frac{${numPoly}}{${denPoly}} = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: buildHint('integer', `${ans}`),
      explanation: `最高次 x² の係数の比 ${p}/${s} = ${ans}`,
    };
  }
  if (mode === 'derivative') {
    const p = pick([-2, -1, 1, 2]);
    const q = randInt(-3, 3);
    const r = randInt(-5, 5);
    const s = randNonZero(-8, 8);
    const a = randInt(-2, 3);
    const fx = formatPoly([
      { coeff: p, sym: 'x^3' },
      { coeff: q, sym: 'x^2' },
      { coeff: r, sym: 'x' },
      { coeff: s, sym: '' },
    ]);
    const ans = 3 * p * a * a + 2 * q * a + r;
    return {
      grade: 'h3',
      category: '微分係数',
      promptText: `次の関数について、微分係数 f'(${a}) の値を求めよ。`,
      latex: `f(x) = ${fx},\\quad f'(${a}) = \\text{?}`,
      answer: `${ans}`,
      answerType: 'integer',
      hint: buildHint('integer', `${ans}`),
      explanation: `f'(x) = ${formatPoly([
        { coeff: 3 * p, sym: 'x^2' },
        { coeff: 2 * q, sym: 'x' },
        { coeff: r, sym: '' },
      ])} に x = ${a} を代入して ${ans}`,
    };
  }
  // 複素数の乗算の実部または虚部
  const a = randNonZero(-5, 5);
  const b = randNonZero(-5, 5);
  const c = randNonZero(-5, 5);
  const d = randNonZero(-5, 5);
  const askReal = Math.random() < 0.5;
  const realPart = a * c - b * d;
  const imagPart = a * d + b * c;
  const ans = askReal ? realPart : imagPart;
  return {
    grade: 'h3',
    category: '複素数の計算',
    promptText: `次の複素数を計算したときの「${askReal ? '実部' : '虚部'}」を求めよ（i は虚数単位）。`,
    latex: `(${formatComplex(a, b)})(${formatComplex(c, d)})`,
    answer: `${ans}`,
    answerType: 'integer',
    hint: buildHint('integer', `${ans}`),
    explanation: `展開すると ${formatComplex(realPart, imagPart)}。${askReal ? '実部' : '虚部'}は ${ans}`,
  };
}

export function generateProblem(grade: GradeId): MathProblem {
  switch (grade) {
    case 'e1': return genE1();
    case 'e2': return genE2();
    case 'e3': return genE3();
    case 'e4': return genE4();
    case 'e5': return genE5();
    case 'e6': return genE6();
    case 'm1': return genM1();
    case 'm2': return genM2();
    case 'm3': return genM3();
    case 'h1': return genH1();
    case 'h2': return genH2();
    case 'h3': return genH3();
  }
}

// =========================================================
// Answer Normalization & Checking
// =========================================================

export function normalizeAnswerInput(raw: string): string {
  return raw
    .trim()
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[－−ー―]/g, '-')
    .replace(/[＋]/g, '+')
    .replace(/[／⁄]/g, '/')
    .replace(/[．。]/g, '.')
    .replace(/[\s\u3000]+/g, '');
}

export type AnswerCheckResult =
  | { ok: true }
  | { ok: false; unreducedFraction: boolean };

export function checkAnswer(userRaw: string, problem: MathProblem): AnswerCheckResult {
  const cleaned = normalizeAnswerInput(userRaw);
  if (!cleaned) return { ok: false, unreducedFraction: false };

  const expected = problem.answer;

  if (problem.answerType === 'fraction') {
    const fracMatch = cleaned.match(/^([+-]?\d+)\/([+-]?\d+)$/);
    if (!fracMatch) {
      return { ok: false, unreducedFraction: false };
    }
    const uNum = Number(fracMatch[1]);
    const uDen = Number(fracMatch[2]);
    if (!Number.isFinite(uNum) || !Number.isFinite(uDen) || uDen === 0) {
      return { ok: false, unreducedFraction: false };
    }
    const [eNum, eDen] = expected.split('/').map(Number);
    const reduced = reduceFraction(uNum, uDen);
    if (reduced.num === eNum && reduced.den === eDen) {
      // Require reduced positive denominator form as specified
      if (uDen > 0 && gcd(uNum, uDen) === 1) {
        return { ok: true };
      }
      return { ok: false, unreducedFraction: true };
    }
    return { ok: false, unreducedFraction: false };
  }

  if (problem.answerType === 'decimal') {
    if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(cleaned)) {
      return { ok: false, unreducedFraction: false };
    }
    const uVal = Number(cleaned);
    const eVal = Number(expected);
    if (!Number.isFinite(uVal)) return { ok: false, unreducedFraction: false };
    return {
      ok: Math.abs(uVal - eVal) < 1e-9,
      unreducedFraction: false,
    };
  }

  // integer
  if (!/^[+-]?\d+$/.test(cleaned)) {
    return { ok: false, unreducedFraction: false };
  }
  const uInt = Number(cleaned);
  const eInt = Number(expected);
  return {
    ok: uInt === eInt,
    unreducedFraction: false,
  };
}
