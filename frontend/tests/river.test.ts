import { BufferGeometry, Float32BufferAttribute } from 'three';
import { expect, it } from 'vitest';

import { riverCoordinates } from '@/utils/world/river';

it('蛇行する川の両岸と分割頂点に連続した下流方向の座標を割り当てる', () => {
  const geometry = new BufferGeometry();
  const points = [-1, 2, 1, 1, 2, -1, 0, 1, 4, 2, 1, 2, 4, 0, 4, 6, 0, 2];
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);
  const uv = riverCoordinates(geometry);
  const split = riverCoordinates(geometry.toNonIndexed());
  for (let i = 0; i < 6; i++) {
    expect(uv.getX(i)).toBe(i % 2);
    expect(uv.getY(i)).toBeCloseTo(
      [0, Math.sqrt(10), Math.sqrt(10) + 4][Math.floor(i / 2)],
    );
  }
  geometry.index!.array.forEach((vertex, i) => {
    expect(split.getX(i)).toBe(uv.getX(vertex));
    expect(split.getY(i)).toBe(uv.getY(vertex));
  });
  expect(Array.from(geometry.getAttribute('position').array)).toEqual(points);
});
