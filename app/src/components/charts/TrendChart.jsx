import { useMemo, useRef, useState } from 'react';
import { useWidth } from '../../hooks.js';
import { diffDays, fmtShort } from '../../lib/members.js';
import ChartTooltip from './ChartTooltip.jsx';

function niceTicks(lo, hi, count = 4) {
  const span = hi - lo || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count + 1) ?? raw;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

/**
 * 회차별 추이 + 다음 회차 예측 라인 차트.
 * - 배경 띠: 등급 구간(또는 권장범위)
 * - 크로스헤어가 가장 가까운 회차에 스냅, 키보드 ←/→ 이동
 * - lowerBetter면 Y축을 뒤집어 항상 '위 = 우수'
 */
export default function TrendChart({
  points, forecast, bands = [], lowerBetter = false, unit = '', fmt = (v) => String(v),
  height = 280, ariaLabel, animKey, goodLabel = '위로 갈수록 우수',
}) {
  const wrapRef = useRef(null);
  const width = useWidth(wrapRef, 640);
  const [hover, setHover] = useState(null);
  // 휴대폰 폭에서는 좌우 여백을 줄여 그래프 영역을 넓힌다
  const m = width < 480 ? { l: 40, r: 58, t: 28, b: 34 } : { l: 48, r: 76, t: 28, b: 34 };
  const iw = Math.max(120, width - m.l - m.r);
  const ih = height - m.t - m.b;

  const geo = useMemo(() => {
    if (points.length === 0) return null;
    const first = points[0].date;
    const all = [...points.map((p) => ({ ...p, kind: 'obs' })), ...(forecast ? [{ date: forecast.date, value: forecast.y, kind: 'fc' }] : [])];
    const xs = all.map((p) => diffDays(p.date, first));
    const xMax = Math.max(...xs, 1);

    const vals = [...points.map((p) => p.value), ...(forecast ? [forecast.lo, forecast.hi] : [])];
    let lo = Math.min(...vals);
    let hi = Math.max(...vals);
    const r = hi - lo || Math.abs(hi) * 0.1 || 1;
    const edges = bands.flatMap((b) => [b.from, b.to]).filter((v) => Number.isFinite(v) && v >= lo - 2 * r && v <= hi + 2 * r);
    lo = Math.min(lo - r * 0.35, ...edges);
    hi = Math.max(hi + r * 0.35, ...edges);
    const pad = (hi - lo) * 0.06;
    lo -= pad; hi += pad;

    const x = (d) => m.l + (diffDays(d, first) / xMax) * iw;
    const y = (v) => {
      const t = (v - lo) / (hi - lo);
      return lowerBetter ? m.t + t * ih : m.t + (1 - t) * ih;
    };
    return { all, x, y, lo, hi, ticks: niceTicks(lo, hi) };
  }, [points, forecast, bands, lowerBetter, iw, ih, m.l, m.t]);

  if (!geo) return <div className="chart-empty">유효한 기록이 없습니다.</div>;
  const { all, x, y, lo, hi, ticks } = geo;
  const clampY = (v) => y(Math.max(lo, Math.min(hi, v)));
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date)},${y(p.value)}`).join(' ');
  const last = points.at(-1);
  // X축 날짜: 오른쪽(예상)부터 채우고, 좁아서 겹치는 라벨은 건너뛴다
  const xLabels = new Set();
  let lastX = Infinity;
  for (let i = all.length - 1; i >= 0; i -= 1) {
    const px = x(all[i].date);
    if (lastX - px >= 38) { xLabels.add(all[i].date); lastX = px; }
  }

  const nearest = (clientX, box) => {
    const px = ((clientX - box.left) / box.width) * width;
    let best = 0;
    all.forEach((p, i) => { if (Math.abs(x(p.date) - px) < Math.abs(x(all[best].date) - px)) best = i; });
    return best;
  };

  const h = hover != null ? all[hover] : null;
  const tipRows = h
    ? h.kind === 'fc'
      ? [
        { key: 'v', value: `${fmt(forecast.y)}${unit}`, label: '예상치', swatch: 's-fc' },
        { key: 'r', value: `${fmt(forecast.lo)}–${fmt(forecast.hi)}`, label: '80% 범위' },
        ...(forecast.label ? [{ key: 'g', value: forecast.label, label: '예상 판정' }] : []),
      ]
      : [
        { key: 'v', value: `${fmt(h.value)}${unit}`, label: '측정 기록', swatch: 's-obs' },
        ...(h.label ? [{ key: 'g', value: h.label, label: '판정' }] : []),
      ]
    : [];

  return (
    <div className="trend" ref={wrapRef}>
      <svg
        key={animKey}
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        role="img"
        aria-label={ariaLabel}
        tabIndex={0}
        className="trend-svg"
        onPointerMove={(e) => setHover(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); setHover(Math.min(all.length - 1, (hover ?? -1) + 1)); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); setHover(Math.max(0, (hover ?? all.length) - 1)); }
          if (e.key === 'Escape') setHover(null);
        }}
      >
        <defs>
          <clipPath id={`clip-${animKey}`}><rect x={m.l} y={m.t} width={iw} height={ih} /></clipPath>
        </defs>

        {/* 등급 구간 띠 */}
        <g className="bands" clipPath={`url(#clip-${animKey})`}>
          {bands.map((b) => {
            const y1 = clampY(b.from);
            const y2 = clampY(b.to);
            const top = Math.min(y1, y2);
            const hgt = Math.abs(y2 - y1);
            if (hgt < 1) return null;
            return <rect key={b.label} x={m.l} y={top} width={iw} height={hgt} className={`band ${b.tone}`} />;
          })}
        </g>
        {bands.map((b) => {
          const y1 = clampY(b.from);
          const y2 = clampY(b.to);
          const hgt = Math.abs(y2 - y1);
          if (hgt < 14) return null;
          return <text key={b.label} x={m.l + iw + 10} y={(y1 + y2) / 2 + 4} className={`band-label ${b.tone}`}>{b.label}</text>;
        })}
        {[...new Set(bands.flatMap((b) => [b.from, b.to]).filter((v) => Number.isFinite(v) && v > lo && v < hi))].map((v) => (
          <line key={v} x1={m.l} x2={m.l + iw} y1={y(v)} y2={y(v)} className="band-edge" />
        ))}

        {/* 축 */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={m.l + iw} y1={y(t)} y2={y(t)} className="grid" />
            <text x={m.l - 10} y={y(t) + 4} textAnchor="end" className="tick">{fmt(t)}</text>
          </g>
        ))}
        {goodLabel && <text x={m.l} y={14} className="axis-note">↑ {goodLabel}</text>}
        {all.filter((p) => xLabels.has(p.date)).map((p) => (
          <text key={p.date} x={x(p.date)} y={height - 10} textAnchor="middle" className={`tick ${p.kind === 'fc' ? 'tick-fc' : ''}`}>
            {p.kind === 'fc' ? '예상' : fmtShort(p.date)}
          </text>
        ))}

        {/* 예측: 범위 콘 + 점선 */}
        {forecast && last && (
          <g className="fc">
            <polygon
              className="fc-cone"
              points={`${x(last.date)},${y(last.value)} ${x(forecast.date)},${clampY(forecast.lo)} ${x(forecast.date)},${clampY(forecast.hi)}`}
            />
            <line className="fc-range" x1={x(forecast.date)} x2={x(forecast.date)} y1={clampY(forecast.lo)} y2={clampY(forecast.hi)} />
            <line className="fc-line" x1={x(last.date)} y1={y(last.value)} x2={x(forecast.date)} y2={y(forecast.y)} />
            <circle className="fc-dot" cx={x(forecast.date)} cy={y(forecast.y)} r={hover === all.length - 1 ? 7 : 5.5} />
          </g>
        )}

        {/* 측정 라인 */}
        <path d={line} className="obs-line" pathLength="1" />
        {points.map((p, i) => (
          <circle
            key={p.date}
            cx={x(p.date)} cy={y(p.value)} r={hover === i ? 6.5 : 4.5}
            className="obs-dot" style={{ '--i': i }}
          />
        ))}

        {/* 크로스헤어 */}
        {h && <line className="crosshair" x1={x(h.date)} x2={x(h.date)} y1={m.t} y2={m.t + ih} />}
      </svg>
      <ChartTooltip
        visible={!!h}
        x={h ? x(h.date) : 0}
        y={h ? (h.kind === 'fc' ? y(forecast.y) : y(h.value)) : 0}
        width={width}
        title={h ? (h.kind === 'fc' ? `${fmtShort(h.date)} 예상` : fmtShort(h.date)) : ''}
        rows={tipRows}
      />
    </div>
  );
}
