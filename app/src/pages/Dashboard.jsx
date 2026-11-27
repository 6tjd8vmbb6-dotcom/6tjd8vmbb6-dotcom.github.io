import { useCallback, useMemo, useState } from 'react';
import { CONFIG } from '../data.js';
import { fmtFull, fmtShort, weekRange } from '../lib/members.js';
import GradeBadge, { ChangeMark, Elapsed } from '../components/GradeBadge.jsx';
import ItemCells from '../components/ItemCells.jsx';
import MemberDrawer from '../components/MemberDrawer.jsx';
import { CountUp, Reveal } from '../components/Motion.jsx';

const GRADE_KEYS = ['1', '2', '3', '4', '5', '6', 'hold', 'na'];
const gradeKey = (m) => (m.latest.result.status === 'graded' ? String(m.latest.result.grade) : m.latest.result.status);
const GRADE_LABEL = { hold: '판정 보류', na: '대상 외' };

const SORTS = {
  id: { label: '회원번호순', fn: (a, b) => a.id.localeCompare(b.id) },
  name: { label: '이름순', fn: (a, b) => a.name.localeCompare(b.name, 'ko') },
  absent: { label: '측정이 오래된 순', fn: (a, b) => b.daysSince - a.daysSince || a.id.localeCompare(b.id) },
  grade: { label: '등급 높은순', fn: (a, b) => (a.latest.result.grade ?? 9) - (b.latest.result.grade ?? 9) || a.id.localeCompare(b.id) },
  recent: { label: '최근 측정순', fn: (a, b) => b.lastDate.localeCompare(a.lastDate) || a.id.localeCompare(b.id) },
};

