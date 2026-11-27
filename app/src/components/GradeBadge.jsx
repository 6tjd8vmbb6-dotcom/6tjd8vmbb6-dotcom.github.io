// 종합등급 배지: 1등급이 가장 밝고 등급이 낮을수록 어두워지는 명도 램프.
export default function GradeBadge({ result, size = 'md' }) {
  if (result.status === 'graded') {
    return <span className={`badge badge-${size} g${result.grade}`}>{result.grade}<small>등급</small></span>;
  }
  if (result.status === 'na') {
    return <span className={`badge badge-${size} na`} title={result.label}>대상 외</span>;
  }
  const range = result.range ? (result.range[0] === result.range[1] ? `${result.range[0]}` : `${result.range[0]}~${result.range[1]}`) : null;
  return (
    <span className={`badge badge-${size} hold`} title={result.label}>
      보류{range && <small>{range}</small>}
    </span>
  );
}

export function ChangeMark({ change }) {
  if (change === 'up') return <span className="change up" title="직전 회차보다 상승">▲</span>;
  if (change === 'down') return <span className="change down" title="직전 회차보다 하락">▼</span>;
  if (change === 'same') return <span className="change same" title="직전 회차와 동일">–</span>;
  return <span className="change same" aria-label="비교 불가">·</span>;
}

// 마지막 측정 후 경과 일수. 장기 미출석 기준 이상이면 레드.
export function Elapsed({ days, late }) {
  if (days <= 0) return <span className="dday soon">오늘</span>;
  return <span className={`dday ${late ? 'late' : ''}`}>{days}일 전</span>;
}
