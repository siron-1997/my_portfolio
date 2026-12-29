import { gsap } from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import type { MouseEvent } from 'react';

gsap.registerPlugin(CustomEase);
const ease = CustomEase.create('works', '.2,.7,.2,1');
const reduced = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 追加分を含め、下段のタイルは画面に入ったとき一度だけ表示する。 */
export function observeCards(grid: HTMLElement) {
  if (reduced() || !('IntersectionObserver' in window)) return;
  const tiles = grid.querySelectorAll('[data-size="small"]:not([data-shown])');
  if (!tiles.length) return;
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !(target instanceof HTMLElement)) continue;
      observer.unobserve(target);
      target.dataset.shown = '';
      if (reduced() || target.matches(':focus')) continue;
      gsap
        .timeline({ defaults: { ease } })
        .from(target, { y: 36, duration: 0.7, clearProps: 'transform' }, 0)
        .from(target, { opacity: 0, duration: 0.5, clearProps: 'opacity' }, 0);
    }
  });
  tiles.forEach((el) => observer.observe(el));
  return () => {
    observer.disconnect();
    gsap.killTweensOf(tiles);
    gsap.set(tiles, { clearProps: 'transform,opacity' });
  };
}

/** Linkの遷移を止めず、遷移元がアンマウントされた後も短時間だけ複製を描く。 */
export function expandCard(event: MouseEvent<HTMLAnchorElement>) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey ||
    reduced()
  )
    return;
  const tile = event.currentTarget;
  const { left, top, width, height } = tile.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.inert = true;
  layer.setAttribute('aria-hidden', 'true');
  const copy = tile.cloneNode(true) as HTMLAnchorElement;
  copy.removeAttribute('href');
  gsap.set(layer, {
    position: 'fixed',
    inset: 0,
    zIndex: 5000,
    pointerEvents: 'none',
    overflow: 'hidden',
  });
  gsap.set(copy, {
    position: 'absolute',
    left,
    top,
    width,
    height,
    transform: 'none',
    opacity: 1,
  });
  layer.append(copy);
  document.body.append(layer);
  const listeners = new AbortController();
  const animation = gsap.timeline({ defaults: { ease }, onComplete: finish });
  function finish() {
    listeners.abort();
    animation.kill();
    layer.remove();
  }
  for (const type of ['popstate', 'pagehide', 'works-model-ready', 'click']) {
    window.addEventListener(type, finish, {
      signal: listeners.signal,
      capture: true,
    });
  }
  animation
    .to(layer, { backgroundColor: '#05070b', duration: 0.6 }, 0)
    .to(
      copy,
      {
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        borderRadius: 0,
        duration: 0.6,
      },
      0,
    )
    .to(copy, { opacity: 0, duration: 0.45 }, 0.3);
}
