import test from 'node:test';
import assert from 'node:assert/strict';
import { addMonths } from './members.js';

test('addMonths: 달력 기준, 말일 보정', () => {
  assert.equal(addMonths('2026-09-27', 2), '2026-11-27');
  assert.equal(addMonths('2026-10-29', 2), '2026-12-29');
  assert.equal(addMonths('2026-12-31', 2), '2027-02-28');
  assert.equal(addMonths('2027-12-31', 2), '2028-02-29');
});

test('장기 미출석 경계: 정확히 2개월 되는 날부터 포함', () => {
  const absent = (last, ref) => addMonths(last, 2) <= ref;
  assert.equal(absent('2026-09-27', '2026-11-27'), true);
  assert.equal(absent('2026-09-28', '2026-11-27'), false);
});
