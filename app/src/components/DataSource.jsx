import { useRef, useState } from 'react';
import { demo, example, openMeasurements } from '../data.js';
import { NOTES_KEY } from '../lib/report.js';

const key = 'nfa100.measurements.v1';
export function noteId(source, member) {
  return JSON.stringify([source.name ?? null, member.id, member.name]);
}

async function restoreOriginalNotes(file, db) {
  // 이전 버전은 내장 회원 명단에 대해 회원번호만으로 메모를 저장했다.
  if (!crypto.subtle) return;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
  if (Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('') !== 'fb05f560e689217eca37e8820fc7d562186266695ff5dc19efb94702fabafb9f') return;
  for (const member of db.members) {
    const old = localStorage.getItem(NOTES_KEY(member.id));
    const next = NOTES_KEY(noteId(file, member));
    if (old && localStorage.getItem(next) === null) localStorage.setItem(next, old);
  }
}
export function initialSource() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(key));
    if (stored) return { name: stored.name, db: openMeasurements(stored.text) };
  } catch { /* 저장 공간을 사용할 수 없어도 예시로 시작한다. */ }
  return { db: demo };
}

export default function DataSource({ source, onChange }) {
  const input = useRef(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function open(file) {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('2MB 이하의 UTF-8 CSV 파일을 선택해 주세요.');
      const text = await file.text();
      const db = openMeasurements(text);
      try { await restoreOriginalNotes(file, db); }
      catch { /* 저장소 사용이 제한되어도 측정 기록은 열 수 있다. */ }
      try { sessionStorage.setItem(key, JSON.stringify({ name: file.name, text })); }
      catch { throw new Error('이 탭의 저장 공간이 부족하거나 차단되어 있습니다. 파일 크기와 브라우저 설정을 확인해 주세요.'); }
      onChange({ name: file.name, db });
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  function close() {
    try { sessionStorage.removeItem(key); }
    catch { setError('저장 공간에 접근할 수 없습니다. 탭을 닫아 주세요.'); return; }
    onChange({ db: demo });
    setError('');
  }
  return <section className="data-source" aria-label="측정 자료">
    <div><strong>{source.name || '예시 회원 데이터'}</strong>
      <p>{source.name ? '이 탭에서 연 측정 기록입니다.' : `가상 회원 ${demo.members.length}명의 측정 기록입니다.`} CSV는 이 기기에서 처리합니다.</p></div>
    <div className="source-actions">
      <a className="source-link" download="측정기록_예시.csv" href={'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' + example)}>예시 양식</a>
      {source.name && <button className="source-link" disabled={busy} onClick={close}>파일 닫기</button>}
      <input ref={input} type="file" accept=".csv,text/csv" hidden onChange={(e) => { open(e.target.files[0]); e.target.value = ''; }} />
      <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => input.current.click()}>{busy ? '읽는 중…' : '측정 CSV 열기'}</button>
    </div>
    {error && <p className="source-error" role="alert">{error}</p>}
  </section>;
}