export default function Dashboard({ db, onOpenReport, onOpenInsights }) {
  const { members, refDate } = db;
  const [query, setQuery] = useState('');
  const [sex, setSex] = useState('all');
  const [grade, setGrade] = useState('all');
  const [sort, setSort] = useState('id');
  const [showAbsent, setShowAbsent] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  const [weekStart, weekEnd] = weekRange(refDate);
  const newThisWeek = members.filter((m) => m.firstDate >= weekStart && m.firstDate <= weekEnd);
  const absent = useMemo(
    () => members.filter((m) => m.absent).sort(SORTS.absent.fn),
    [members],
  );
  const male = members.filter((m) => m.sex === '남').length;

  const dist = useMemo(() => {
    const c = Object.fromEntries(GRADE_KEYS.map((k) => [k, 0]));
    members.forEach((m) => { c[gradeKey(m)] += 1; });
    return c;
  }, [members]);
  const distMax = Math.max(...Object.values(dist), 1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q))
      .filter((m) => sex === 'all' || m.sex === sex)
      .filter((m) => grade === 'all' || gradeKey(m) === grade)
      .sort(SORTS[sort].fn);
  }, [members, query, sex, grade, sort]);

  const selected = members.find((m) => m.id === selectedId) ?? null;
  const closeDrawer = useCallback(() => setSelectedId(null), []);
  const resetFilters = () => { setQuery(''); setSex('all'); setGrade('all'); };

  return (
    <>
      <section className="hero">
        <p className="meta-row">
          <span className="dot" aria-hidden />
          <span>측정 기간 {fmtFull(db.firstDate)} – {fmtShort(db.lastDate)}</span>
          <span>회원 {members.length}명</span>
          <span>측정 {db.sessionCount}회차</span>
        </p>
        <h1 className="display">회원 대시보드</h1>
        <p className="lead">
          <strong>{absent.length > 0 ? `장기 미측정 ${absent.length}명.` : '장기 미측정 회원 없음.'}</strong> {CONFIG.absentMonths}개월 이상 측정하지 않은 회원과 최신 종합등급을 한 화면에서 확인하고, 회원을 눌러 상세 기록을 볼 수 있습니다.
        </p>
      </section>

      <div className="rule" aria-hidden />

      <section className="kpis" aria-label="주요 지표">
        <article className="kpi">
          <p className="kpi-label">전체 회원</p>
          <p className="kpi-value"><CountUp value={members.length} /><span>명</span></p>
          <p className="kpi-sub">남 {male} · 여 {members.length - male}</p>
        </article>

        <article className="kpi">
          <p className="kpi-label">이번 주 신규 회원</p>
          <p className="kpi-value"><CountUp value={newThisWeek.length} /><span>명</span></p>
          <p className="kpi-sub">{fmtShort(weekStart)} – {fmtShort(weekEnd)} 첫 측정 기준</p>
        </article>

        <button
          className={`kpi kpi-action ${showAbsent ? 'is-open' : ''}`}
          onClick={() => setShowAbsent((v) => !v)}
          aria-expanded={showAbsent}
          aria-controls="absent-panel"
        >
          <p className="kpi-label"><span className="dot" aria-hidden />장기 미측정 회원</p>
          <p className="kpi-value"><CountUp value={absent.length} /><span>명</span></p>
          <p className="kpi-sub">
            마지막 측정 후 {CONFIG.absentMonths}개월 이상
            <span className="kpi-more">{showAbsent ? '접기 ↑' : '목록 보기 →'}</span>
          </p>
        </button>
      </section>

      {showAbsent && (
        <section id="absent-panel" className="panel" aria-label="장기 미측정 회원 목록">
          <div className="panel-head">
            <h2 className="h2">장기 미측정 회원</h2>
            <p className="muted">기준일 {fmtFull(refDate)} · 마지막 측정 후 {CONFIG.absentMonths}개월 이상 기록 없음 · 오래된 순</p>
          </div>
          {absent.length === 0 ? (
            <p className="empty">{CONFIG.absentMonths}개월 이상 측정하지 않은 회원이 없습니다.</p>
          ) : (
            <ul className="absent-list">
              {absent.map((m) => (
                <li key={m.id}>
                  <button className="absent-list-row" onClick={() => setSelectedId(m.id)}>
                    <Elapsed days={m.daysSince} late={m.absent} />
                    <span className="absent-list-date">{fmtShort(m.lastDate)}</span>
                    <span className="absent-list-name">{m.name}<span className="muted">{m.id}</span></span>
                    <GradeBadge result={m.latest.result} size="sm" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <Reveal className="dist" aria-label="최신 종합등급 분포">
        <div className="section-head">
          <h2 className="h2">최신 종합등급 분포</h2>
          <p className="muted">막대를 누르면 회원 목록이 해당 등급으로 걸러집니다.</p>
        </div>
        <div className="dist-bars">
          {GRADE_KEYS.filter((k) => !['hold', 'na'].includes(k) || dist[k] > 0).map((k) => (
            <button
              key={k}
              className={`dist-bar ${grade === k ? 'is-active' : ''}`}
              onClick={() => setGrade(grade === k ? 'all' : k)}
              aria-pressed={grade === k}
              aria-label={`${GRADE_LABEL[k] ?? `${k}등급`} ${dist[k]}명`}
            >
              <span className="dist-count"><CountUp value={dist[k]} /></span>
              <span className="dist-track"><span className={`dist-fill f${k}`} style={{ height: `${(dist[k] / distMax) * 100}%` }} /></span>
              <span className="dist-label">{GRADE_LABEL[k] ?? `${k}등급`}</span>
            </button>
          ))}
        </div>
      </Reveal>

      <Reveal className="members" aria-label="회원 목록">
        <div className="section-head">
          <h2 className="h2">회원 목록 <span className="count">{filtered.length}</span></h2>
        </div>

        <div className="toolbar">
          <label className="search">
            <span className="sr-only">회원 검색</span>
            <svg viewBox="0 0 20 20" aria-hidden><circle cx="9" cy="9" r="6" /><path d="M14 14l4 4" /></svg>
            <input type="search" placeholder="이름 또는 회원번호 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <div className="chips" role="group" aria-label="성별">
            {[['all', '전체'], ['남', '남'], ['여', '여']].map(([v, l]) => (
              <button key={v} className={`chip ${sex === v ? 'is-active' : ''}`} aria-pressed={sex === v} onClick={() => setSex(v)}>{l}</button>
            ))}
          </div>
          <select className="select" value={grade} onChange={(e) => setGrade(e.target.value)} aria-label="종합등급">
            <option value="all">전체 등급</option>
            {GRADE_KEYS.map((k) => <option key={k} value={k}>{GRADE_LABEL[k] ?? `${k}등급`}</option>)}
          </select>
          <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="정렬">
            {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </select>
        </div>

        {/* 검색·필터로 행이 줄어도 스크롤이 튀지 않게 공간을 확보하되, 빈 공간이 길어지지 않게 한 화면 이내로 제한 */}
        <div className="table-wrap" style={{ minHeight: `min(${46 + members.length * 61}px, calc(100vh - 300px))` }}>
          <table className="member-table">
            <thead>
              <tr>
                <th>회원</th>
                <th className="col-md">성별·나이</th>
                <th className="col-lg num">측정</th>
                <th>최근 측정</th>
                <th>종합등급</th>
                <th className="col-lg">보완 항목</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m, idx) => (
                <tr key={m.id} onClick={() => setSelectedId(m.id)} className={selectedId === m.id ? 'is-selected' : ''} style={{ '--i': Math.min(idx, 12) }}>
                  <td>
                    <button className="row-link" onClick={(e) => { e.stopPropagation(); setSelectedId(m.id); }}>
                      <span className="m-name">{m.name}</span>
                      <span className="m-id">{m.id}</span>
                    </button>
                  </td>
                  <td className="col-md">{m.sex} · {m.age}세</td>
                  <td className="col-lg num">{m.sessions.length}회</td>
                  <td><span className="next">{fmtShort(m.lastDate)}</span> <Elapsed days={m.daysSince} late={m.absent} /></td>
                  <td><span className="grade-cell"><GradeBadge result={m.latest.result} size="sm" /><ChangeMark change={m.change} /></span></td>
                  <td className="col-lg"><ItemCells result={m.latest.result} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="empty">
              조건에 맞는 회원이 없습니다.
              <button className="btn btn-outline btn-sm" onClick={resetFilters}>필터 초기화</button>
            </div>
          )}
        </div>
      </Reveal>

      <MemberDrawer member={selected} onClose={closeDrawer} onOpenReport={onOpenReport} onOpenInsights={onOpenInsights} />
    </>
  );
}
