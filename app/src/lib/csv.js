// 따옴표("...")와 BOM을 처리하는 간단한 CSV 파서. 결과는 헤더를 키로 한 객체 배열.
export function parseCSV(text) {
  const src = String(text).replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (quoted) throw new Error('CSV의 따옴표가 닫히지 않았습니다.');
  row.push(cell);
  if (row.some((c) => c !== '')) rows.push(row);

  const [header = [], ...body] = rows;
  const keys = header.map((h) => h.trim());
  if (new Set(keys).size !== keys.length) throw new Error('CSV 열 이름이 중복되었습니다.');
  return body.map((r, i) => {
    if (r.length !== keys.length) throw new Error((i + 2) + '번째 행의 열 개수가 헤더와 다릅니다.');
    return Object.fromEntries(keys.map((k, j) => [k, r[j]]));
  });
}
