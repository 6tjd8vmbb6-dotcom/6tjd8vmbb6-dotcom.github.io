import { judgeSession, normalizeItem } from './grading.js';

// ---- 날짜 유틸 ('YYYY-MM-DD' 문자열, UTC 기준) ----
const toUTC = (s) => new Date(`${s}T00:00:00Z`);
const toStr = (d) => d.toISOString().slice(0, 10);
export const addDays = (s, n) => { const d = toUTC(s); d.setUTCDate(d.getUTCDate() + n); return toStr(d); };
// 달력 기준 n개월 뒤. 말일 초과 시 그 달 말일로 맞춤 (12.31 + 2개월 → 2.28/29)
export const addMonths = (s, n) => {
  const [y, m, d] = s.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return toStr(new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))));
};
export const diffDays = (a, b) => Math.round((toUTC(a) - toUTC(b)) / 86400000);
export const weekRange = (s) => {
  const offset = (toUTC(s).getUTCDay() + 6) % 7; // 월요일 시작
  const start = addDays(s, -offset);
  return [start, addDays(start, 6)];
};
export const fmtShort = (s) => (s ? s.slice(5).replace('-', '.') : '–');
export const fmtFull = (s) => (s ? s.replaceAll('-', '.') : '–');

/**
 * 측정기록 행 → 회원 목록.
 * options.refDate: 기준일 (없으면 데이터의 마지막 측정일)
 * options.absentMonths: 마지막 측정 후 이 개월 수 이상 지나면 장기 미출석
 */
export function buildMembers(rows, standards, { refDate, absentMonths = 2 } = {}) {
  const byMember = new Map();
  for (const r of rows) {
    const id = String(r['회원ID'] ?? '').trim();
    if (!id) continue;
    if (!byMember.has(id)) byMember.set(id, new Map());
    const date = String(r['측정일'] ?? '').trim();
    const m = byMember.get(id);
    if (!m.has(date)) m.set(date, []);
    m.get(date).push({ ...r, 항목: normalizeItem(r['항목']) });
  }

  const allDates = rows.map((r) => String(r['측정일'] ?? '').trim()).filter(Boolean).sort();
  const ref = refDate ?? allDates.at(-1);

  const members = [...byMember.entries()].map(([id, dates]) => {
    const sessions = [...dates.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, recs]) => ({ date, result: judgeSession(recs, standards) }));
    const latestRow = [...dates.get(sessions.at(-1).date)][0];
    const latest = sessions.at(-1);
    const prev = sessions.at(-2) ?? null;
    let change = 'none';
    if (prev && latest.result.grade && prev.result.grade) {
      change = latest.result.grade < prev.result.grade ? 'up' : latest.result.grade > prev.result.grade ? 'down' : 'same';
    }
    return {
      id,
      name: String(latestRow['이름'] ?? '').trim(),
      sex: String(latestRow['성별'] ?? '').trim(),
      age: latest.result.age ?? Number(latestRow['나이']),
      sessions,
      latest,
      prev,
      firstDate: sessions[0].date,
      lastDate: latest.date,
      daysSince: diffDays(ref, latest.date), // 마지막 측정 후 경과 일수
      absent: addMonths(latest.date, absentMonths) <= ref, // 장기 미출석 여부
      change,
    };
  });

  members.sort((a, b) => a.id.localeCompare(b.id));
  return { members, refDate: ref, firstDate: allDates[0], lastDate: allDates.at(-1), sessionCount: members.reduce((s, m) => s + m.sessions.length, 0) };
}
