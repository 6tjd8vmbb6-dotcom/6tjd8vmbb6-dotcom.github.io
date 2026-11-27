// 회차별 기록의 선형 추세로 다음 회차 기록을 예측한다 (참고용).
import { ALL_ITEMS, BODY, ITEM_META, judgeSession } from './grading.js';
import { addDays, diffDays } from './members.js';

export const MIN_SESSIONS = 3; // 이보다 적으면 예측하지 않음
export const STEP_DAYS = 7; // 다음 회차 = 마지막 측정일 + 7일 (주 1회 측정 가정)

// 80% 예측구간용 t값 (자유도별)
const T80 = { 1: 3.078, 2: 1.886, 3: 1.638, 4: 1.533, 5: 1.476 };

export function linearFit(pts) {
  const n = pts.length;
  const xm = pts.reduce((s, p) => s + p.x, 0) / n;
  const ym = pts.reduce((s, p) => s + p.y, 0) / n;
  const sxx = pts.reduce((s, p) => s + (p.x - xm) ** 2, 0);
  const slope = sxx === 0 ? 0 : pts.reduce((s, p) => s + (p.x - xm) * (p.y - ym), 0) / sxx;
  const intercept = ym - slope * xm;
  const sse = pts.reduce((s, p) => s + (p.y - (intercept + slope * p.x)) ** 2, 0);
  const se = n > 2 ? Math.sqrt(sse / (n - 2)) : 0;
  return { n, xm, sxx, slope, intercept, se };
}

export function predictAt(fit, x0) {
  const y = fit.intercept + fit.slope * x0;
  const t = T80[fit.n - 2] ?? 1.44;
  const half = fit.n > 2 && fit.sxx > 0 ? t * fit.se * Math.sqrt(1 + 1 / fit.n + (x0 - fit.xm) ** 2 / fit.sxx) : 0;
  return { y, lo: y - half, hi: y + half };
}

/** 항목별 표시 자릿수 */
export function decimals(item) {
  const unit = ITEM_META[item]?.unit;
  if (unit === '회') return 0;
  if (item === '10m 4회 왕복달리기') return 2;
  return 1;
}
export const roundTo = (item, v) => {
  const p = 10 ** decimals(item);
  return Math.round(v * p) / p;
};
export const fmtNum = (item, v) => (v == null || Number.isNaN(v) ? '–' : roundTo(item, v).toFixed(decimals(item)));

function clamp(item, v) {
  let out = v;
  if (item !== '앉아윗몸앞으로굽히기') out = Math.max(item === '체지방률' || ITEM_META[item].unit === '회' ? 0 : 0.1, out);
  if (item === '체지방률') out = Math.min(100, out);
  return out;
}

/** 회원의 항목별 시계열 (유효 기록만) */
export function seriesOf(member, item) {
  return member.sessions
    .map((s) => ({ date: s.date, it: s.result.items?.[item] }))
    .filter((p) => p.it && p.it.state === 'ok')
    .map((p) => ({ date: p.date, value: p.it.value, label: p.it.gradeLabel, grade: p.it.grade ?? null, inRange: p.it.inRange }));
}

/**
 * 다음 회차 예측. 항목별로 회차 수가 MIN_SESSIONS 미만이면 그 항목은 예측하지 않는다.
 * 예측값으로 종합등급도 판정한다 (결과는 참고치).
 */
export function forecastMember(member, standards) {
  const first = member.firstDate;
  const date = addDays(member.lastDate, STEP_DAYS);
  const x0 = diffDays(date, first);
  const items = {};
  for (const item of ALL_ITEMS) {
    const s = seriesOf(member, item);
    if (s.length < MIN_SESSIONS) { items[item] = { item, enough: false, n: s.length }; continue; }
    const fit = linearFit(s.map((p) => ({ x: diffDays(p.date, first), y: p.value })));
    const p = predictAt(fit, x0);
    const pred = roundTo(item, clamp(item, p.y));
    items[item] = {
      item, enough: true, n: s.length,
      last: s.at(-1).value,
      pred,
      lo: roundTo(item, clamp(item, p.lo)),
      hi: roundTo(item, clamp(item, p.hi)),
      perWeek: fit.slope * 7,
    };
  }

  const enough = ALL_ITEMS.every((n) => items[n].enough);
  let result = null;
  if (enough) {
    const base = member.latest.result;
    const rows = ALL_ITEMS.map((n) => ({ 성별: member.sex, 나이: String(base.age ?? member.age), 측정일: date, 항목: n, 기록: String(items[n].pred) }));
    result = judgeSession(rows, standards);
    for (const n of ALL_ITEMS) {
      const it = result.items?.[n];
      if (it) Object.assign(items[n], { grade: it.grade ?? null, gradeLabel: it.gradeLabel, inRange: it.inRange });
    }
  }
  return { date, items, result, enough };
}

/** 더 좋은 방향인지 (이하 항목은 감소가 개선, 신체조성은 null) */
export function isImprovement(item, delta) {
  if (BODY.includes(item) || Math.abs(delta) < 1e-9) return null;
  return item === '10m 4회 왕복달리기' ? delta < 0 : delta > 0;
}
