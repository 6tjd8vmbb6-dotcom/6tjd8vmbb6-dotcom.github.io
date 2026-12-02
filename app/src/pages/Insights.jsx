import { useEffect, useMemo, useState } from 'react';
import { peers, standards } from '../data.js';
import { ALL_ITEMS, BODY, FITNESS, ITEM_META, MOTOR, standardFor } from '../lib/grading.js';
import { fmtFull, fmtShort } from '../lib/members.js';
import { peerScore, peerTop } from '../lib/peer.js';
import { MIN_SESSIONS, decimals, fmtNum, forecastMember, isImprovement, seriesOf } from '../lib/predict.js';
import GradeBadge from '../components/GradeBadge.jsx';
import MemberPicker from '../components/MemberPicker.jsx';
import { CountUp, Reveal } from '../components/Motion.jsx';
import RadarChart from '../components/charts/RadarChart.jsx';
import TrendChart from '../components/charts/TrendChart.jsx';
import { Legend } from '../components/charts/ChartTooltip.jsx';

const unitOf = (n) => ITEM_META[n].unit;
const signed = (item, d) => `${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmtNum(item, Math.abs(d))}`;

/** 체력 항목 등급 구간 → 차트 배경 띠 */
function gradeBands(std) {
  if (!std) return [];
  const [c1, c2, c3] = std.cuts;
  if (std.dir === '이하') {
    return [
      { from: -Infinity, to: c1, label: '1등급', tone: 'b1' },
      ...(c2 != null ? [{ from: c1, to: c2, label: '2등급', tone: 'b2' }] : []),
    ];
  }
  return [
    { from: c1, to: Infinity, label: '1등급', tone: 'b1' },
    ...(c2 != null ? [{ from: c2, to: c1, label: '2등급', tone: 'b2' }] : []),
    ...(c3 != null ? [{ from: c3, to: c2, label: '3등급', tone: 'b3' }] : []),
  ];
}

/** 한 단계 위 항목 등급까지 남은 차이 */
function nextGap(item, it, std) {
  if (!it || it.state !== 'ok' || !std) return null;
  if (BODY.includes(item)) {
    if (it.inRange) return { text: '범위 내', done: true };
    const { low, high } = std;
    const below = low && (low.inclusive ? it.value < low.v : it.value <= low.v);
    const bound = below ? low : high;
    const condition = below ? (bound.inclusive ? '이상' : '초과') : (bound.inclusive ? '이하' : '미만');
    return { text: `${bound.v}${unitOf(item)} ${condition} 필요` };
  }
  if (it.grade === 1) return { text: '최고 등급', done: true };
  const target = it.grade ? it.grade - 1 : MOTOR.includes(item) ? 2 : 3;
  const cut = std.cuts[target - 1];
  if (cut == null) return null;
  const d = cut - it.value;
  return { text: `${target}등급까지 ${signed(item, d)}${unitOf(item)}` };
}

