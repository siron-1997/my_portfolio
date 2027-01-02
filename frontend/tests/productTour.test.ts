import { expect, test, vi } from 'vitest';

import {
  chapterStops,
  nearest,
  nextStop,
  progress,
  type TourInput,
} from '../app/(pages)/works/3d/_tour/tour';
import * as ar from '../app/(pages)/works/3d/ar400/timeline';
import * as rc from '../app/(pages)/works/3d/rc_plane/timeline';

for (const [name, timeline, scenes] of [
  ['AR400', ar, 8],
  ['RC Plane 2', rc, 9],
] as const) {
  test(
    name +
      ' keeps the restored position and only updates the bar when it moves',
    () => {
      const input: TourInput = {
        buttons: [],
        seek: 0,
        track: null,
        played: '0%',
      };
      const { chapters } = timeline;
      const percent = (at: number) => ((at * 100) / scenes).toFixed(2) + '%';
      progress(input, chapters, 4, chapters[4]);
      expect(input.played).toBe(percent(4));
      const setProperty = vi.fn();
      input.track = { style: { setProperty } } as unknown as HTMLDivElement;
      progress(input, chapters, scenes - 1, timeline.LENGTH);
      progress(input, chapters, scenes - 1, timeline.LENGTH);
      progress(input, chapters, 1, (chapters[1] + chapters[2]) / 2);
      expect(setProperty.mock.calls).toEqual([
        ['--played', '100.00%'],
        ['--played', percent(1.5)],
      ]);
    },
  );

  test(name + ' has a usable stop inside each of its scenes', () => {
    const { chapters, stops, holds, LENGTH } = timeline;
    expect(chapters).toHaveLength(scenes);
    expect(stops.at(-1)).toBe(LENGTH);
    const starts = chapterStops(chapters, stops);
    expect(starts[0]).toBe(0);
    starts.forEach((t, i) => {
      expect(t).toBeGreaterThanOrEqual(chapters[i]);
      expect(t).toBeLessThan(chapters[i + 1] ?? LENGTH + 1);
    });
    for (const t of stops.slice(1)) expect(holds).toContain(t);
  });
  test(
    name +
      ' advances and reverses at every stop even with reduced motion and pixel rounding',
    () => {
      const { holds, stops } = timeline;
      for (const pixels of [320, 390, 568, 800, 844]) {
        stops.forEach((t, i) => {
          const at = Math.round(t * pixels) / pixels;
          for (const from of [at, nearest(holds, at)]) {
            expect(nextStop(stops, from, 1)).toBe(
              stops[Math.min(stops.length - 1, i + 1)],
            );
            expect(nextStop(stops, from, -1)).toBe(stops[Math.max(0, i - 1)]);
          }
        });
      }
    },
  );
}
test('motion and effect both get a stop', () => {
  expect(rc.stops).toEqual(
    expect.arrayContaining([
      3.8, 4.55, 6.25, 6.8, 7.45, 8.15, 8.8, 10.2, 10.85, 11.5, 12.2,
    ]),
  );
  expect(ar.stops).toEqual(
    expect.arrayContaining([
      2.8,
      4.85,
      5.45,
      6.2,
      7.1,
      8.75,
      10.1,
      10.45,
      11.4,
      ar.COMPARE_AT,
    ]),
  );
  expect(nextStop(ar.stops, ar.LENGTH, -1)).toBe(ar.COMPARE_AT);
  expect(ar.stops).not.toContain(1.1);
  expect(ar.stops).not.toContain(9.55);
  expect(ar.stops).not.toContain(10.9);
});
