// 개인리포트용 요약 계산 + 트레이너 입력값 저장
import { BODY, FITNESS, HEALTH, ITEM_META, MOTOR, standardFor } from './grading.js';
import { peerScore, peerTop, peerValueAt } from './peer.js';
import { roundTo } from './predict.js';

/** 체력 6항목의 동일 연령대 백분위 (높을수록 우수) */
export function profileOf(result, peers, sex, age) {
  return FITNESS.map((n) => {
    const it = result.items?.[n];
    const ok = it?.state === 'ok';
    return {
      item: n,
      factor: ITEM_META[n].factor,
      value: ok ? it.value : null,
      unit: ITEM_META[n].unit,
      grade: ok ? it.grade : null,
      gradeLabel: it?.gradeLabel ?? '–',
      score: ok ? peerScore(peers, sex, age, n, it.value) : null,
      top: ok ? peerTop(peers, sex, age, n, it.value) : null,
    };
  });
}

/** 강점 2 / 보완점 2 (동일 연령대 백분위 기준) */
export function strengthsOf(profile) {
  const valid = profile.filter((p) => p.score != null).sort((a, b) => b.score - a.score);
  return { strengths: valid.slice(0, 2), weaknesses: valid.slice(-2).reverse() };
}

export const MIN_GOALS = 2;

/**
 * 다음 목표 카드. 종합등급을 올리는 조건을 먼저 넣고,
 * MIN_GOALS개가 안 되면 개별 항목 등급 향상 → 또래 순위 향상 목표로 채운다.
 */
export function goalsOf(result, standards, sex, age, peers) {
  const base = coreGoals(result, standards, sex, age);
  if (result.status !== 'graded') return base;
  const items = [...base.items];
  const used = new Set(items.map((g) => g.item));
  const it = result.items;
  const ok = (n) => it[n].state === 'ok';

  // 1) 개별 항목 등급 한 단계 올리기 (등급이 낮은 항목부터, 같으면 또래 순위 낮은 순)
  const byNeed = FITNESS.filter((n) => ok(n) && !used.has(n) && it[n].grade !== 1)
    .map((n) => ({ n, g: it[n].grade ?? 9, s: peerScore(peers, sex, age, n, it[n].value) ?? 0 }))
    .sort((a, b) => b.g - a.g || a.s - b.s);
  for (const { n } of byNeed) {
    if (items.length + base.notes.length >= MIN_GOALS) break;
    const std = standardFor(standards, sex, age, n);
    const g = it[n].grade ? it[n].grade - 1 : MOTOR.includes(n) ? 2 : 3;
    const cut = std?.cuts[g - 1];
    if (cut == null) continue;
    items.push({ item: n, factor: ITEM_META[n].factor, unit: ITEM_META[n].unit, current: it[n].value, cut, delta: roundTo(n, cut - it[n].value), targetGrade: g, extra: true, basis: `항목 ${g}등급 기준` });
    used.add(n);
  }

  // 2) 모든 항목이 1등급이면 또래 순위 +10%p 올리기 (순위 낮은 항목부터)
  const byScore = FITNESS.filter((n) => ok(n) && !used.has(n))
    .map((n) => ({ n, s: peerScore(peers, sex, age, n, it[n].value) }))
    .filter((x) => x.s != null && x.s < 99)
    .sort((a, b) => a.s - b.s);
  for (const { n, s } of byScore) {
    if (items.length + base.notes.length >= MIN_GOALS) break;
    const goalScore = Math.min(99, s + 10);
    const v = peerValueAt(peers, sex, age, n, goalScore);
    if (v == null) continue;
    const cut = roundTo(n, v);
    if (cut === roundTo(n, it[n].value)) continue;
    items.push({ item: n, factor: ITEM_META[n].factor, unit: ITEM_META[n].unit, current: it[n].value, cut, delta: roundTo(n, cut - it[n].value), extra: true, basis: `동일 연령대 상위 ${Math.max(1, Math.round(100 - goalScore))}%` });
    used.add(n);
  }

  return { ...base, items };
}

