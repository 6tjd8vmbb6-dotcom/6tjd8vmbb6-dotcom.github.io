import MemberPicker from '../components/MemberPicker.jsx';
import ReportDocument from '../components/report/ReportDocument.jsx';
import { useReportNotes } from '../hooks/useReportNotes.js';

export default function Report({ db, member, noteId, onSelect }) {
  const { members } = db;
  const [notes, setNotes, saved] = useReportNotes(noteId);

  const openPrint = () => {
    window.location.hash = '#/print/' + encodeURIComponent(member.id);
  };

  // 제목이 맨 위, 회원 선택·출력 바는 제목 바로 아래(스크롤 시 상단 고정)
  const toolbar = (
    <div className="picker-bar report-bar">
      <MemberPicker members={members} value={member.id} onChange={onSelect} />
      <div className="report-actions">
        <span className={`save-state ${saved ? '' : 'err'}`} role="status">
          {saved ? '메모는 이 브라우저에 자동 저장됩니다' : '저장 실패 · 입력 내용을 복사해 보관해 주세요'}
        </span>
        <button type="button" className="btn btn-primary" disabled={!saved} onClick={openPrint}>
          출력하기
        </button>
      </div>
    </div>
  );

  return (
    <div className="report-screen" key={member.id}>
      <ReportDocument member={member} notes={notes} onNotesChange={setNotes} mode="screen" toolbar={toolbar} />
    </div>
  );
}
