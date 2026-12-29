'use client';

import {
  type FocusEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';

import s from '@/styles/layout.module.css';
import { LOGO_HEIGHT, LOGO_WIDTH, logoFrame } from '@/utils/logo';

const DURATION = 1200;

/** named が変わるたびに、うさぎと名前の間を組み替える。 */
function Mark({ named }: { named: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  const progress = useRef(named ? 1 : 0);
  // 以降の描画は属性を直接書き換え、ヘッダー全体を毎フレーム更新しない。
  const [initial] = useState(() => logoFrame(named ? 1 : 0));

  useEffect(() => {
    const target = named ? 1 : 0;
    if (progress.current === target) return;
    const paths = svg.current?.querySelectorAll('path');
    if (!paths) return;

    function draw(value: number) {
      progress.current = value;
      logoFrame(value).forEach(({ d, color, width }, i) => {
        paths?.[i].setAttribute('d', d);
        paths?.[i].setAttribute('stroke', color);
        paths?.[i].setAttribute('stroke-width', String(width));
      });
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(target);
      return;
    }
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const change = Math.max(0, now - last) / DURATION;
      last = now;
      draw(
        target
          ? Math.min(1, progress.current + change)
          : Math.max(0, progress.current - change),
      );
      if (progress.current !== target) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [named]);

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`}
      fill="none"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {initial.map(({ d, color, width }, i) => (
        <path key={i} d={d} stroke={color} strokeWidth={width} />
      ))}
    </svg>
  );
}

type Props = { home: boolean; onNavigate: () => void };

/**
 * Homeでは押すたびに名前の構築と分解を切り替える。
 * ほかのページでは名前を見せ、Homeへ戻るリンクとして働く。
 */
export default function Logo({ home, onNavigate }: Props) {
  const [built, setBuilt] = useState(false);
  const [peek, setPeek] = useState(false);
  const mark = <Mark named={home ? built : !peek} />;

  if (home) {
    return (
      <button
        type="button"
        className={s.logo}
        aria-label={
          built
            ? 'Junpei Oue ロゴをうさぎに戻す'
            : 'Junpei Oue ロゴを名前に組み立てる'
        }
        onClick={() => setBuilt(!built)}
      >
        {mark}
      </button>
    );
  }
  return (
    <Link
      className={s.logo}
      href="/"
      aria-label="Junpei Oue ホーム"
      onNavigate={onNavigate}
      onPointerEnter={(event: PointerEvent) =>
        setPeek(event.pointerType === 'mouse')
      }
      onPointerLeave={() => setPeek(false)}
      onFocus={(event: FocusEvent) =>
        setPeek(event.currentTarget.matches(':focus-visible'))
      }
      onBlur={() => setPeek(false)}
    >
      {mark}
    </Link>
  );
}