export default function Insights({ db, memberId, onSelect, onOpenReport }) {
  const { members } = db;
  const member = members.find((m) => m.id === memberId) ?? members[0];
  const [sessionIdx, setSessionIdx] = useState(member.sessions.length - 1);
  const [item, setItem] = useState(FITNESS[0]);
  const [hidden, setHidden] = useState(() => new Set());

  useEffect(() => { setSessionIdx(member.sessions.length - 1); }, [member]);

  const session = member.sessions[Math.min(sessionIdx, member.sessions.length - 1)];
  const r = session.result;
  const firstR = member.sessions[0].result;
  const age = r.age ?? member.age;
  const fc = useMemo(() => forecastMember(member, standards), [member]);
  const latest = member.latest.result;

  // ---- 레이더 ----
  const axes = FITNESS.map((n) => ({ key: n, label: ITEM_META[n].factor }));
  const scoreOf = (res, n) => (res.items?.[n]?.state === 'ok' ? peerScore(peers, member.sex, age, n, res.items[n].value) : null);
  // 비교선: 1등급 기준 + 첫 회차 (1회차를 보고 있으면 첫 회차 선은 없음)
  const radarSeries = [
    { id: 'me', label: `${sessionIdx + 1}회차 ${fmtShort(session.date)}`, swatch: 's-me', primary: true, values: FITNESS.map((n) => scoreOf(r, n)) },
    { id: 'cut', label: '1등급 기준', swatch: 's-cut', values: FITNESS.map((n) => peerScore(peers, member.sex, age, n, standardFor(standards, member.sex, age, n)?.cuts[0])) },
    ...(sessionIdx > 0
      ? [{ id: 'first', label: `첫 회차 ${fmtShort(member.firstDate)}`, swatch: 's-first', values: FITNESS.map((n) => scoreOf(firstR, n)) }]
      : []),
  ];
  const describe = (i) => {
    const n = FITNESS[i];
    const it = r.items?.[n];
    const top = it?.state === 'ok' ? peerTop(peers, member.sex, age, n, it.value) : null;
    // 툴팁은 핵심만: 기록 + 판정·또래 위치 (비교값은 범례·등급표에서 확인)
    return {
      title: ITEM_META[n].factor,
      rows: [
        { key: 'me', value: it?.state === 'ok' ? `${fmtNum(n, it.value)}${unitOf(n)}` : it?.gradeLabel ?? '–', label: `${it?.gradeLabel ?? ''}${top ? ` · 상위 ${top}%` : ''}` },
      ],
    };
  };
  const toggle = (id) => setHidden((h) => { const s = new Set(h); s.has(id) ? s.delete(id) : s.add(id); return s; });

  const selectItem = (n) => {
    setItem(n);
  };

  // ---- 추이 ----
  const trendStd = standardFor(standards, member.sex, age, item);
  const trendPts = seriesOf(member, item);
  const trendFc = fc.items[item]?.enough ? { date: fc.date, y: fc.items[item].pred, lo: fc.items[item].lo, hi: fc.items[item].hi, label: fc.items[item].gradeLabel } : null;
  const fcLabel = fc.result?.status === 'graded' ? `${fc.result.grade}등급` : fc.result ? '판정 보류' : null;
  const gradeDir = fc.result?.grade && latest.grade ? Math.sign(latest.grade - fc.result.grade) : 0;

  return (
    <>
      <section className="hero">
        <p className="meta-row">
          <span className="dot" aria-hidden />
          <span>회원별 추이와 다음 회차 예측</span>
          <span>측정 {member.sessions.length}회</span>
          <span>{fmtFull(member.firstDate)} – {fmtShort(member.lastDate)}</span>
        </p>
        <h1 className="display">시각화·예측</h1>
        <p className="lead">
          <strong>{member.name} 회원, 현재 {latest.label}.</strong>{' '}
          {fcLabel ? `다음 회차 예상은 ${fcLabel}입니다. ` : ''}
          차트에 마우스를 올리면 값을, 레이더 축이나 표의 행을 누르면 그 항목의 추이를 볼 수 있어요.
        </p>
      </section>

      <div className="rule" aria-hidden />

      <div className="picker-bar">
        <MemberPicker members={members} value={member.id} onChange={onSelect} />
        <div className="session-chips" role="group" aria-label="회차 선택">
          {member.sessions.map((s, i) => (
            <button
              key={s.date}
              type="button"
              className={`chip ${i === sessionIdx ? 'is-active' : ''}`}
              aria-pressed={i === sessionIdx}
              onClick={() => setSessionIdx(i)}
            >
              {i + 1}회차 <span className="chip-sub">{fmtShort(s.date)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 레이더 + 등급표 */}
      <div className="insight-grid" key={`grid-${member.id}`}>
        <Reveal className="card radar-card">
          <div className="card-head">
            <div>
              <h2 className="h3">종합 체력 레이더</h2>
              <p className="muted small">동일 연령대 백분위 (0 = 최하, 100 = 최상)</p>
            </div>
            <GradeBadge result={r} size="md" />
          </div>
          <RadarChart
            axes={axes}
            series={radarSeries}
            hidden={hidden}
            activeAxis={FITNESS.indexOf(item)}
            onAxisSelect={(i) => selectItem(FITNESS[i])}
            describe={describe}
            ariaLabel={`${member.name} ${fmtShort(session.date)} 체력 6요인 동일 연령대 백분위 레이더 차트`}
          />
          <Legend items={radarSeries} hidden={hidden} onToggle={toggle} />
        </Reveal>

        <Reveal className="card table-card" delay={90}>
          <div className="card-head">
            <div>
              <h2 className="h3">항목별 등급표</h2>
              <p className="muted small">{fmtFull(session.date)} · 행을 누르면 아래 추이 차트가 바뀝니다</p>
            </div>
          </div>
          <table className="grade-table">
            <thead>
              <tr><th>항목</th><th className="num">기록</th><th>판정</th><th className="num col-sm">연령대 순위</th><th className="num">첫 회차 대비</th><th className="col-sm">다음 단계</th></tr>
            </thead>
            <tbody>
              {ALL_ITEMS.map((n, i) => {
                const it = r.items?.[n];
                const f = firstR.items?.[n];
                const std = standardFor(standards, member.sex, age, n);
                const top = it?.state === 'ok' ? peerTop(peers, member.sex, age, n, it.value) : null;
                const d = it?.state === 'ok' && f?.state === 'ok' ? it.value - f.value : null;
                const good = d != null ? isImprovement(n, d) : null;
                const gap = nextGap(n, it, std);
                const isFit = FITNESS.includes(n);
                const warn = !it || it.state !== 'ok' || (BODY.includes(n) ? !it.inRange : !it.grade);
                return (
                  <tr
                    key={n}
                    className={`${isFit ? 'is-clickable' : ''} ${item === n ? 'is-selected' : ''} ${i === FITNESS.length ? 'group-start' : ''}`}
                    style={{ '--i': i }}
                    onClick={isFit ? () => selectItem(n) : undefined}
                    tabIndex={isFit ? 0 : undefined}
                    onKeyDown={isFit ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectItem(n); } } : undefined}
                  >
                    <td><span className="factor">{ITEM_META[n].factor}</span><span className="item-name">{n}</span></td>
                    <td className="num">{it?.state === 'ok' ? <>{fmtNum(n, it.value)}<span className="unit">{unitOf(n)}</span></> : <span className="muted">–</span>}</td>
                    <td><span className={`pill-grade ${warn ? 'warn' : ''} ${it?.grade ? `pg${it.grade}` : ''}`}>{it?.gradeLabel ?? '–'}</span></td>
                    <td className="num col-sm">{top ? `상위 ${top}%` : <span className="muted">–</span>}</td>
                    <td className={`num delta ${good === true ? 'good' : good === false ? 'bad' : ''}`}>{d == null ? '–' : signed(n, d)}</td>
                    <td className={`col-sm gap ${gap?.done ? 'done' : ''}`}>{gap?.text ?? '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="table-note">판정은 국가 고정 기준, 순위는 같은 성별·연령대 측정자 중 위치라 서로 다를 수 있습니다.</p>
        </Reveal>
      </div>

      {/* 항목별 추이 */}
      <Reveal className="card trend-card">
        <div className="card-head wrap">
          <div>
            <h2 className="h3">항목별 추이</h2>
            <p className="muted small">배경 띠는 {member.sex}·{age}세 등급 구간, 점선은 다음 회차 예상치와 80% 범위</p>
          </div>
          <div className="chips item-chips" role="tablist" aria-label="항목 선택">
            {FITNESS.map((n) => (
              <button key={n} type="button" role="tab" aria-selected={item === n} className={`chip ${item === n ? 'is-active' : ''}`} onClick={() => selectItem(n)}>
                {ITEM_META[n].factor}
              </button>
            ))}
          </div>
        </div>
        <TrendSummary key={JSON.stringify([member.id, item])} item={item} pts={trendPts} fcItem={fc.items[item]} />
        <TrendChart
          animKey={`${member.id}-${item}`}
          points={trendPts}
          forecast={trendFc}
          bands={gradeBands(trendStd)}
          lowerBetter={trendStd?.dir === '이하'}
          unit={unitOf(item)}
          fmt={(v) => fmtNum(item, v)}
          goodLabel={trendStd?.dir === '이하' ? '위로 갈수록 우수 (기록이 짧을수록)' : '위로 갈수록 우수'}
          ariaLabel={`${member.name} ${item} 회차별 추이와 다음 회차 예상`}
        />
        <Legend items={[{ id: 'obs', label: '측정 기록', swatch: 's-obs' }, { id: 'fc', label: '다음 회차 예상', swatch: 's-fc' }]} />
      </Reveal>

      {/* 신체조성 */}
      <Reveal className="body-grid" as="section" aria-label="신체조성">
        {BODY.map((n, i) => {
          const std = standardFor(standards, member.sex, age, n);
          const pts = seriesOf(member, n);
          const it = latest.items?.[n];
          const f = fc.items[n];
          const d = pts.length > 1 ? pts.at(-1).value - pts[0].value : null;
          return (
            <div key={n} className="card body-card" style={{ '--delay': `${i * 90}ms` }}>
              <div className="card-head">
                <div>
                  <h2 className="h3">{n}</h2>
                  <p className="muted small">권장범위 {std?.low?.v}{std?.low?.inclusive ? ' 이상' : ' 초과'} ~ {std?.high?.v}{std?.high?.inclusive ? ' 이하' : ' 미만'} {unitOf(n)}</p>
                </div>
                <div className="body-now">
                  <span className="body-val">{it?.state === 'ok' ? <CountUp key={JSON.stringify([member.id, session.date, n])} value={it.value} decimals={1} /> : '–'}<small>{unitOf(n)}</small></span>
                  <span className={`pill-grade ${it?.inRange ? '' : 'warn'}`}>{it?.gradeLabel ?? '–'}</span>
                </div>
              </div>
              <p className="body-meta muted small">
                첫 회차 대비 {d == null ? '–' : `${signed(n, d)}${unitOf(n)}`}
                {f?.enough && <> · 다음 회차 예상 {fmtNum(n, f.pred)}{unitOf(n)}</>}
              </p>
              <TrendChart
                animKey={`${member.id}-${n}`}
                points={pts}
                forecast={f?.enough ? { date: fc.date, y: f.pred, lo: f.lo, hi: f.hi, label: f.gradeLabel } : null}
                bands={std ? [{ from: std.low?.v ?? -Infinity, to: std.high?.v ?? Infinity, label: '권장범위', tone: 'ok' }] : []}
                unit={unitOf(n)}
                fmt={(v) => fmtNum(n, v)}
                height={220}
                goodLabel={null}
                ariaLabel={`${member.name} ${n} 회차별 추이와 권장범위`}
              />
            </div>
          );
        })}
      </Reveal>

      {/* 다음 측정 예상치 */}
      <Reveal className="forecast" as="section" aria-label="다음 측정 예상치">
        <div className="section-head">
          <h2 className="h2">다음 측정 예상치</h2>
          <p className="muted">{fmtShort(fc.date)} 기준 · 주 1회 측정 가정 · 회차별 선형 추세 · 80% 범위</p>
        </div>

        {!fc.enough ? (
          <p className="empty">측정이 {MIN_SESSIONS}회 이상 쌓여야 예측할 수 있습니다. (현재 {member.sessions.length}회)</p>
        ) : (
          <>
            <div className="fc-hero">
              <div className="fc-col">
                <p className="muted small">현재 · {fmtShort(member.lastDate)}</p>
                <GradeBadge result={latest} size="xl" />
              </div>
              <div className={`fc-arrow ${gradeDir > 0 ? 'up' : gradeDir < 0 ? 'down' : ''}`} aria-hidden>
                <span /><i>→</i>
              </div>
              <div className="fc-col">
                <p className="muted small">예상 · {fmtShort(fc.date)}</p>
                <GradeBadge result={fc.result} size="xl" />
              </div>
              <p className="fc-say">
                <strong>{gradeDir > 0 ? '등급 상승 예상.' : gradeDir < 0 ? '등급 하락 주의.' : '현재 등급 유지 예상.'}</strong>{' '}
                {fc.result?.status === 'hold' ? fc.result.label : '지금 추세가 이어진다고 가정한 참고치입니다.'}
              </p>
            </div>

            <div className="fc-grid">
              {ALL_ITEMS.map((n, i) => {
                const f = fc.items[n];
                const delta = f.pred - f.last;
                const good = isImprovement(n, delta);
                const isFit = FITNESS.includes(n);
                const Tag = isFit ? 'button' : 'div';
                return (
                  <Tag
                    key={n}
                    type={isFit ? 'button' : undefined}
                    className={`fc-card ${isFit ? 'is-clickable' : ''} ${item === n ? 'is-selected' : ''}`}
                    style={{ '--i': i }}
                    onClick={isFit ? () => selectItem(n) : undefined}
                  >
                    <span className="fc-factor">{ITEM_META[n].factor}</span>
                    <span className="fc-values">
                      <span className="muted">{fmtNum(n, f.last)}</span>
                      <span className="fc-to" aria-hidden>→</span>
                      <strong>{fmtNum(n, f.pred)}</strong><small>{unitOf(n)}</small>
                    </span>
                    <span className="fc-range-text muted">범위 {fmtNum(n, f.lo)}–{fmtNum(n, f.hi)}</span>
                    <span className="fc-foot">
                      <span className={`trend-mark ${good === true ? 'good' : good === false ? 'bad' : ''}`}>
                        {Math.abs(f.perWeek) < 0.005 ? '변화 없음' : `주당 ${signed(n, f.perWeek)}${unitOf(n)}`}
                      </span>
                      <span className={`pill-grade ${f.gradeLabel === '등급 외' || f.gradeLabel === '권장범위 외' ? 'warn' : ''} ${f.grade ? `pg${f.grade}` : ''}`}>{f.gradeLabel}</span>
                    </span>
                  </Tag>
                );
              })}
            </div>
            <p className="fc-note muted small">
              회원별 측정 {member.sessions.length}회의 기록으로 계산한 단순 선형 추세입니다. 회차가 적어 오차가 클 수 있으니 상담용 참고치로만 사용하세요.
            </p>
          </>
        )}
      </Reveal>

      <div className="page-actions">
        <button className="btn btn-primary" onClick={() => onOpenReport(member.id)}>리포트 만들기 <span aria-hidden>→</span></button>
      </div>
    </>
  );
}

function TrendSummary({ item, pts, fcItem }) {
  if (pts.length === 0) return null;
  const last = pts.at(-1);
  const d = pts.length > 1 ? last.value - pts[0].value : null;
  const good = d != null ? isImprovement(item, d) : null;
  return (
    <div className="trend-summary">
      <div>
        <span className="muted small">최근 기록</span>
        <strong className="ts-val"><CountUp value={last.value} decimals={decimals(item)} /><small>{ITEM_META[item].unit}</small></strong>
      </div>
      <div>
        <span className="muted small">판정</span>
        <strong>{last.label}</strong>
      </div>
      <div>
        <span className="muted small">첫 회차 대비</span>
        <strong className={good === true ? 'good' : good === false ? 'bad' : ''}>{d == null ? '–' : `${signed(item, d)}${ITEM_META[item].unit}`}</strong>
      </div>
      <div>
        <span className="muted small">다음 회차 예상</span>
        <strong>{fcItem?.enough ? `${fmtNum(item, fcItem.pred)}${ITEM_META[item].unit}` : '–'}</strong>
      </div>
    </div>
  );
}
