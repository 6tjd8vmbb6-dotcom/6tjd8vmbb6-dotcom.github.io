// 판정 로직 문서의 예시·경계값 테스트 — `npm test`
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCSV } from './csv.js';
import { buildStandards, judgeSession, calcAge } from './grading.js';

const root = new URL('../../../', import.meta.url);
const read = (f) => parseCSV(readFileSync(new URL(f, root), 'utf8'));
const std = buildStandards(read('국민체력100_성인_등급기준.csv'), read('국민체력100_성인_3등급_신체조성.csv'));

// 남 30~34 기준: 상대악력 62.6/57.2/51.8, 윗몸 47/41/35, 유연 14.2/9.4/4.6, 왕복 49/40/31, 10m 10.6/11.6, 멀리 219/204
const BASE = { 상대악력: 62.6, 교차윗몸일으키기: 47, 앉아윗몸앞으로굽히기: 14.2, '20m 왕복오래달리기': 49, '10m 4회 왕복달리기': 10.6, 제자리멀리뛰기: 219, BMI: 22, 체지방률: 18 };
const session = (over = {}, meta = {}) =>
  Object.entries({ ...BASE, ...over })
    .filter(([, v]) => v !== undefined)
    .map(([항목, 기록]) => ({ 성별: '남', 나이: '32', 측정일: '2026-10-01', 항목, 기록: String(기록), ...meta }));

test('경계값: 1등급 기준값과 같으면 1등급, 10m 왕복도 같으면 1등급', () => {
  const r = judgeSession(session(), std);
  assert.equal(r.items['상대악력'].grade, 1);
  assert.equal(r.items['10m 4회 왕복달리기'].grade, 1);
  assert.equal(r.grade, 1);
});

test('BMI 18.5는 권장범위 내, 25.0은 권장범위 외', () => {
  assert.equal(judgeSession(session({ BMI: 18.5 }), std).items.BMI.inRange, true);
  assert.equal(judgeSession(session({ BMI: 25.0 }), std).items.BMI.inRange, false);
});

test('건강 4개·왕복 1등급이면 제자리멀리뛰기 미측정이어도 1등급', () => {
  assert.equal(judgeSession(session({ 제자리멀리뛰기: undefined }), std).grade, 1);
});

test('운동체력 한 항목 2등급 + 나머지 미측정이면 보류 (1~2등급 가능)', () => {
  const r = judgeSession(session({ '10m 4회 왕복달리기': 11.0, 제자리멀리뛰기: undefined }), std);
  assert.equal(r.status, 'hold');
  assert.deepEqual(r.range, [1, 2]);
  assert.deepEqual(r.blockers, ['제자리멀리뛰기']);
  assert.match(r.label, /1~2등급 가능, 제자리멀리뛰기 미측정/);
});

test('1·2등급 불충족 확정 + BMI 권장범위면 체지방률 미측정이어도 3등급', () => {
  const r = judgeSession(session({ 교차윗몸일으키기: 36, 체지방률: undefined }), std);
  assert.equal(r.grade, 3);
});

test('10M 표기 정규화, 중복 기록 불일치는 기록 오류', () => {
  const rows = session({ '10m 4회 왕복달리기': undefined });
  rows.push({ 성별: '남', 나이: '32', 측정일: '2026-10-01', 항목: '10M 4회 왕복달리기', 기록: '10.6' });
  assert.equal(judgeSession(rows, std).items['10m 4회 왕복달리기'].grade, 1);
  rows.push({ 성별: '남', 나이: '32', 측정일: '2026-10-01', 항목: '상대악력', 기록: '50' });
  assert.equal(judgeSession(rows, std).items['상대악력'].note, '중복 기록');
});

test('유효성: 음수·0·100% 초과·문자 기록', () => {
  const r = judgeSession(session({ 교차윗몸일으키기: -1, 상대악력: 0, 체지방률: 120, 제자리멀리뛰기: 'abc', 앉아윗몸앞으로굽히기: -3 }), std);
  assert.equal(r.items['교차윗몸일으키기'].state, 'error');
  assert.equal(r.items['상대악력'].state, 'error');
  assert.equal(r.items['체지방률'].state, 'error');
  assert.equal(r.items['제자리멀리뛰기'].state, 'error');
  assert.equal(r.items['앉아윗몸앞으로굽히기'].state, 'ok');
});

test('나이·성별 문제는 보류, 범위 표시 없음 / 성인 외 연령', () => {
  assert.equal(judgeSession(session({}, { 성별: '' }), std).label, '판정 보류 (성별 확인 불가)');
  assert.equal(judgeSession(session({}, { 나이: '17' }), std).status, 'na');
  assert.equal(judgeSession(session({}, { 나이: '65' }), std).status, 'na');
  assert.equal(judgeSession(session({}, { 나이: '' }), std).range, null);
});

test('만 나이 계산 (생일 당일, 2/29생)', () => {
  assert.equal(calcAge('1990-10-01', '2026-10-01'), 36);
  assert.equal(calcAge('1990-10-02', '2026-10-01'), 35);
  assert.equal(calcAge('2000-02-29', '2025-02-28'), 24);
  assert.equal(calcAge('2000-02-29', '2025-03-01'), 25);
});
