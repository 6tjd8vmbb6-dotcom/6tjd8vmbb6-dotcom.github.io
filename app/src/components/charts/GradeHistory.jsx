import { useRef, useState } from 'react';
import { useWidth } from '../../hooks.js';
import { fmtShort } from '../../lib/members.js';
import ChartTooltip from './ChartTooltip.jsx';

/** 회차별 종합등급 변화 (위 = 1등급). 크로스헤어 + 툴팁 */
export default function GradeHistory({ sessions, height = 150, interactive = true }) {
  const ref = useRef(null);
  const width = useWidth(ref, 520);
  const [hover, setHover] = useState(null);
  const m = { l: 44, r: 16, t: 14, b: 26 };
  const iw = Math.max(80, width - m.l - m.r);
  const ih = height - m.t - m.b;
  const n = sessions.length;
  const x = (i) => m.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (g) => m.t + ((g - 1) / 5) * ih;
  const pts = sessions.map((s, i) => ({ i, date: s.date, g: s.result.grade, label: s.result.label }));
  const valid = pts.filter((p) => p.g != null);
  const path = valid.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.g)}`).join(' ');
  const h = hover != null ? pts[hover] : null;

  return (
    <div className="ghist" ref={ref}>
      <svg
        viewBox={`0 0 ${width} ${height}`} width={width} height={height}
        role="img" aria-label="회차별 종합등급 변화"
        tabIndex={interactive ? 0 : undefined}
        onPointerMove={interactive ? (e) => {
          const b = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - b.left) / b.width) * width;
          let best = 0;
          pts.forEach((p) => { if (Math.abs(x(p.i) - px) < Math.abs(x(best) - px)) best = p.i; });
          setHover(best);
        } : undefined}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={interactive ? (e) => {
          if (e.key === 'ArrowRight') setHover(Math.min(n - 1, (hover ?? -1) + 1));
          if (e.key === 'ArrowLeft') setHover(Math.max(0, (hover ?? n) - 1));
        } : undefined}
      >
        {[1, 2, 3, 4, 5, 6].map((g) => (
          <g key={g}>
            <line x1={m.l} x2={m.l + iw} y1={y(g)} y2={y(g)} className={`ghist-grid ${g <= 3 ? 'cert' : ''}`} />
            <text x={m.l - 10} y={y(g) + 4} textAnchor="end" className="tick">{g}등급</text>
          </g>
        ))}
        <path d={path} className="ghist-line" pathLength="1" />
        {pts.map((p) => (p.g == null ? null : (
          <circle key={p.date} cx={x(p.i)} cy={y(p.g)} r={hover === p.i || p.i === n - 1 ? 6 : 4}
            className={`ghist-dot ${p.i === n - 1 ? 'last' : ''}`} style={{ '--i': p.i }} />
        )))}
        {pts.map((p) => (
          <text key={`d${p.date}`} x={x(p.i)} y={height - 6} textAnchor="middle" className="tick">{fmtShort(p.date)}</text>
        ))}
        {h && <line className="crosshair" x1={x(h.i)} x2={x(h.i)} y1={m.t} y2={m.t + ih} />}
      </svg>
      <ChartTooltip
        visible={!!h}
        x={h ? x(h.i) : 0}
        y={h ? (h.g ? y(h.g) : m.t + ih / 2) : 0}
        width={width}
        title={h ? `${h.i + 1}회차 · ${fmtShort(h.date)}` : ''}
        rows={h ? [{ key: 'g', value: h.label, label: '' }] : []}
      />
    </div>
  );
}
