import { useRef } from 'react';
import { useCountUp, useInView } from '../hooks.js';

/** 스크롤로 화면에 들어올 때 아래에서 떠오르는 섹션 */
export function Reveal({ as: Tag = 'section', className = '', delay = 0, children, ...rest }) {
  const ref = useRef(null);
  const seen = useInView(ref);
  return (
    <Tag ref={ref} className={`reveal ${seen ? 'is-in' : ''} ${className}`} style={{ '--delay': `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}

/** 0에서 목표값까지 올라가는 숫자 */
export function CountUp({ value, decimals = 0 }) {
  const v = useCountUp(value);
  return <>{v.toFixed(decimals)}</>;
}
