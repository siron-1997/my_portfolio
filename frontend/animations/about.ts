/** JSが使えない場合や動きを減らす設定では、CSSの完成形をそのまま表示する。 */
export function animateAbout(root: HTMLDivElement) {
  const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
  const items = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
  const pending = new Set(items);
  const stops = Array.from(
    root.querySelectorAll<HTMLElement>('[data-milestone]'),
    (entry) => ({
      entry,
      dot: entry.querySelector<HTMLElement>('[data-dot]')!,
    }),
  );
  let frame = 0;

  function update() {
    frame = 0;
    const height = window.innerHeight;
    const end =
      window.scrollY + height >= document.documentElement.scrollHeight - 1;
    const line = height * 0.62;
    // 座標の読み取りを先にまとめる。飛び越した項目も含めて表示する。
    const reveal = Array.from(pending).filter(
      (el) => end || el.getBoundingClientRect().top <= height * 0.91,
    );
    const centers = stops.map(({ dot }) => {
      const { top, bottom } = dot.getBoundingClientRect();
      return (top + bottom) / 2;
    });

    for (const el of reveal) {
      el.toggleAttribute('data-visible', true);
      pending.delete(el);
    }
    stops.forEach(({ entry, dot }, i) => {
      const position = centers[i];
      const next = centers[i + 1];
      const passed = position <= line;
      entry.toggleAttribute('data-passed', passed);
      dot.toggleAttribute(
        'data-latest',
        passed && (next === undefined || next > line),
      );
      if (next !== undefined) {
        const progress = Math.max(
          0,
          Math.min(1, (line - position) / (next - position)),
        );
        entry.style.setProperty('--progress', String(progress));
      }
    });
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  const resize = new ResizeObserver(schedule);

  function stop() {
    root.removeAttribute('data-motion');
    root.querySelector('#about-ring')?.removeAttribute('data-shared');
    cancelAnimationFrame(frame);
    frame = 0;
    resize.disconnect();
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    stops.forEach(({ entry, dot }) => {
      entry.style.removeProperty('--progress');
      dot.removeAttribute('data-latest');
    });
  }
  function start() {
    if (!motion.matches) return stop();
    update();
    root.toggleAttribute('data-motion', true);
    resize.observe(root);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
  }
  start();
  motion.addEventListener('change', start);
  return () => {
    motion.removeEventListener('change', start);
    stop();
  };
}
