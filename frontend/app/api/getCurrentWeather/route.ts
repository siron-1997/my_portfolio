import { type NextRequest } from 'next/server';

import axios from 'axios';

import { API_ALLOWED_KEYS, LOG_MESSAGES } from '@/constants/api';
import { IS_DEV } from '@/constants/common';
import {
  convertToLocalTime,
  createResponse,
  getWeatherObservation,
  handleAxiosError,
  handleUnknownError,
} from '@/services/getCurrentWeather';

/**
 * 現在の天気情報を取得する API エンドポイント
 *
 * クライアントから送信された緯度・経度をもとに OpenWeather API から現在の天気情報を取得し、クライアントに返す。
 *
 * @param request - クライアントからのリクエストオブジェクト
 * @returns NextResponse オブジェクト
 * @throws 400 - 無効なリクエストデータ（許可されていないキー、無効な緯度・経度）
 * @throws 500 - API キーが設定されていない、予期しないエラー、未知のエラー
 * @throws 503 - API からのレスポンスが受信されない場合
 */
export async function POST(request: NextRequest) {
  const apiName = 'Open Weather API - Current Weather';

  try {
    if (IS_DEV) console.info(`${apiName}: 取得開始...`);

    /** リクエストボディを取得 */
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return createResponse(false, '無効なリクエストデータ', null, 400);
    }

    /** リクエストデータのキー項目を検証 */
    const keys = Object.keys(body);
    const invalidKeys = keys.filter(
      (key) => !API_ALLOWED_KEYS.CURRENT_WEATHER.includes(key),
    );

    /** 許可されていないキー項目が含まれている場合 */
    if (invalidKeys.length > 0) {
      return createResponse(false, '無効なリクエストデータ', null, 400);
    }

    /** 緯度・経度を取得 */
    const { latitude, longitude } = body;

    /** 経緯度のバリデーション (数値かつ範囲内) を確認 */
    if (
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      if (IS_DEV) {
        console.error(LOG_MESSAGES.INVALID_COORDINATES(apiName));
      }
      return createResponse(false, '無効な緯度または経度', null, 400);
    }

    /** 環境変数から API キーを取得 */
    const apiKey = process.env.OPEN_WEATHER_API_KEY;

    /** API キーが設定されていない場合のエラーハンドリング */
    if (!apiKey) {
      // ローカルでは既定の空を使い、定期取得を停止する。
      if (IS_DEV) return new Response(null, { status: 204 });
      return createResponse(false, 'API キーが設定されていません', null, 500);
    }

    const data = await getWeatherObservation(latitude, longitude, apiKey);

    // 観測値を再利用する場合も、時間帯はそのリクエスト時点で判定する。
    const utcTime = new Date();

    /** タイムゾーンオフセット (秒単位) をミリ秒に変換し加算 */
    const localTime = convertToLocalTime(utcTime, data.timezone);

    /** 現在の時間をポイントに変換 */
    const currentHour = localTime.getUTCHours();
    const currentMinute = localTime.getUTCMinutes() / 100;
    const currentPoint = currentHour + currentMinute;

    /** 日の出時間を計算 */
    const sunriseTime = convertToLocalTime(
      new Date(data.sys.sunrise * 1000),
      data.timezone,
    );

    /** 日の入り時間を計算 */
    const sunsetTime = convertToLocalTime(
      new Date(data.sys.sunset * 1000),
      data.timezone,
    );

    /** 日の出の時間帯を設定 */
    const startSunrise =
      sunriseTime.getUTCHours() + sunriseTime.getUTCMinutes() / 100;
    const endSunrise = startSunrise + 1;

    /** 日の入りの時間帯を設定 */
    const startSunset =
      sunsetTime.getUTCHours() + sunsetTime.getUTCMinutes() / 100;
    const endSunset = startSunset + 1;

    /** 昼の時間帯を設定 */
    const isLunch = currentPoint > endSunrise && currentPoint <= startSunset;

    /** 夕方の時間帯を設定 */
    const isEvening =
      (currentPoint > startSunrise && currentPoint <= endSunrise) ||
      (currentPoint > startSunset && currentPoint <= endSunset);

    /** 時間帯を判定 */
    const timePoint = isLunch ? 'lunch' : isEvening ? 'evening' : 'night';

    return createResponse(true, 'Current Weather data fetched successfully', {
      data,
      timePoint,
    });
  } catch (error) {
    /** AxiosError の場合の処理 */
    if (axios.isAxiosError(error)) {
      return handleAxiosError(error, apiName);
    }
    /** 予期しない or 未知のエラー */
    return handleUnknownError(error, apiName);
  }
}
