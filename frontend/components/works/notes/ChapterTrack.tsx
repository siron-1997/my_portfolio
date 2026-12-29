'use client';

import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import s from '@/styles/notes.module.css';

function Progress({ current, total }: { current: number; total: number }) {
  return (
    <span className={s.progress} aria-hidden="true">
      <svg viewBox="0 0 72 72" fill="none">
        <circle cx="36" cy="36" r="33" stroke="#33296b" />
        <circle
          cx="36"
          cy="36"
          r="33"
          stroke="currentColor"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 * (1 - current / total)}
          strokeLinecap="round"
          transform="rotate(-90 36 36)"
        />
      </svg>
      {current}/{total}
    </span>
  );
}

type Props = {
  total: number;
  groups: {
    start: number;
    items: {
      title: string;
      body: string;
      screen: boolean;
      frame?: ReactNode;
    }[];
  }[];
};

export default function ChapterTrack({ groups, total }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);

  useLayoutEffect(() => {
    const track = root.current!;
    const copies = Array.from(
      track.querySelectorAll<HTMLElement>('[data-copy]'),
    );
    const desktop = matchMedia('(min-width: 768px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let previous = -1;

    function measure() {
      frame = 0;
      const line = innerHeight * (desktop.matches ? 0.46 : 0.76);
      const boxes = copies.map((copy) => copy.getBoundingClientRect());
      let active = 0;
      for (let i = 1; i < boxes.length; i++) {
        if (boxes[i].top < line) active = i;
      }
      // 文章だけの短い作品では、最初と最後の章が判定線を通らない場合もある。
      if (window.scrollY <= 0) active = 0;
      else if (
        window.scrollY + innerHeight >=
        document.documentElement.scrollHeight - 1
      )
        active = boxes.length - 1;
      if (previous !== active) {
        previous = active;
        setCurrent(active);
      }
      // 縦長の画面だけをCSSで送る。章内でのスクロールは再描画を要求しない。
      if (
        reduced.matches ||
        innerHeight < 600 ||
        !copies[active].hasAttribute('data-screen')
      )
        return;
      const box = boxes[active];
      const progress = Math.max(0, Math.min(1, (line - box.top) / box.height));
      copies[active].parentElement?.style.setProperty(
        '--reading',
        String(progress),
      );
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure);
    }

    track.dataset.ready = '';
    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    observer.observe(track);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('pageshow', schedule);
    reduced.addEventListener('change', schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('pageshow', schedule);
      reduced.removeEventListener('change', schedule);
    };
  }, [groups]);

  return (
    <div ref={root} className={s.chapters}>
      {groups.map(({ start, items }) => {
        const first = items[0];
        if (!first.frame)
          return (
            <section
              key={start}
              className={s.textOnly}
              data-copy=""
              data-current={start === current + 1}
            >
              <Progress current={start} total={total} />
              <h2>{first.title}</h2>
              <p>{first.body}</p>
            </section>
          );
        const selected = Math.max(
          0,
          Math.min(items.length - 1, current + 1 - start),
        );
        return (
          <div
            key={start}
            className={s.track}
            style={{ '--count': items.length } as CSSProperties}
          >
            {items.map(({ title, body, frame, screen }, i) => (
              <section
                className={s.chapter}
                data-current={start + i === current + 1}
                data-selected={i === selected}
                key={i}
                style={{ '--row': i + 1 } as CSSProperties}
              >
                <div
                  className={s.copy}
                  data-copy=""
                  data-screen={screen ? '' : undefined}
                >
                  <h2>{title}</h2>
                  <p>{body}</p>
                </div>
                <div className={s.panel}>
                  <div className={s.visual}>{frame}</div>
                  <Progress current={start + i} total={total} />
                </div>
              </section>
            ))}
            <div className={s.overlay}>
              <Progress current={start + selected} total={total} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
