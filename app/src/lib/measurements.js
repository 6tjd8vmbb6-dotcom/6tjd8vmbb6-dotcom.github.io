import { parseCSV } from './csv.js';
import { ALL_ITEMS, ITEM_META, normalizeItem } from './grading.js';
import { addDays } from './members.js';

export const columns = ['회원ID', '이름', '성별', '나이', '측정일', '항목', '기록', '단위'];

export function readMeasurements(text) {
  const rows = parseCSV(text);
  if (!rows.length) throw new Error('측정 기록이 비어 있습니다. 헤더 아래에 측정값을 추가해 주세요.');
  const missing = columns.filter((key) => !(key in rows[0]));
  if (missing.length) throw new Error('필요한 열을 찾을 수 없습니다. ' + missing.join(', '));
  for (const [i, row] of rows.entries()) {
    const date = row.측정일.trim();
    const time = Date.parse(date + 'T00:00:00Z');
    const fail = (message) => { throw new Error((i + 2) + '번째 행을 확인해 주세요. ' + message); };
    if (!row.회원ID.trim() || !row.이름.trim()) fail('회원ID와 이름이 필요합니다.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date)
      fail('측정일을 YYYY-MM-DD 형식의 실제 날짜로 입력해 주세요.');
    if (!ALL_ITEMS.includes(normalizeItem(row.항목))) fail('측정 항목 이름이 예시 양식과 일치해야 합니다.');
  }
  return rows;
}

export function exampleCSV(today) {
  const lines = [columns.join(',')];
  for (const [i, sex] of ['여', '남', '여'].entries()) {
    for (const offset of [84, 56, 28, 0]) {
      const date = addDays(today, -offset - (i === 2 ? 70 : i));
      const gain = (84 - offset) / 28;
      const values = [48 + i + gain, 28 + gain, 13 + gain, 31 + gain, 12 - gain / 10, 156 + gain, 22, 24];
      ALL_ITEMS.forEach((item, j) => lines.push(['DEMO-' + (i + 1), '예시 회원 ' + (i + 1), sex, 28 + i * 6, date, item, values[j], ITEM_META[item].unit].join(',')));
    }
  }
  return lines.join('\r\n');
}
