import { useEffect, useState } from 'react';

// 高密度の小画面は描画解像度を抑え、非表示のタブでは WebGL の更新を止める。
export function useSceneQuality() {
  const [hidden, setHidden] = useState(false);
  const [compact, setCompact] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const screen = window.matchMedia('(max-width: 767px), (pointer: coarse)');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setHidden(document.hidden);
      setCompact(screen.matches);
      setReduced(motion.matches);
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    screen.addEventListener('change', sync);
    motion.addEventListener('change', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      screen.removeEventListener('change', sync);
      motion.removeEventListener('change', sync);
    };
  }, []);
  return { hidden, reduced, compact, maxDpr: compact ? 1.5 : 2 };
}
