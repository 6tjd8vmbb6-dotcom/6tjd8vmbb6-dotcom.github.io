// 차트 공용 툴팁: 값이 먼저(강조), 라벨이 뒤. 키는 짧은 선.
export default function ChartTooltip({ x, y, width, title, rows, visible }) {
  if (!visible) return null;
  const flip = x > width * 0.62;
  return (
    <div
      className="chart-tip"
      role="status"
      style={{ left: x, top: y, transform: `translate(${flip ? 'calc(-100% - 14px)' : '14px'}, -50%)` }}
    >
      {title && <p className="chart-tip-title">{title}</p>}
      {rows.map((r) => (
        <p key={r.key ?? r.label} className="chart-tip-row">
          {r.swatch && <span className={`tip-key ${r.swatch}`} aria-hidden />}
          <strong>{r.value}</strong>
          <span>{r.label}</span>
        </p>
      ))}
    </div>
  );
}

export function Legend({ items, hidden, onToggle }) {
  return (
    <div className="legend" role="group" aria-label="범례 (눌러서 표시/숨김)">
      {items.map((it) => {
        const off = hidden?.has(it.id);
        return (
          <button
            key={it.id}
            type="button"
            className={`legend-item ${off ? 'is-off' : ''}`}
            aria-pressed={!off}
            onClick={() => onToggle?.(it.id)}
            disabled={!onToggle}
          >
            <span className={`tip-key ${it.swatch}`} aria-hidden />
            {it.label}
          </button>
        );
      })}
    </div>
  );
}
