'use client';

import { useSyncExternalStore } from 'react';

/**
 * 現在のデバイスが iOS（iPad / iPhone / iPod）かどうかを判定するカスタムフック。
 * iOS 13 以降の iPad は UA が macOS と同一になるため、
 * `navigator.maxTouchPoints` を併用して判定する。
 *
 * @returns {boolean} iOS デバイスの場合 true
 *
 * @example
 * const isIos = useIsIos();
 */
const useIsIos = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () =>
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    () => false,
  );

function subscribe() {
  return () => {};
}

export default useIsIos;
