import test from 'node:test';
import assert from 'node:assert/strict';
import { columns, exampleCSV, readMeasurements } from './measurements.js';

test('예시 양식은 3명, 각 4회차의 측정 기록으로 다시 열린다', () => {
  const rows = readMeasurements('\uFEFF' + exampleCSV('2026-11-27'));
  assert.equal(rows.length, 96);
  assert.equal(new Set(rows.map((r) => r.회원ID + r.측정일)).size, 12);
});

test('쉼표가 있는 이름을 유지하고 실제 달력 날짜만 허용한다', () => {
  const csv = columns.join(',') + '\nA,"가,나",여,28,2024-02-29,BMI,22,kg/㎡';
  assert.equal(readMeasurements(csv)[0].이름, '가,나');
  assert.throws(() => readMeasurements(csv.replace('2024-', '2025-')), /2번째 행/);
});

test('불완전한 CSV는 원인을 알려준다', () => {
  assert.throws(() => readMeasurements(''), /비어/);
  assert.throws(() => readMeasurements('회원ID\n1'), /필요한 열/);
  assert.throws(() => readMeasurements('이름,이름\na,b'), /중복/);
  assert.throws(() => readMeasurements('이름\n"a'), /따옴표/);
  assert.throws(() => readMeasurements('이름,회원ID\na,b,c'), /열 개수/);
});
