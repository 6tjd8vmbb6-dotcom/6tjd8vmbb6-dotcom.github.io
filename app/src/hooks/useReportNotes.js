import { useEffect, useState } from 'react';
import { NOTES_KEY, loadNotes, saveNotes } from '../lib/report.js';

/**
 * 회원별 트레이너 입력값. 입력 즉시 브라우저에 저장하고,
 * 다른 탭(출력 탭)에서 바뀌면 storage 이벤트로 따라간다.
 */
export function useReportNotes(memberId, { readOnly = false } = {}) {
  const [notes, setNotes] = useState(() => loadNotes(memberId));
  const [saved, setSaved] = useState(true);

  useEffect(() => { setNotes(loadNotes(memberId)); setSaved(true); }, [memberId]);

  useEffect(() => {
    const onStorage = (e) => { if (e.key === NOTES_KEY(memberId)) setNotes(loadNotes(memberId)); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [memberId]);

  const update = (next) => {
    if (readOnly) return;
    setNotes(next);
    setSaved(saveNotes(memberId, next));
  };

  return [notes, update, saved];
}
