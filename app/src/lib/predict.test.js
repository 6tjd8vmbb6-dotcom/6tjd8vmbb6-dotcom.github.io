import test from 'node:test';
import assert from 'node:assert/strict';
import { linearFit, predictAt, roundTo } from './predict.js';

test('완전한 직선이면 구간 폭 0, 정확히 연장', () => {
  const fit = linearFit([{ x: 0, y: 10 }, { x: 7, y: 12 }, { x: 14, y: 14 }]);
  const p = predictAt(fit, 21);
  assert.equal(Math.round(p.y * 1000) / 1000, 16);
  assert.equal(Math.round((p.hi - p.lo) * 1000), 0);
});

test('흩어진 값이면 예측구간이 생김', () => {
  const p = predictAt(linearFit([{ x: 0, y: 10 }, { x: 7, y: 13 }, { x: 14, y: 12 }, { x: 21, y: 15 }]), 28);
  assert.ok(p.lo < p.y && p.y < p.hi);
});

test('항목별 반올림 자릿수', () => {
  assert.equal(roundTo('교차윗몸일으키기', 41.6), 42);
  assert.equal(roundTo('10m 4회 왕복달리기', 11.234), 11.23);
  assert.equal(roundTo('BMI', 22.46), 22.5);
});
