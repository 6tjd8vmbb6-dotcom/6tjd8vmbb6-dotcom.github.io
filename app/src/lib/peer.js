import { normalizeItem } from './grading.js';

const PCTS = [1, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 99];

function parseBand(text) {
  const m = String(text).match(/(\d+)\s*~\s*(\d+)/);
  return m ? { lo: Number(m[1]), hi: Number(m[2]) } : null;
}

export function buildPeers(rows) {
  return rows.map((r) => ({
    sex: r['성별'].trim(), ...parseBand(r['연령구간']), item: normalizeItem(r['항목']), dir: r['방향'].trim(),
    mean: Number(r['평균']), points: PCTS.map((p) => [p, Number(r[`P${String(p).padStart(2, '0')}`])]),
  }));
}

export function findPeer(peers, sex, age, item) {
  return peers.find((x) => x.sex === sex && x.item === item && age >= x.lo && age <= x.hi) ?? null;
}

/**
 * 또래 백분위 (0~100, 높을수록 우수). '이하' 항목은 뒤집어서 계산.
 * 신체조성(방향 '참고')은 null.
 */
export function peerScore(peers, sex, age, item, value) {
  const p = findPeer(peers, sex, age, item);
  if (!p || p.dir === '참고' || value == null || Number.isNaN(value)) return null;
  const pts = p.points;
  let rank;
  if (value <= pts[0][1]) rank = pts[0][0];
  else if (value >= pts.at(-1)[1]) rank = pts.at(-1)[0];
  else {
    for (let i = 1; i < pts.length; i++) {
      const [p0, v0] = pts[i - 1];
      const [p1, v1] = pts[i];
      if (value <= v1) { rank = v1 === v0 ? p1 : p0 + ((value - v0) / (v1 - v0)) * (p1 - p0); break; }
    }
  }
  return p.dir === '이하' ? 100 - rank : rank;
}

/** peerScore의 역함수: 또래 백분위(0~100, 높을수록 우수)에 해당하는 기록값 */
export function peerValueAt(peers, sex, age, item, score) {
  const p = findPeer(peers, sex, age, item);
  if (!p || p.dir === '참고') return null;
  const rank = p.dir === '이하' ? 100 - score : score;
  const pts = p.points;
  if (rank <= pts[0][0]) return pts[0][1];
  if (rank >= pts.at(-1)[0]) return pts.at(-1)[1];
  for (let i = 1; i < pts.length; i++) {
    const [p0, v0] = pts[i - 1];
    const [p1, v1] = pts[i];
    if (rank <= p1) return v0 + ((rank - p0) / (p1 - p0)) * (v1 - v0);
  }
  return null;
}

/** 또래 내 '상위 n%' (1~99). */
export function peerTop(peers, sex, age, item, value) {
  const s = peerScore(peers, sex, age, item, value);
  return s == null ? null : Math.max(1, Math.round(100 - s));
}
