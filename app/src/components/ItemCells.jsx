import { BODY, FITNESS } from '../lib/grading.js';

const MAX_FIT = 3;

/**
 * 목록용 '보완 항목': 종합등급을 끌어내리는 항목만 이름으로 보여준다.
 * 예) [유연성] [심폐지구력] 등급 외 · [BMI 범위 외]
 */
export default function ItemCells({ result }) {
  if (!result.items) return <span className="muted">–</span>;

  const fit = FITNESS.map((n) => result.items[n]).filter((it) => it.state !== 'ok' || !it.grade);
  const body = BODY.map((n) => result.items[n]).filter((it) => it.state !== 'ok' || !it.inRange);

  if (fit.length === 0 && body.length === 0) return <span className="weak-none">전 항목 등급 내</span>;

  const shown = fit.slice(0, MAX_FIT);
  const rest = fit.slice(MAX_FIT);

  return (
    <span className="weak-list">
      {shown.map((it) => (
        <span key={it.name} className="weak-chip" title={`${it.name} · ${it.gradeLabel}`}>{it.factor}</span>
      ))}
      {rest.length > 0 && <span className="weak-more" title={rest.map((it) => it.factor).join(', ')}>+{rest.length}</span>}
      {fit.length > 0 && <span className="weak-tail">등급 외</span>}
      {fit.length > 0 && body.length > 0 && <span className="weak-tail" aria-hidden>·</span>}
      {body.map((it) => (
        <span key={it.name} className="weak-chip body" title={`${it.name} · ${it.gradeLabel}`}>{it.factor} 범위 외</span>
      ))}
    </span>
  );
}
