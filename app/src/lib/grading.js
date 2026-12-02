// 국민체력100 성인기 종합등급 판정 — '국민체력100 신체등급 로직.txt' 구현.
// 화면 코드와 분리된 순수 함수만 둔다 (회원 관리·시각화·개인리포트 공통).

export const HEALTH = ['상대악력', '교차윗몸일으키기', '앉아윗몸앞으로굽히기', '20m 왕복오래달리기'];
export const MOTOR = ['10m 4회 왕복달리기', '제자리멀리뛰기'];
export const BODY = ['BMI', '체지방률'];
export const FITNESS = [...HEALTH, ...MOTOR];
export const ALL_ITEMS = [...FITNESS, ...BODY];

export const ITEM_META = {
  상대악력: { factor: '근력', short: '근력', unit: '%' },
  교차윗몸일으키기: { factor: '근지구력', short: '근지', unit: '회' },
  앉아윗몸앞으로굽히기: { factor: '유연성', short: '유연', unit: 'cm' },
  '20m 왕복오래달리기': { factor: '심폐지구력', short: '심폐', unit: '회' },
  '10m 4회 왕복달리기': { factor: '민첩성', short: '민첩', unit: '초' },
  제자리멀리뛰기: { factor: '순발력', short: '순발', unit: 'cm' },
  BMI: { factor: 'BMI', short: 'BMI', unit: 'kg/㎡' },
  체지방률: { factor: '체지방률', short: '체지방', unit: '%' },
};

export const ADULT_MIN = 19;
export const ADULT_MAX = 64;

export function normalizeItem(name) {
  return String(name ?? '').trim().replace(/^10M(\s)/, '10m$1');
}

const NUMERIC = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

function parseBand(text) {
  const m = String(text).match(/(\d+)\s*~\s*(\d+)/);
  return m ? { lo: Number(m[1]), hi: Number(m[2]) } : null;
}

// '18.5 이상' → { v: 18.5, inclusive: true }
function parseBound(text) {
  const m = String(text).match(/(-?\d+(\.\d+)?)\s*(이상|이하|초과|미만)/);
  if (!m) return null;
  return { v: Number(m[1]), inclusive: m[3] === '이상' || m[3] === '이하' };
}

/** 등급기준표·신체조성 CSV 행으로 판정용 기준 객체를 만든다. */
export function buildStandards(gradeRows, bodyRows) {
  const fitness = [];
  for (const r of gradeRows) {
    const band = parseBand(r['연령구간']);
    if (!band) continue;
    const cuts = ['1등급', '2등급', '3등급'].map((k) => {
      const t = String(r[k] ?? '').trim();
      return NUMERIC.test(t) ? Number(t) : null;
    });
    fitness.push({ sex: r['성별'].trim(), ...band, item: normalizeItem(r['항목']), dir: r['방향'].trim(), cuts });
  }
  const body = [];
  for (const r of bodyRows) {
    const band = parseBand(r['연령구간']);
    if (!band) continue;
    body.push({
      sex: r['성별'].trim(), ...band, item: normalizeItem(r['항목']),
      low: parseBound(r['정상 범위(하한)']), high: parseBound(r['정상 범위(상한)']),
    });
  }
  return { fitness, body };
}

function findStd(list, sex, age, item) {
  return list.find((s) => s.sex === sex && s.item === item && age >= s.lo && age <= s.hi) ?? null;
}

/** 성별·나이·항목의 기준 (체력: {dir, cuts}, 신체조성: {low, high}) */
export function standardFor(standards, sex, age, item) {
  return findStd(BODY.includes(item) ? standards.body : standards.fitness, sex, age, item);
}

/** 측정일 기준 만 나이. birth·date는 'YYYY-MM-DD'. */
export function calcAge(birth, date) {
  const b = parseDate(birth);
  const d = parseDate(date);
  if (!b || !d) return null;
  let age = d.y - b.y;
  // 2/29생은 평년에 (2,29)와 비교되므로 2/28까지는 생일 전, 3/1부터 증가 → 규정과 일치
  if (d.m < b.m || (d.m === b.m && d.d < b.d)) age -= 1;
  return age;
}

