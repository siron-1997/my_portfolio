import { NextResponse } from 'next/server';

import axios, { type AxiosError } from 'axios';

import { LOG_MESSAGES } from '@/constants/api';
import { IS_DEV } from '@/constants/common';
import { type OpenWeatherCurrentData } from '@/types/api';
import { roundWeatherCoordinates } from '@/utils/world/roundWeatherCoordinates';

const WEATHER_TTL_MS = 10 * 60 * 1000;
const MAX_LOCATIONS = 256;

type WeatherEntry = {
  observation: Promise<OpenWeatherCurrentData>;
  expiresAt: number;
};

const observations = new Map<string, WeatherEntry>();

/** 取得中のリクエストも地点ごとに共有し、成功してから10分間だけ観測値を再利用する。 */
export async function getWeatherObservation(
  latitude: number,
  longitude: number,
  apiKey: string,
): Promise<OpenWeatherCurrentData> {
  const { latitude: lat, longitude: lon } = roundWeatherCoordinates(
    latitude,
    longitude,
  );
  const key = `${lat},${lon}`;
  const cached = observations.get(key);
  if (cached && Date.now() < cached.expiresAt) return cached.observation;

  // 任意の座標が届くため、保持件数を制限し、古い地点から入れ替える。
  observations.delete(key);
  if (observations.size >= MAX_LOCATIONS) {
    const oldest = observations.keys().next().value;
    if (oldest !== undefined) observations.delete(oldest);
  }

  // 一人の切断でほかの利用者の取得を中断しないよう、共有リクエストには独自のタイムアウトを使う。
  const entry: WeatherEntry = {
    expiresAt: Infinity,
    observation: axios
      .get<OpenWeatherCurrentData>(
        'https://api.openweathermap.org/data/2.5/weather',
        {
          params: { lat, lon, appid: apiKey },
          timeout: 6500,
        },
      )
      .then(({ status, data }) => {
        if (
          status !== 200 ||
          !Number.isFinite(data?.timezone) ||
          !Number.isFinite(data?.sys?.sunrise) ||
          !Number.isFinite(data?.sys?.sunset) ||
          !Array.isArray(data?.weather) ||
          !data.weather.length
        ) {
          throw new Error('Invalid weather response');
        }
        return data;
      }),
  };
  observations.set(key, entry);
  try {
    const data = await entry.observation;
    entry.expiresAt = Date.now() + WEATHER_TTL_MS;
    return data;
  } catch (error) {
    if (observations.get(key) === entry) observations.delete(key);
    throw error;
  }
}

/**
 * JSON レスポンスを生成するユーティリティ関数。
 * `{ success, message, data }` の統一フォーマットで返す。
 *
 * @param success - API リクエストの成功フラグ
 * @param message - クライアントに返すメッセージ
 * @param data - クライアントに返すデータ（省略時は null）
 * @param status - HTTP ステータスコード（省略時は 200）
 * @returns NextResponse オブジェクト
 */
export const createResponse = (
  success: boolean,
  message: string,
  data: unknown = null,
  status: number = 200,
): NextResponse => {
  return NextResponse.json({ success, message, data }, { status });
};

/**
 * UTC 時間を指定されたタイムゾーンのローカル時間に変換する処理。
 * OpenWeather API の `timezone` フィールド（秒単位のオフセット）と組み合わせて使用する。
 *
 * @param utcTime - UTC 時間
 * @param timezoneOffset - タイムゾーンオフセット（秒単位）
 * @returns ローカル時間
 */
export const convertToLocalTime = (
  utcTime: Date,
  timezoneOffset: number,
): Date => {
  return new Date(utcTime.getTime() + timezoneOffset * 1000);
};

/**
 * URL からクエリパラメータを除去してログ用にマスクする処理。
 * API キー等の機密情報がログに漏洩するのを防ぐ。
 *
 * @param url - マスク対象の URL 文字列
 * @returns クエリパラメータを除去した URL 文字列
 */
export const maskUrl = (url: string): string => {
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return '[invalid URL]';
  }
};

/**
 * Axios エラーをハンドリングしてレスポンスを返す処理。
 * error.response（4xx/5xx）、error.request（無応答）、それ以外の順で分岐する。
 *
 * @param error - 発生した Axios エラー
 * @param apiName - エラーが発生した API の名前（ログ用）
 * @returns NextResponse オブジェクト
 */
export const handleAxiosError = (
  error: AxiosError,
  apiName: string,
): NextResponse => {
  const maskedUrl = maskUrl(error.config?.url ?? 'Unknown URL');

  /** サーバーからエラーレスポンスが返された場合（4xx / 5xx） */
  if (error.response) {
    if (IS_DEV) {
      console.error(
        LOG_MESSAGES.API_REQUEST_FAILED(
          apiName,
          error.response.status,
          '取得失敗',
          maskedUrl,
        ),
      );
    }
    return createResponse(
      false,
      `API Error: ${error.response.status}`,
      null,
      error.response.status,
    );
  }

  /** リクエストは送信されたが、レスポンスが受信されなかった場合 */
  if (error.request) {
    if (IS_DEV) {
      console.error(LOG_MESSAGES.NO_RESPONSE(apiName, maskedUrl));
    }
    return createResponse(false, 'No response received from API', null, 503);
  }

  /** config エラー等、request / response が両方存在しないフォールバック */
  return createResponse(false, 'Unexpected Axios error', null, 500);
};

/**
 * 未知のエラーをハンドリングしてレスポンスを返す処理。
 * Error インスタンスか否かで分岐する。
 *
 * @param error - 発生したエラー
 * @param apiName - エラーが発生した API の名前（ログ用）
 * @returns NextResponse オブジェクト
 */
export const handleUnknownError = (
  error: unknown,
  apiName: string,
): NextResponse => {
  /** 予期しないエラー */
  if (error instanceof Error) {
    if (IS_DEV) {
      console.error(`${apiName}: 予期しないエラー`);
    }
    return createResponse(false, 'An unexpected error occurred', null, 500);
  }

  /** 未知のエラー */
  if (IS_DEV) {
    console.error(`${apiName}: 不明なエラー`);
  }
  return createResponse(false, 'An unknown error occurred', null, 500);
};
