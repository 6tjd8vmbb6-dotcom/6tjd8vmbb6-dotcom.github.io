import { useState } from 'react';
import { PASSWORD_HASH, PASSWORD_SALT } from '../gate.config.js';

// 정적 호스팅(GitHub Pages)용 입장 화면. 서버가 없어 브라우저에서 확인하므로
// 시연용 가림막이지 진짜 보안은 아니다. 비밀번호 변경: npm run set-password
const OPEN = '#/open';
const KEY = 'fittrace.gate';

const readUnlocked = () => {
  try { return sessionStorage.getItem(KEY) === PASSWORD_HASH; } catch { return false; }
};

// 잠긴 상태로 들어온 주소는 페이지가 열릴 때 한 번 기억해 두었다가 통과하면 그곳으로 보낸다
const entry = window.location.hash;
const target = entry && entry !== OPEN && entry !== '#/' ? entry : '#/dashboard';

async function hash(text) {
  const bytes = new TextEncoder().encode(PASSWORD_SALT + text);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

export default function Gate({ children }) {
  const [unlocked, setUnlocked] = useState(readUnlocked);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (unlocked) {
    if (window.location.hash === OPEN) history.replaceState(null, '', target);
    return children;
  }
  if (window.location.hash !== OPEN) history.replaceState(null, '', OPEN);

  const submit = async (e) => {
    e.preventDefault();
    if (!value) { setError('비밀번호를 입력해 주세요.'); return; }
    if (!crypto.subtle) { setError('보안 연결(https)로 열어야 입장할 수 있습니다.'); return; }
    setBusy(true);
    const ok = (await hash(value)) === PASSWORD_HASH;
    setBusy(false);
    if (!ok) { setError('비밀번호가 맞지 않습니다.'); setValue(''); return; }
    try { sessionStorage.setItem(KEY, PASSWORD_HASH); } catch { /* 저장이 안 되면 이번 화면에서만 열린다 */ }
    history.replaceState(null, '', target);
    setUnlocked(true);
  };

  return (
    <main className="gate">
      <p className="gate-meta"><span className="dot" />회원 체력 관리 · 비공개 시연</p>
      <h1 className="gate-title">OPEN<br />FIT<span>.</span></h1>
      <div className="gate-rule" />
      <form className="gate-form" onSubmit={submit} noValidate>
        <label className="sr-only" htmlFor="gate-pw">비밀번호</label>
        <input
          id="gate-pw"
          type="password"
          autoComplete="current-password"
          autoFocus
          placeholder="비밀번호"
          value={value}
          onChange={(e) => { setValue(e.target.value); setError(''); }}
          aria-invalid={!!error}
          aria-describedby="gate-error"
        />
        <button className="btn btn-primary" type="submit" disabled={busy} aria-label="입장">→</button>
      </form>
      <p className="gate-error" id="gate-error" role="alert">{error}</p>
    </main>
  );
}
