import { useLayoutEffect, useRef, useState } from 'react';
import ReportDocument from '../components/report/ReportDocument.jsx';
import { useReportNotes } from '../hooks/useReportNotes.js';

/**
 * 출력 전용 탭: A4 한 장(210×297mm)에 리포트를 맞춘다.
 * 내용이 넘치면 비율을 줄여서라도 반드시 한 장에 들어가게 한다.
 */
export default function PrintView({ member, noteId }) {
  const [notes] = useReportNotes(noteId, { readOnly: true });
  const pageRef = useRef(null);
  const bodyRef = useRef(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const previousTitle = document.title;
    document.title = `${member.name} 님의 운동 리포트`;
    document.documentElement.classList.add('print-mode');
    return () => { document.title = previousTitle; document.documentElement.classList.remove('print-mode'); };
  }, [member.name]);

  useLayoutEffect(() => {
    const fit = () => {
      const page = pageRef.current;
      const body = bodyRef.current;
      if (!page || !body) return;
      body.style.transform = 'none';
      body.style.width = '100%';
      const avail = page.clientHeight - parseFloat(getComputedStyle(page).paddingTop) - parseFloat(getComputedStyle(page).paddingBottom);
      const s = Math.min(1, avail / body.scrollHeight);
      setScale(s);
      body.style.transform = `scale(${s})`;
      body.style.width = `${100 / s}%`;
    };
    // 폰트 로딩·차트 애니메이션이 끝난 뒤 다시 맞춤 (ResizeObserver는 맞춤 자체가 크기를 바꿔 루프가 생김)
    fit();
    document.fonts?.ready.then(fit);
    const timers = [300, 1000].map((t) => setTimeout(fit, t));
    window.addEventListener('beforeprint', fit);
    window.addEventListener('resize', fit);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('beforeprint', fit);
      window.removeEventListener('resize', fit);
    };
  }, [member.id, notes]);

  return (
    <div className="print-root">
      <div className="print-toolbar">
        <div>
          <strong>{member.name} 님의 운동 리포트</strong>
          <span className="muted"> · A4 1장{scale < 0.999 ? ` · ${Math.round(scale * 100)}% 맞춤` : ''}</span>
        </div>
        <div className="print-toolbar-actions">
          <a href={'#/report/' + encodeURIComponent(member.id)}>편집으로 돌아가기</a>
          <span className="muted small">인쇄 창에서 대상 → ‘PDF로 저장’을 고르면 PDF 파일로 저장됩니다.</span>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>PDF 저장 · 인쇄</button>
        </div>
      </div>

      <div className="a4" ref={pageRef}>
        <div className="a4-body" ref={bodyRef}>
          <ReportDocument member={member} notes={notes} mode="print" />
        </div>
      </div>
    </div>
  );
}
