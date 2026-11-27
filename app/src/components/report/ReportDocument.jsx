import { useEffect, useMemo, useRef } from 'react';
import { peers, standards } from '../../data.js';
import { BODY, FITNESS, ITEM_META, standardFor } from '../../lib/grading.js';
import { fmtFull, fmtShort } from '../../lib/members.js';
import { peerScore } from '../../lib/peer.js';
import { fmtNum, forecastMember } from '../../lib/predict.js';
import { goalsOf, profileOf, strengthsOf, summaryOf } from '../../lib/report.js';
import GradeBadge from '../GradeBadge.jsx';
import RadarChart from '../charts/RadarChart.jsx';
import GradeHistory from '../charts/GradeHistory.jsx';
import { Legend } from '../charts/ChartTooltip.jsx';

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
};
const signed = (item, d) => `${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmtNum(item, Math.abs(d))}`;

// 신체조성 게이지 표시 범위
const GAUGE = { BMI: [14, 34], 체지방률: { 남: [0, 40], 여: [8, 48] } };

function AutoTextarea({ value, onChange, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  return <textarea ref={ref} value={value} onChange={onChange} rows={4} {...rest} />;
}

/**
 * 리포트 본문. mode='screen'이면 트레이너 칸이 입력창, 'print'면 텍스트로 표시.
 * 같은 DOM을 쓰고 배치는 CSS(report.css)가 모드별로 정한다.
 */
export default function ReportDocument({ member, notes, onNotesChange, mode = 'screen', toolbar = null }) {
  const editable = mode === 'screen' && !!onNotesChange;
  const r = member.latest.result;
  const age = r.age ?? member.age;
  const firstR = member.sessions[0].result;

  const profile = useMemo(() => profileOf(r, peers, member.sex, age), [r, member.sex, age]);
  const sw = useMemo(() => strengthsOf(profile), [profile]);
  const goals = useMemo(() => goalsOf(r, standards, member.sex, age, peers), [r, member.sex, age]);
  const fc = useMemo(() => forecastMember(member, standards), [member]);
  const [leadStrong, leadRest] = summaryOf(r, sw);
  const set = (k) => (e) => onNotesChange({ ...notes, [k]: e.target.value });

  const radarSeries = [
    { id: 'me', label: `최근 ${fmtShort(member.lastDate)}`, swatch: 's-me', primary: true, values: profile.map((p) => p.score) },
    { id: 'cut', label: '1등급 기준', swatch: 's-cut', values: FITNESS.map((n) => peerScore(peers, member.sex, age, n, standardFor(standards, member.sex, age, n)?.cuts[0])) },
    ...(member.sessions.length > 1
      ? [{ id: 'first', label: `첫 회차 ${fmtShort(member.firstDate)}`, swatch: 's-first', values: FITNESS.map((n) => (firstR.items?.[n]?.state === 'ok' ? peerScore(peers, member.sex, age, n, firstR.items[n].value) : null)) }]
      : []),
  ];

  return (
    <article className={`report report--${mode}`} aria-label={`${member.name} 님의 운동 리포트`}>
      {/* 헤더 */}
      <header className="r-sec r-head">
        <p className="meta-row">
          <span className="dot" aria-hidden />
          <span>국민체력100 개인 운동 리포트</span>
          <span>발행 {todayStr()}</span>
        </p>
        <h1 className="r-title">{member.name} 님의 운동 리포트</h1>
        <dl className="r-info">
          <div><dt>회원번호</dt><dd>{member.id}</dd></div>
          <div><dt>성별 · 나이</dt><dd>{member.sex} · 만 {age}세</dd></div>
          <div><dt>최근 측정일</dt><dd>{fmtFull(member.lastDate)}</dd></div>
          <div><dt>측정 횟수</dt><dd>{member.sessions.length}회 <span className="muted">({fmtShort(member.firstDate)}–{fmtShort(member.lastDate)})</span></dd></div>
        </dl>
      </header>

      {toolbar && <div className="r-toolbar">{toolbar}</div>}

      {/* 종합 결과 */}
      <section className="r-sec r-summary">
        <div className="r-grade">
          <span className="r-label">종합등급</span>
          <GradeBadge result={r} size="xl" />
        </div>
        <div className="r-summary-text">
          <p className="lead"><strong>{leadStrong}</strong> {leadRest}</p>
          {fc.enough && fc.result && (
            <p className="r-forecast">
              <span className="dot" aria-hidden />다음 회차 예상 <strong>{fc.result.status === 'graded' ? `${fc.result.grade}등급` : '판정 보류'}</strong>
              <span className="muted"> · 지금 추세가 이어질 때의 참고치</span>
            </p>
          )}
        </div>
      </section>

      {/* 등급 변화 */}
      <section className="r-sec r-history">
        <h2 className="r-h">종합등급 변화</h2>
        <GradeHistory sessions={member.sessions} height={mode === 'print' ? 104 : 160} interactive={mode === 'screen'} />
      </section>

      {/* 체력 프로필: 레이더 */}
      <section className="r-sec r-radar">
        <h2 className="r-h">체력 프로필 <span className="r-h-sub">동일 연령대 백분위</span></h2>
        <RadarChart
          animate={mode !== 'print'}
          axes={FITNESS.map((n) => ({ key: n, label: ITEM_META[n].factor }))}
          series={radarSeries}
          describe={(i) => {
            const p = profile[i];
            return { title: p.factor, rows: [{ key: 'v', value: p.value != null ? `${fmtNum(p.item, p.value)}${p.unit}` : '–', label: `${p.gradeLabel}${p.top ? ` · 상위 ${p.top}%` : ''}` }] };
          }}
          ariaLabel={`${member.name} 체력 6요인 레이더 차트`}
        />
        <Legend items={radarSeries} />
      </section>

      {/* 동일 연령대 비교 막대 */}
      <section className="r-sec r-peer">
        <h2 className="r-h">동일 연령대 비교 <span className="r-h-sub">{member.sex} {age}세 기준</span></h2>
        <ul className="peer-bars">
          {profile.map((p, i) => (
            <li key={p.item} style={{ '--i': i }}>
              <span className="pb-name">{p.factor}</span>
              <span className="pb-track" title={p.top ? `상위 ${p.top}%` : '기록 없음'}>
                <span className="pb-mid" aria-hidden />
                <span className={`pb-fill ${p.score != null && p.score >= 50 ? 'hi' : ''}`} style={{ '--w': `${Math.max(2, p.score ?? 0)}%` }} />
              </span>
              <span className="pb-val">{p.top ? `상위 ${p.top}%` : '–'}</span>
              <span className={`pill-grade ${p.grade ? `pg${p.grade}` : 'warn'}`}>{p.gradeLabel}</span>
            </li>
          ))}
        </ul>
        <p className="r-foot muted">가운데 점선 = 중앙값(50%). 막대가 길수록 동일 연령대에서 백분위가 높습니다.</p>
      </section>

      {/* 강점 · 보완점 */}
      <section className="r-sec r-strength">
        <div className="sw-col">
          <h2 className="r-h">강점</h2>
          {sw.strengths.map((p) => (
            <div key={p.item} className="sw-card">
              <span className="sw-factor">{p.factor}</span>
              <span className="sw-val">{fmtNum(p.item, p.value)}<small>{p.unit}</small></span>
              <span className="muted">상위 {p.top}% · {p.gradeLabel}</span>
            </div>
          ))}
        </div>
        <div className="sw-col">
          <h2 className="r-h">보완하면 좋은 점</h2>
          {sw.weaknesses.map((p) => (
            <div key={p.item} className="sw-card weak">
              <span className="sw-factor">{p.factor}</span>
              <span className="sw-val">{fmtNum(p.item, p.value)}<small>{p.unit}</small></span>
              <span className="muted">상위 {p.top}% · {p.gradeLabel}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 신체조성 */}
      <section className="r-sec r-body">
        <h2 className="r-h">신체조성</h2>
        {BODY.map((n) => {
          const it = r.items?.[n];
          const std = standardFor(standards, member.sex, age, n);
          const [lo, hi] = n === 'BMI' ? GAUGE.BMI : GAUGE.체지방률[member.sex] ?? [0, 50];
          const pos = (v) => `${Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100))}%`;
          const ok = it?.state === 'ok';
          const f = firstR.items?.[n];
          const d = ok && f?.state === 'ok' ? it.value - f.value : null;
          return (
            <div key={n} className="gauge">
              <div className="gauge-head">
                <span className="gauge-name">{n}</span>
                <span className="gauge-val">{ok ? fmtNum(n, it.value) : '–'}<small>{ITEM_META[n].unit}</small></span>
                <span className={`pill-grade ${ok && it.inRange ? '' : 'warn'}`}>{it?.gradeLabel ?? '–'}</span>
              </div>
              <div className="gauge-track">
                {std && <span className="gauge-band" style={{ left: pos(std.low.v), right: `calc(100% - ${pos(std.high.v)})` }} />}
                {ok && <span className={`gauge-mark ${it.inRange ? '' : 'out'}`} style={{ left: pos(it.value) }} />}
              </div>
              <div className="gauge-scale muted">
                <span>{lo}</span>
                {std && <span className="gauge-range">권장 {std.low.v}~{std.high.v}</span>}
                <span>{hi}</span>
              </div>
              <p className="r-foot muted">첫 회차 대비 {d == null ? '–' : `${signed(n, d)}${ITEM_META[n].unit}`}</p>
            </div>
          );
        })}
      </section>

      {/* 다음 목표 */}
      <section className="r-sec r-goals">
        <h2 className="r-h">다음 목표 {goals.target && goals.target < r.grade && <span className="r-h-sub">{goals.target}등급 달성 조건</span>}</h2>
        {r.status !== 'graded' ? (
          <p className="muted">{r.label}</p>
        ) : (
          <>
          {r.grade === 1 && (
            <p className="r-goal-done"><strong>최고 등급을 달성했어요.</strong> 1등급을 유지하면서 아래 항목을 더 끌어올려 보세요.</p>
          )}
          <ul className="goals">
            {goals.items.map((g) => {
              const lowerBetter = g.item === '10m 4회 왕복달리기';
              const ratio = lowerBetter ? g.cut / g.current : g.current / g.cut;
              return (
                <li key={g.item} className={g.extra ? 'is-extra' : ''}>
                  {g.extra && <span className="goal-tag">추가 목표</span>}
                  <div className="goal-top">
                    <span className="goal-factor">{g.factor}{g.oneOf && <span className="muted"> (운동체력 중 1개)</span>}</span>
                    <span className="goal-delta">{signed(g.item, g.delta)}{g.unit}</span>
                  </div>
                  <div className="goal-track"><span style={{ '--w': `${Math.max(4, Math.min(100, ratio * 100))}%` }} /></div>
                  <span className="muted goal-sub">현재 {fmtNum(g.item, g.current)}{g.unit} → 목표 {g.cut}{g.unit} ({g.basis})</span>
                </li>
              );
            })}
            {goals.notes.map((t) => <li key={t} className="goal-note">{t}</li>)}
          </ul>
          </>
        )}
      </section>

      {/* 트레이너 소견 */}
      <section className="r-sec r-notes">
        <h2 className="r-h">트레이너 소견</h2>
        {editable ? (
          <AutoTextarea
            className="r-input r-textarea"
            value={notes.opinion}
            onChange={set('opinion')}
            placeholder="회원에게 전할 소견을 적어주세요. 예) 심폐지구력이 꾸준히 오르고 있어요. 주 3회 인터벌 걷기를 이어가면 다음 측정에서 2등급도 가능합니다."
            aria-label="트레이너 소견"
          />
        ) : notes.opinion ? (
          <p className="r-written">{notes.opinion}</p>
        ) : (
          <div className="r-lines" aria-hidden><span /><span /><span /></div>
        )}
      </section>

      {/* 다음 측정일 · 작성자 */}
      <section className="r-sec r-sign">
        <label className="sign-field">
          <span className="r-label">다음 측정일</span>
          {editable ? (
            <input type="date" className="r-input" value={notes.nextDate} onChange={set('nextDate')} />
          ) : (
            <span className="r-written">{notes.nextDate ? fmtFull(notes.nextDate) : <span className="blank" />}</span>
          )}
        </label>
        <label className="sign-field">
          <span className="r-label">작성자</span>
          {editable ? (
            <input type="text" className="r-input" value={notes.author} onChange={set('author')} placeholder="트레이너 이름" maxLength={30} />
          ) : (
            <span className="r-written">{notes.author || <span className="blank" />}<span className="sign-mark">(서명)</span></span>
          )}
        </label>
      </section>
    </article>
  );
}
