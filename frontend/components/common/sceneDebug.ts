'use client';

// ビルド時に分岐を固定し、本番では Leva 本体もストアも初期化しない。
// 3D の各コンポーネントは本番では IS_DEV 分岐でシーンの既定値を使う。
import type * as LevaModule from 'leva';
type Leva = typeof LevaModule;
const leva: Leva | undefined =
  process.env.NODE_ENV === 'development'
    ? // 同期フックを使う開発ビルドだけでモジュールを読み込む。
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('leva')
    : undefined;

export const useCreateStore = leva?.useCreateStore ?? (() => undefined);
export const useControls =
  leva?.useControls ?? ((() => ({})) as Leva['useControls']);
export const buttonGroup = leva?.buttonGroup ?? (() => false);
export const LevaPanel = leva?.LevaPanel ?? (() => null);

export const Leva = leva?.Leva ?? (() => null);
export const folder =
  leva?.folder ?? ((() => ({})) as unknown as Leva['folder']);
