import { useEffect, useState } from 'react';
import DataSource, { initialSource, noteId } from './components/DataSource.jsx';
import { fmtFull } from './lib/members.js';
import Dashboard from './pages/Dashboard.jsx';
import Insights from './pages/Insights.jsx';
import Report from './pages/Report.jsx';
import PrintView from './pages/PrintView.jsx';

const TABS = [
  { id: 'dashboard', label: '대시보드' },
  { id: 'insights', label: '시각화·예측' },
  { id: 'report', label: '개인리포트' },
];

const readHash = () => {
  const [tab, member] = window.location.hash.replace('#/', '').split('/');
  const valid = tab === 'print' || TABS.some((t) => t.id === tab);
  let id;
  try { id = member && decodeURIComponent(member); } catch { id = member; }
  return { tab: valid ? tab : 'dashboard', member: id || null };
};

export default function App() {
  const [route, setRoute] = useState(readHash);
  const [source, setSource] = useState(initialSource);
  const { db } = source;
  // 탭을 옮겨도 보고 있던 회원을 이어서 보여준다
  const [lastMember, setLastMember] = useState(route.member);

  useEffect(() => {
    const onHash = () => setRoute(readHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => { if (route.member) setLastMember(route.member); }, [route.member]);

  const go = (tab, member, { keepScroll = false } = {}) => {
    window.location.hash = `#/${tab}${member ? `/${encodeURIComponent(member)}` : ''}`;
    if (!keepScroll) window.scrollTo({ top: 0 });
  };

  // 출력 전용 탭: 상단 메뉴 없이 A4 페이지만
  const member = db.members.find((m) => m.id === route.member);
  const missing = route.member && !member;
  const unavailable = <section className="page"><h1>회원 기록을 찾을 수 없습니다</h1><p>대시보드에서 해당 회원의 측정 CSV를 열어 주세요.</p><a href="#/dashboard">대시보드로 이동</a></section>;
  if (route.tab === 'print') return member ? <PrintView member={member} noteId={noteId(source, member)} /> : unavailable;

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#/dashboard" onClick={(e) => { e.preventDefault(); go('dashboard'); }}>
            <span className="dot" aria-hidden />
            국민체력100<span className="brand-sub">회원관리</span>
          </a>
          <nav className="tabs" role="tablist" aria-label="주요 메뉴">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={route.tab === t.id}
                className={`tab ${route.tab === t.id ? 'is-active' : ''}`}
                onClick={() => go(t.id, t.id === 'dashboard' ? null : lastMember)}
              >
                {t.label}
              </button>
            ))}
          </nav>
          <span className="topbar-meta">기준일 {fmtFull(db.refDate)}</span>
        </div>
      </header>

      <main className="page" key={route.tab}>
        {route.tab === 'dashboard' && <><DataSource source={source} onChange={(next) => { setSource(next); setLastMember(null); go('dashboard'); }} /><Dashboard key={source.name || 'demo'} db={db} onOpenReport={(id) => go('report', id)} onOpenInsights={(id) => go('insights', id)} /></>}
        {missing && route.tab !== 'dashboard' && unavailable}
        {!missing && route.tab === 'insights' && (
          <Insights
            db={db}
            memberId={route.member}
            onSelect={(id) => go('insights', id, { keepScroll: true })}
            onOpenReport={(id) => go('report', id)}
          />
        )}
        {!missing && route.tab === 'report' && (
          <Report key={member?.id} db={db} member={member ?? db.members[0]} noteId={noteId(source, member ?? db.members[0])} onSelect={(id) => go('report', id, { keepScroll: true })} />
        )}
      </main>
    </>
  );
}
