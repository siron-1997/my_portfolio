'use client';

import {
  buttonGroup,
  debugPanel,
  useControls,
  type useCreateStore,
} from '@/components/home/World/debug';
import { lightningDefaults } from '@/utils/world/lightning';

export function useLightningControls(
  levaStore: ReturnType<typeof useCreateStore>,
  trigger: () => void,
  clear: () => void,
) {
  return useControls(
    '雷',
    {
      mode: {
        label: '発光モード',
        value: lightningDefaults.mode,
        options: { 自動: 'auto', 連続テスト: 'test', 停止: 'off' },
      },
      intensity: {
        label: '光の強さ（倍）',
        value: lightningDefaults.intensity,
        min: 0,
        max: 1.5,
        step: 0.05,
      },
      interval: {
        label: '間隔（秒・0で自動）',
        value: lightningDefaults.interval,
        min: 0,
        max: 20,
        step: 1,
      },
      decay: {
        label: '余韻（秒）',
        value: lightningDefaults.decay,
        min: 0.08,
        max: 0.8,
        step: 0.01,
      },
      position: {
        label: '左右（%・-1で自動）',
        value: lightningDefaults.position,
        min: -1,
        max: 100,
        step: 1,
      },
      発光テスト: buttonGroup({
        '1回光らせる': trigger,
        リセット: () => {
          clear();
          levaStore?.set(
            Object.fromEntries(
              Object.entries(lightningDefaults).map(([key, value]) => [
                '雷.' + key,
                value,
              ]),
            ),
            false,
          );
        },
      }),
    },
    { collapsed: debugPanel() !== 'lightning' },
    { store: levaStore },
  );
}