function parseDate(s) {
  const m = String(s ?? '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return { y, m: mo, d };
}

// ---- 항목별 판정 ---------------------------------------------------------

function itemValue(name, recs) {
  const raws = recs.map((r) => String(r['기록'] ?? '').trim());
  if (raws.length === 0 || raws.every((v) => v === '')) return { state: 'missing', note: '미측정' };
  const keys = new Set(raws.map((v) => (NUMERIC.test(v) ? String(Number(v)) : `raw:${v}`)));
  if (keys.size > 1) return { state: 'error', note: '중복 기록', raw: raws.join(' / ') };
  const raw = raws.find((v) => v !== '');
  if (!NUMERIC.test(raw)) return { state: 'error', note: '숫자 아님', raw };
  const v = Number(raw);
  if (!Number.isFinite(v) || Math.abs(v) > Number.MAX_SAFE_INTEGER) return { state: 'error', note: '기록 범위 초과', raw };
  if (v < 0 && name !== '앉아윗몸앞으로굽히기') return { state: 'error', note: '음수 기록', raw };
  if (v === 0 && ['10m 4회 왕복달리기', '상대악력', '제자리멀리뛰기', 'BMI'].includes(name)) return { state: 'error', note: '0 기록', raw };
  if (name === '체지방률' && v > 100) return { state: 'error', note: '100% 초과', raw };
  return { state: 'ok', value: v, raw };
}

function gradeFitness(std, v) {
  for (let i = 0; i < 3; i++) {
    const t = std.cuts[i];
    if (t == null) break;
    if (std.dir === '이하' ? v <= t : v >= t) return i + 1;
  }
  return null; // 등급 외
}

function inRange(std, v) {
  const lowOk = !std.low || (std.low.inclusive ? v >= std.low.v : v > std.low.v);
  const highOk = !std.high || (std.high.inclusive ? v <= std.high.v : v < std.high.v);
  return lowOk && highOk;
}

// ---- 3값 논리 (true 충족 / false 불충족 / null 확인 불가) --------------------

const ALL = (xs) => (xs.includes(false) ? false : xs.every((x) => x === true) ? true : null);
const ANY = (xs) => (xs.includes(true) ? true : xs.every((x) => x === false) ? false : null);

const LEVEL_ITEMS = {
  1: [...HEALTH, ...MOTOR],
  2: [...HEALTH, ...MOTOR],
  3: [...HEALTH, ...BODY],
  4: ['20m 왕복오래달리기', '상대악력'],
  5: ['20m 왕복오래달리기', '상대악력'],
};

function evaluateLevels(items, assume) {
  const g = (n, k) => (items[n].state !== 'ok' ? assume : items[n].grade != null && items[n].grade <= k);
  const r = (n) => (items[n].state !== 'ok' ? assume : items[n].inRange);
  const H = (k) => ALL(HEALTH.map((n) => g(n, k)));
  return [
    ALL([H(1), ANY(MOTOR.map((n) => g(n, 1)))]),
    ALL([H(2), ANY(MOTOR.map((n) => g(n, 2)))]),
    ALL([H(3), ANY(BODY.map(r))]),
    ALL([g('20m 왕복오래달리기', 3), g('상대악력', 3)]),
    ANY([g('20m 왕복오래달리기', 3), g('상대악력', 3)]),
  ];
}

function decide(items, assume) {
  const levels = evaluateLevels(items, assume);
  for (let i = 0; i < levels.length; i++) {
    if (levels[i] === true) return { grade: i + 1 };
    if (levels[i] === null) return { grade: null, blockedAt: i + 1 };
  }
  return { grade: 6 };
}

function hold(reason, extra = {}) {
  return { status: 'hold', grade: null, range: null, reasons: [reason], blockers: [], items: null, label: `판정 보류 (${reason})`, ...extra };
}

/**
 * 한 회원의 같은 측정일 행(한 회차)을 판정한다.
 * rows: { 성별, 나이, 생년월일?, 측정일, 항목, 기록 }[]
 */
export function judgeSession(rows, standards) {
  const date = String(rows[0]?.['측정일'] ?? '').trim();

  // 성별
  const sexes = new Set(rows.map((r) => String(r['성별'] ?? '').trim()));
  const sex = sexes.size === 1 ? [...sexes][0] : null;
  if (!sex || !['남', '여'].includes(sex)) return hold('성별 확인 불가', { date });

  // 만 나이
  let age = null;
  const births = new Set(rows.map((r) => String(r['생년월일'] ?? '').trim()).filter(Boolean));
  if (births.size > 1) return hold('생년월일 불일치', { date, sex });
  if (births.size === 1) {
    age = calcAge([...births][0], date);
    if (age == null) return hold('만 나이 확인 불가', { date, sex });
  } else {
    const ages = new Set(rows.map((r) => String(r['나이'] ?? '').trim()));
    const a = ages.size === 1 ? [...ages][0] : '';
    if (ages.size > 1) return hold('나이 값 불일치', { date, sex });
    if (!/^\d+$/.test(a)) return hold('만 나이 확인 불가', { date, sex });
    age = Number(a);
  }
  if (age < ADULT_MIN || age > ADULT_MAX) {
    return { status: 'na', grade: null, range: null, reasons: ['성인 기준 적용 대상 아님'], blockers: [], items: null, label: '성인 기준 적용 대상 아님', date, sex, age };
  }

  // 기준표
  const stds = {};
  for (const n of ALL_ITEMS) {
    stds[n] = findStd(BODY.includes(n) ? standards.body : standards.fitness, sex, age, n);
    if (!stds[n]) return hold('기준표 미등록', { date, sex, age });
  }

  // 항목별 판정
  const groups = {};
  for (const r of rows) (groups[normalizeItem(r['항목'])] ??= []).push(r);
  const items = {};
  for (const n of ALL_ITEMS) {
    const it = { name: n, ...ITEM_META[n], ...itemValue(n, groups[n] ?? []) };
    if (it.state === 'ok') {
      if (BODY.includes(n)) {
        it.inRange = inRange(stds[n], it.value);
        it.gradeLabel = it.inRange ? '권장범위 내' : '권장범위 외';
      } else {
        it.grade = gradeFitness(stds[n], it.value);
        it.gradeLabel = it.grade ? `${it.grade}등급` : '등급 외';
      }
    } else {
      it.gradeLabel = it.note;
    }
    items[n] = it;
  }

  const actual = decide(items, null);
  if (actual.grade != null) {
    return { status: 'graded', grade: actual.grade, range: null, reasons: [], blockers: [], items, label: `${actual.grade}등급`, date, sex, age };
  }

  const blockers = LEVEL_ITEMS[actual.blockedAt].filter((n) => items[n].state !== 'ok');
  const best = decide(items, true).grade;
  const worst = decide(items, false).grade;
  const why = blockers.map((n) => `${n} ${items[n].note}`).join(', ');
  const span = best === worst ? `${best}등급 가능` : `${best}~${worst}등급 가능`;
  return {
    status: 'hold', grade: null, range: [best, worst], reasons: blockers.map((n) => `${n} ${items[n].note}`), blockers, items,
    label: `판정 보류 (${span}, ${why})`, date, sex, age,
  };
}

/** 한 단계 위 등급에 못 미치게 만든 항목 (이미 1등급이거나 판정 불가면 빈 배열). */
export function upgradeGap(result) {
  if (result.status !== 'graded' || result.grade === 1) return [];
  const target = result.grade - 1;
  const it = result.items;
  const short = (n) => !(it[n].state === 'ok' && it[n].grade != null && it[n].grade <= Math.min(target, 3));
  const gaps = [];
  if (target <= 3) gaps.push(...HEALTH.filter(short).map((n) => it[n].factor));
  if (target <= 2 && !MOTOR.some((n) => !short(n))) gaps.push(`운동체력 1개 ${target}등급`);
  if (target === 3 && !BODY.some((n) => it[n].state === 'ok' && it[n].inRange)) gaps.push('신체조성 권장범위');
  if (target >= 4) gaps.push(...['20m 왕복오래달리기', '상대악력'].filter(short).map((n) => it[n].factor));
  return gaps;
}

export const GRADE_SUMMARY = {
  1: '건강체력 4개 모두 1등급, 운동체력도 1등급을 확보했습니다.',
  2: '건강체력 4개 모두 2등급 이상, 운동체력 1개 이상 2등급 이상입니다.',
  3: '건강체력 4개 모두 3등급 이상, 신체조성 1개 이상 권장범위 내입니다.',
  4: '심폐지구력과 근력이 모두 3등급 이상입니다.',
  5: '심폐지구력·근력 중 하나만 3등급 이상입니다.',
  6: '1~5등급 조건을 모두 충족하지 못했습니다.',
};
