'use client';

import { BREAK_POINTS } from '@/constants/common';

import useWindowSize from './useWindowSize';

/** 画像の表示幅・高さ */
type ImageSize = {
  /** 画像の表示幅（px） */
  pointWidth: number;

  /** 画像の表示高（px） */
  pointHeight: number;
};

/** ブレイクポイント別の画像サイズ設定マップ */
type ImageSizeConfig = {
  /** XS 未満（モバイル）時の画像サイズ */
  sm: ImageSize;

  /** XS 以上 SM 未満（タブレット XS）時の画像サイズ */
  md: ImageSize;

  /** SM 以上 LG 未満（タブレット SM）時の画像サイズ */
  lg: ImageSize;

  /** LG 以上 XL 未満（PC LG）時の画像サイズ */
  xl: ImageSize;

  /** XL 以上 2XL 未満（PC XL）時の画像サイズ */
  xl2: ImageSize;

  /** 2XL 以上（PC 最大ブレイクポイント）時の画像サイズ */
  xl3: ImageSize;
};

/**
 * ウィンドウ幅に応じた画像表示サイズを返すカスタムフック。
 *
 * 6 段階のブレイクポイント（sm / md / lg / xl / xl2 / xl3）に応じて `config` の対応サイズを返す。
 *
 * @param {ImageSizeConfig} config - 各ブレイクポイントの画像サイズ設定
 * @returns {ImageSize} 現在のウィンドウ幅に対応する画像サイズ
 * @example
 * const size = useImageSize({
 *   sm:  { pointWidth:  80, pointHeight:  60 },
 *   md:  { pointWidth: 120, pointHeight:  90 },
 *   lg:  { pointWidth: 200, pointHeight: 150 },
 *   xl:  { pointWidth: 240, pointHeight: 180 },
 *   xl2: { pointWidth: 280, pointHeight: 210 },
 *   xl3: { pointWidth: 320, pointHeight: 240 },
 * });
 */
const useImageSize = (config: ImageSizeConfig): ImageSize => {
  const { width } = useWindowSize();
  if (width < BREAK_POINTS.XS) return config.sm;
  if (width < BREAK_POINTS.SM) return config.md;
  if (width < BREAK_POINTS.LG) return config.lg;
  if (width < BREAK_POINTS.XL) return config.xl;
  if (width < BREAK_POINTS['2XL']) return config.xl2;
  return config.xl3;
};

export default useImageSize;
