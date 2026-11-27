import { useEffect, useMemo, useRef, useState } from 'react';
import GradeBadge from './GradeBadge.jsx';

/** 검색 가능한 회원 선택 콤보박스 + 이전/다음 버튼 */
export default function MemberPicker({ members, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [cursor, setCursor] = useState(0);
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const idx = members.findIndex((m) => m.id === value);
  const current = members[idx];
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? members.filter((m) => m.name.toLowerCase().includes(s) || m.id.toLowerCase().includes(s)) : members;
  }, [members, q]);

  useEffect(() => {
    if (!open) return undefined;
    setQ('');
    setCursor(Math.max(0, idx));
    requestAnimationFrame(() => inputRef.current?.focus());
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open, idx]);

  useEffect(() => {
    listRef.current?.querySelector('[data-cursor="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [cursor, open]);

  const pick = (m) => { onChange(m.id); setOpen(false); };
  const step = (d) => onChange(members[(idx + d + members.length) % members.length].id);

  return (
    <div className="picker" ref={rootRef}>
      <button type="button" className="icon-btn" onClick={() => step(-1)} aria-label="이전 회원">←</button>
      <button
        type="button"
        className={`picker-btn ${open ? 'is-open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="picker-name">{current?.name}</span>
        <span className="muted">{current?.id} · {current?.sex} · {current?.age}세</span>
        {current && <GradeBadge result={current.latest.result} size="sm" />}
        <svg className="picker-caret" viewBox="0 0 10 6" aria-hidden><path d="M1 1l4 4 4-4" /></svg>
      </button>
      <button type="button" className="icon-btn" onClick={() => step(1)} aria-label="다음 회원">→</button>

      {open && (
        <div className="picker-pop">
          <label className="search search-sm">
            <span className="sr-only">회원 검색</span>
            <svg viewBox="0 0 20 20" aria-hidden><circle cx="9" cy="9" r="6" /><path d="M14 14l4 4" /></svg>
            <input
              ref={inputRef}
              value={q}
              placeholder="이름 또는 회원번호"
              role="combobox"
              aria-expanded="true"
              aria-controls="picker-list"
              onChange={(e) => { setQ(e.target.value); setCursor(0); }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(list.length - 1, c + 1)); }
                if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
                if (e.key === 'Enter' && list[cursor]) pick(list[cursor]);
                if (e.key === 'Escape') setOpen(false);
              }}
            />
          </label>
          <ul id="picker-list" role="listbox" className="picker-list" ref={listRef}>
            {list.map((m, i) => (
              <li
                key={m.id}
                role="option"
                aria-selected={m.id === value}
                data-cursor={i === cursor}
                className={`picker-opt ${i === cursor ? 'is-cursor' : ''} ${m.id === value ? 'is-selected' : ''}`}
                onPointerEnter={() => setCursor(i)}
                onClick={() => pick(m)}
              >
                <span className="picker-name">{m.name}</span>
                <span className="muted">{m.id} · {m.sex} {m.age}</span>
                <GradeBadge result={m.latest.result} size="sm" />
              </li>
            ))}
            {list.length === 0 && <li className="picker-empty">검색 결과가 없습니다.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
