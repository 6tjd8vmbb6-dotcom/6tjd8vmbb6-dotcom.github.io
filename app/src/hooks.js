import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

const motionQuery = '(prefers-reduced-motion: reduce)';
const reducedMotion = () => window.matchMedia(motionQuery).matches;
function subscribeMotion(notify) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

const easeOut = (t) => 1 - (1 - t) ** 3;

/**
 * 숫자 배열을 이전 값에서 새 값으로 부드럽게 보간 (차트 모핑용).
 * null 값은 보간하지 않고 그대로 둔다.
 */
export function useTween(target, { duration = 650, from, respectReducedMotion = true } = {}) {
  const key = JSON.stringify(target);
  const reduce = useSyncExternalStore(subscribeMotion, reducedMotion);
  const instant = (respectReducedMotion && reduce) || duration <= 0;
  const [value, setValue] = useState(() => from ?? target);
  const current = useRef(value);

  useEffect(() => {
    const goal = JSON.parse(key);
    if (instant || key === JSON.stringify(current.current)) {
      current.current = goal;
      setValue(goal);
      return;
    }
    const start = current.current;
    const begin = goal.map((g, i) => {
      const s = start[Math.min(i, start.length - 1)];
      return g == null || s == null ? g : s;
    });
    let raf;
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / duration);
      const k = easeOut(t);
      const next = goal.map((g, i) => (g == null || begin[i] == null ? g : begin[i] + (g - begin[i]) * k));
      current.current = next;
      setValue(next);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key, duration, instant]);

  return instant ? target : value;
}

/** 숫자 카운트업 */
// 숫자만 바뀌고 화면이 움직이지 않으므로 '동작 줄이기' 설정에서도 유지한다
export function useCountUp(target, duration = 1100) {
  const v = useTween([target], { duration, from: [0], respectReducedMotion: false });
  return v[0] ?? target;
}

/** 요소 너비 추적 (차트 반응형) */
export function useWidth(ref, fallback = 600) {
  const [w, setW] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setW(el.clientWidth || fallback);
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width) || fallback));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, fallback]);
  return w;
}

/** 화면에 들어오면 true (스크롤 등장 애니메이션) */
export function useInView(ref, { once = true, rootMargin = '0px 0px -10% 0px' } = {}) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (!('IntersectionObserver' in window)) { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setSeen(true); if (once) io.disconnect(); }
      else if (!once) setSeen(false);
    }, { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, once, rootMargin]);
  return seen;
}
