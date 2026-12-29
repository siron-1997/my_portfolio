import {
  HOME_WORLD_DEBUG_WEATHER_CONFIGS,
  WEATHER_CATEGORY_THICK_CLOUD,
  WEATHER_DESCRIPTIONS_THUNDERSTORM_HEAVY,
  WEATHER_DESCRIPTIONS_THUNDERSTORM_LIGHT,
} from '@/constants/home';
import type { SceneWeather, TimePoint } from '@/types/api';
import getWeatherCategory from '@/utils/world/getWeatherCategory';

export const seasons = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof seasons)[number];
export type Climate = ReturnType<typeof sceneClimate>;

// OpenWeather reports the bearing wind comes from. The camera faces north.
export function crosswind(data: SceneWeather | null) {
  const speed = Math.max(0, Math.min(22, data?.wind?.speed ?? 2));
  const from = data?.wind?.deg;
  return from === undefined ? speed : -speed * Math.sin((from * Math.PI) / 180);
}

export function rainRate(data: SceneWeather | null) {
  const mm = data?.rain?.['1h'];
  if (mm !== undefined) return Math.max(0, mm);
  // Light precipitation can arrive without a 1 h accumulation.
  if (data?.weather.some((item) => item.main === 'Drizzle')) return 0.3;
  if (data?.weather.some((item) => item.main === 'Rain')) return 1;
  return 0;
}

export function seasonFor(date: Date, latitude: number, offsetSeconds: number) {
  const month = new Date(date.getTime() + offsetSeconds * 1000).getUTCMonth();
  return seasons[Math.floor(((month + (latitude < 0 ? 4 : 10)) % 12) / 3)];
}

export function previewWeather(
  description: string,
  data: SceneWeather | null,
): SceneWeather | null {
  const sample = HOME_WORLD_DEBUG_WEATHER_CONFIGS[description];
  if (!sample || !Object.hasOwn(HOME_WORLD_DEBUG_WEATHER_CONFIGS, description))
    return data;
  return {
    weather: [{ id: 0, main: sample.main, description, icon: '' }],
    clouds: { all: sample.cloudsAll },
    main: { humidity: sample.humidity },
    wind: { speed: sample.main === 'Thunderstorm' ? 9 : 3 },
    rain: sample.rain1h ? { '1h': sample.rain1h } : undefined,
    snow: sample.main === 'Snow' ? { '1h': 1.5 } : undefined,
    timezone: data?.timezone,
  };
}

export function sceneClimate(
  season: Season,
  time: TimePoint,
  weather: SceneWeather | null,
) {
  const items = weather?.weather ?? [];
  const has = (main: string) => items.some((item) => item.main === main);
  const snow = has('Snow') || !!weather?.snow?.['1h'];
  const storm = items.find((item) => item.main === 'Thunderstorm');
  const cover = Math.min(1, Math.max(0, (weather?.clouds?.all ?? 18) / 100));
  const mist = items.some((item) =>
    ['Mist', 'Fog', 'Haze', 'Smoke', 'Dust', 'Sand', 'Ash'].includes(item.main),
  );
  const thick =
    cover >= 0.85 ||
    !!storm ||
    snow ||
    mist ||
    has('Rain') ||
    has('Drizzle') ||
    !!weather?.rain?.['1h'] ||
    items.some(
      (item) =>
        getWeatherCategory(item.description) === WEATHER_CATEGORY_THICK_CLOUD ||
        item.description === 'overcast clouds',
    );
  const palette: TimePoint | 'rain' =
    time === 'night' ? 'night' : thick ? 'rain' : time;
  const strength = !storm
    ? 0
    : (WEATHER_DESCRIPTIONS_THUNDERSTORM_HEAVY as readonly string[]).includes(
          storm.description,
        )
      ? 1
      : (WEATHER_DESCRIPTIONS_THUNDERSTORM_LIGHT as readonly string[]).includes(
            storm.description,
          )
        ? 0.45
        : 0.72;
  const humidity = Math.max(0, ((weather?.main?.humidity ?? 40) - 50) / 50);
  const veil = has('Fog') ? 0.68 : mist ? 0.43 : thick ? 0.25 : 0;
  return {
    season,
    palette,
    thick,
    snow,
    cover,
    strength,
    haze: Math.min(0.9, veil + humidity * 0.18),
    wind: crosswind(weather),
    rain: Math.min(1, Math.sqrt(rainRate(weather) / 12)),
  };
}