/** 한 단계 위 종합등급까지 필요한 항목별 목표 */
function coreGoals(result, standards, sex, age) {
  if (result.status !== 'graded') return { target: null, items: [], notes: [] };
  if (result.grade === 1) return { target: 1, items: [], notes: [] };
  const target = result.grade - 1;
  const it = result.items;
  const need = (n, g) => {
    const std = standardFor(standards, sex, age, n);
    const cut = std?.cuts[g - 1];
    if (cut == null || it[n].state !== 'ok') return null;
    return { item: n, factor: ITEM_META[n].factor, unit: ITEM_META[n].unit, current: it[n].value, cut, delta: roundTo(n, cut - it[n].value), targetGrade: g };
  };
  const meets = (n, g) => it[n].state === 'ok' && it[n].grade != null && it[n].grade <= g;
  const closest = (list, g) => list
    .map((n) => need(n, g))
    .filter(Boolean)
    .sort((a, b) => Math.abs(a.delta / a.cut) - Math.abs(b.delta / b.cut))[0];

  const items = [];
  const notes = [];
  if (target <= 3) {
    HEALTH.filter((n) => !meets(n, target)).forEach((n) => { const x = need(n, target); if (x) items.push(x); });
    if (target <= 2 && !MOTOR.some((n) => meets(n, target))) { const x = closest(MOTOR, target); if (x) items.push({ ...x, oneOf: true }); }
    if (target === 3 && !BODY.some((n) => it[n].state === 'ok' && it[n].inRange)) notes.push('BMI 또는 체지방률 중 하나를 권장범위 안으로');
  } else {
    const core = ['20m 왕복오래달리기', '상대악력'];
    if (target === 4) core.filter((n) => !meets(n, 3)).forEach((n) => { const x = need(n, 3); if (x) items.push(x); });
    else { const x = closest(core, 3); if (x) items.push({ ...x, oneOf: true }); }
  }
  return {
    target,
    items: items.map((g) => ({ ...g, basis: `${g.targetGrade}등급 기준` })),
    notes,
  };
}

/** 한 줄 총평 (조사 없이 자연스럽게) */
export function summaryOf(result, sw) {
  const s = sw.strengths.map((p) => p.factor).join('·');
  const w = sw.weaknesses.map((p) => p.factor).join('·');
  if (result.status === 'na') return ['성인 기준 적용 대상이 아닙니다.', ''];
  if (result.status === 'hold') return ['판정 보류.', result.label.replace(/^판정 보류 \(|\)$/g, '')];
  const head = `종합 ${result.grade}등급.`;
  if (result.grade === 1) return [head, `모든 체력 조건을 충족한 최고 등급입니다. 특히 ${s} 항목이 돋보여요.`];
  return [head, `강점은 ${s}, 보완하면 좋은 부분은 ${w}입니다. 보완 항목을 끌어올리면 ${result.grade - 1}등급을 노려볼 수 있어요.`];
}

// ---- 트레이너 입력값 (브라우저 저장소, 같은 브라우저의 출력 탭과 공유) ----
const KEY = (id) => `nfa100.report.${id}`;
const AUTHOR_KEY = 'nfa100.report.lastAuthor';
export const EMPTY_NOTES = { opinion: '', nextDate: '', author: '' };

export function loadNotes(id) {
  try {
    const raw = localStorage.getItem(KEY(id));
    const saved = raw ? JSON.parse(raw) : {};
    const author = saved.author ?? localStorage.getItem(AUTHOR_KEY) ?? '';
    return { ...EMPTY_NOTES, ...saved, author };
  } catch {
    return { ...EMPTY_NOTES };
  }
}

export function saveNotes(id, notes) {
  try {
    localStorage.setItem(KEY(id), JSON.stringify(notes));
    if (notes.author) localStorage.setItem(AUTHOR_KEY, notes.author);
    return true;
  } catch {
    return false;
  }
}

export const NOTES_KEY = KEY;
