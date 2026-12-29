import { gsap } from 'gsap';

export function portalAnimation({
  title,
  portalRef,
}: {
  title: HTMLHeadingElement;
  portalRef: React.RefObject<HTMLDivElement | null>;
}) {
  return gsap.context(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.fromTo(
        title,
        { y: 5, opacity: 0.75 },
        { y: 0, opacity: 1, duration: 0.5, clearProps: 'transform,opacity' },
      );
    }
  }, portalRef);
}
