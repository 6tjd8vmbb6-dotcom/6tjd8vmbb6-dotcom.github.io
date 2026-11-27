import mark from '../fittrace.svg';

export default function Brand() {
  return <span className="brand-lockup">
    <img className="brand-mark" src={mark} width="36" height="36" alt="" />
    <span className="brand-word">FitTrace</span>
  </span>;
}
