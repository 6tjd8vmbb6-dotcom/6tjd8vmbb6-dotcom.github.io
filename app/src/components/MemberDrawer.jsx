import { useEffect, useRef } from 'react';
import { ALL_ITEMS, BODY, GRADE_SUMMARY, upgradeGap } from '../lib/grading.js';
import { fmtFull, fmtShort } from '../lib/members.js';
import { peerTop } from '../lib/peer.js';
import { peers, CONFIG } from '../data.js';
import GradeBadge, { Elapsed } from './GradeBadge.jsx';

function leadText(r) {
  if (r.status === 'graded') return [`종합 ${r.grade}등급.`, GRADE_SUMMARY[r.grade]];
  if (r.status === 'na') return ['성인 기준 적용 대상 아님.', '만 19~64세에만 성인기 기준을 적용합니다.'];
  return ['판정 보류.', r.label.replace(/^판정 보류 \(|\)$/g, '')];
}

export default function MemberDrawer({ member, onClose, onOpenReport, onOpenInsights }) {
  const closeRef = useRef(null);

  useEffect(() => {
    if (!member) return undefined;
    const trigger = document.activeElement;
    closeRef.current?.focus();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      const buttons = closeRef.current?.closest('aside')?.querySelectorAll('button');
      if (!buttons?.length) return;
      const edge = e.shiftKey ? 0 : buttons.length - 1;
      if (document.activeElement === buttons[edge]) {
        e.preventDefault();
        buttons[e.shiftKey ? buttons.length - 1 : 0].focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = oldOverflow;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [member, onClose]);

  if (!member) return null;
  const r = member.latest.result;
  const [leadStrong, leadRest] = leadText(r);
  const gaps = upgradeGap(r);

  return (
    <div className="drawer-root">
      <div className="scrim" onClick={onClose} aria-hidden />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={`${member.name} 회원 상세`}>
        <div className="drawer-head">
          <p className="meta-row">
            <span>{member.id}</span><span>{member.sex} · {member.age}세</span><span>측정 {member.sessions.length}회</span>
          </p>
          <button ref={closeRef} className="icon-btn" onClick={onClose} aria-label="닫기">✕</button>
        </div>

        <div className="drawer-title">
          <h2>{member.name}</h2>
          <GradeBadge result={r} size="lg" />
        </div>

        <p className="lead small"><strong>{leadStrong}</strong> {leadRest}</p>
        {gaps.length > 0 && (
          <p className="gap-note">
            <span className="dot" aria-hidden />{r.grade - 1}등급까지 · {gaps.join(', ')}
          </p>
        )}

        <dl className="facts">
          <div><dt>최근 측정</dt><dd>{fmtFull(member.lastDate)}</dd></div>
          <div><dt>마지막 측정 후</dt><dd><Elapsed days={member.daysSince} late={member.absent} /></dd></div>
          <div><dt>첫 측정</dt><dd>{fmtFull(member.firstDate)}</dd></div>
        </dl>

        <h3 className="drawer-h3">최근 측정 항목 <span className="muted">{fmtShort(member.lastDate)}</span></h3>
        {r.items ? (
          <>
          <table className="items-table">
            <thead><tr><th>항목</th><th className="num">기록</th><th>판정</th><th className="num">연령대 순위</th></tr></thead>
            <tbody>
              {ALL_ITEMS.map((n) => {
                const it = r.items[n];
                const top = it.state === 'ok' ? peerTop(peers, member.sex, r.age, n, it.value) : null;
                const warn = it.state !== 'ok' || (BODY.includes(n) && !it.inRange) || (!BODY.includes(n) && !it.grade);
                return (
                  <tr key={n}>
                    <td><span className="factor">{it.factor}</span><span className="item-name">{n}</span></td>
                    <td className="num">{it.state === 'ok' ? <>{it.value}<span className="unit">{it.unit}</span></> : <span className="muted">{it.raw ?? '–'}</span>}</td>
                    <td className={warn ? 'warn' : ''}>{it.gradeLabel}</td>
                    <td className="num">{top != null ? `상위 ${top}%` : <span className="muted">–</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="table-note">판정은 국가 고정 기준, 순위는 같은 성별·연령대 측정자 중 위치입니다.</p>
          </>
        ) : (
          <p className="muted">{r.label}</p>
        )}

        <h3 className="drawer-h3">회차별 종합등급</h3>
        <ol className="history">
          {member.sessions.map((s) => (
            <li key={s.date}>
              <span className="muted">{fmtShort(s.date)}</span>
              <GradeBadge result={s.result} size="sm" />
            </li>
          ))}
        </ol>

        <div className="drawer-actions">
          <button className="btn btn-primary" onClick={() => onOpenReport(member.id)}>개인리포트 보기 <span aria-hidden>→</span></button>
          <button className="btn btn-outline" onClick={() => onOpenInsights(member.id)}>추이·예측 보기</button>
        </div>
      </aside>
    </div>
  );
}
