import { useRef, useState } from 'react';
import { useTween, useWidth } from '../../hooks.js';
import ChartTooltip from './ChartTooltip.jsx';

/**
 * 인터랙티브 레이더 차트 (값 0~100).
 * - 마우스를 올리면 가장 가까운 축을 하이라이트하고 모든 계열 값을 툴팁으로 표시
 * - 클릭/Enter로 축 선택 → onAxisSelect
 * - 회원·회차가 바뀌면 다각형이 이전 모양에서 새 모양으로 모핑
 */
export default function RadarChart({ axes, series, hidden, activeAxis, onAxisSelect, describe, ariaLabel, animate = true }) {
  const wrapRef = useRef(null);
  const width = useWidth(wrapRef, 420);
  const size = Math.max(260, Math.min(width, 460));
  const c = size / 2;
  const R = c - 58;
  const n = axes.length;
  const [hover, setHover] = useState(null);

  const flat = series.flatMap((s) => s.values.map((v) => (v == null ? 0 : v)));
  const tweened = useTween(flat, { duration: animate ? 280 : 0 });

  const ang = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i, v) => [c + Math.cos(ang(i)) * (R * v) / 100, c + Math.sin(ang(i)) * (R * v) / 100];
  const poly = (vals) => vals.map((v, i) => pt(i, v).join(',')).join(' ');

  const axisFromEvent = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * size - c;
    const y = ((e.clientY - box.top) / box.height) * size - c;
    let a = Math.atan2(y, x) + Math.PI / 2;
    if (a < 0) a += 2 * Math.PI;
    return Math.round(a / ((2 * Math.PI) / n)) % n;
  };

  const focusAxis = hover ?? activeAxis;
  const meIdx = series.findIndex((s) => s.primary);
  const tipVals = meIdx >= 0 ? tweened.slice(meIdx * n, meIdx * n + n) : [];
  const tip = hover != null ? describe(hover) : null;
  const [tx, ty] = hover != null ? pt(hover, Math.max(tipVals[hover] ?? 50, 20)) : [0, 0];
  const scale = width < size ? width / size : 1;

  return (
    <div className="radar" ref={wrapRef}>
      <div className="radar-stage" style={{ width: size * scale, height: size * scale }}>
        <svg
          viewBox={`0 0 ${size} ${size}`}
          width={size * scale}
          height={size * scale}
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          onPointerMove={(e) => setHover(axisFromEvent(e))}
          onPointerLeave={() => setHover(null)}
          onClick={(e) => onAxisSelect?.(axisFromEvent(e))}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); setHover(((hover ?? activeAxis ?? -1) + 1) % n); }
            if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); setHover(((hover ?? activeAxis ?? 1) - 1 + n) % n); }
            if (e.key === 'Enter' && hover != null) onAxisSelect?.(hover);
            if (e.key === 'Escape') setHover(null);
          }}
          onBlur={() => setHover(null)}
        >
          {/* 격자 */}
          {[25, 50, 75, 100].map((r) => (
            <polygon key={r} points={poly(axes.map(() => r))} className={`radar-ring ${r === 50 ? 'mid' : ''}`} />
          ))}
          {axes.map((a, i) => {
            const [x, y] = pt(i, 100);
            return <line key={a.key} x1={c} y1={c} x2={x} y2={y} className={`radar-spoke ${focusAxis === i ? 'is-focus' : ''}`} />;
          })}
          <text x={c + 6} y={c - (R * 50) / 100 - 6} className="radar-ring-label">중앙값</text>

          {/* 계열 */}
          {series.map((s, si) => {
            if (hidden?.has(s.id)) return null;
            const vals = tweened.slice(si * n, si * n + n);
            return (
              <g key={s.id} className={`radar-series ${s.swatch}`}>
                <polygon points={poly(vals)} className="radar-shape" />
                {s.primary && vals.map((v, i) => {
                  const [x, y] = pt(i, v);
                  return <circle key={i} cx={x} cy={y} r={focusAxis === i ? 6 : 4} className="radar-dot" />;
                })}
              </g>
            );
          })}

          {/* 축 라벨 */}
          {axes.map((a, i) => {
            const [x, y] = pt(i, 100);
            const cos = Math.cos(ang(i));
            const anchor = Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';
            const dx = anchor === 'start' ? 12 : anchor === 'end' ? -12 : 0;
            const dy = Math.sin(ang(i)) < -0.5 ? -14 : Math.sin(ang(i)) > 0.5 ? 22 : 5;
            return (
              <text key={a.key} x={x + dx} y={y + dy} textAnchor={anchor} className={`radar-label ${activeAxis === i ? 'is-active' : ''} ${hover === i ? 'is-hover' : ''}`}>
                {a.label}
              </text>
            );
          })}
        </svg>
        <ChartTooltip visible={!!tip} x={tx * scale} y={ty * scale} width={size * scale} title={tip?.title} rows={tip?.rows ?? []} />
      </div>
    </div>
  );
}
