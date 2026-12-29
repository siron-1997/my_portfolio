'use client';

import { useEffect, useMemo, useState } from 'react';

import {
  debugPanel,
  useControls,
  type useCreateStore,
} from '@/components/home/World/debug';
import RigCamera from '@/components/home/World/modules/RigCamera';
import { IS_DEV } from '@/constants/common';
import { HOME_WORLD_DEBUG_WEATHER_DESCRIPTION_LABELS } from '@/constants/home';
import type { SceneWeather, TimePoint } from '@/types/api';
import {
  previewWeather,
  sceneClimate,
  type Season,
  seasonFor,
} from '@/utils/world/climate';

type Props = {
  reduced: boolean;
  latitude: number;
  currentWeatherData: SceneWeather | null;
  timePoint: TimePoint;
  levaStore: ReturnType<typeof useCreateStore>;
  onEffectiveWeatherDataChange: (value: SceneWeather | null) => void;
  onCameraSettledChange: (value: boolean) => void;
  onInsideRoomChange: (value: boolean) => void;
};

const seasonOptions = {
  自動: 'auto',
  春: 'spring',
  夏: 'summer',
  秋: 'autumn',
  冬: 'winter',
};
const timeOptions = { 自動: 'auto', 昼: 'lunch', 夕方: 'evening', 夜: 'night' };
const weatherOptions = {
  自動: 'auto',
  ...Object.fromEntries(
    Object.entries(HOME_WORLD_DEBUG_WEATHER_DESCRIPTION_LABELS).map(
      ([k, label]) => [label, k],
    ),
  ),
};

// Separate manual previews from live observations. "自動" always restores
// the latest observation, including after hourly weather updates.
function initial(name: string, options: Record<string, string>) {
  const value = IS_DEV
    ? new URLSearchParams(window.location.search).get(name)
    : null;
  return value && Object.values(options).includes(value) ? value : 'auto';
}

export default function Experience({
  reduced,
  latitude,
  currentWeatherData,
  timePoint,
  levaStore,
  onEffectiveWeatherDataChange,
  ...handlers
}: Props) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => {
      if (!document.hidden) setNow(new Date());
    };
    const timer = window.setInterval(tick, 60000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const controls = useControls(
    '風景',
    {
      season: {
        label: '季節',
        value: initial('season', seasonOptions),
        options: seasonOptions,
      },
      time: {
        label: '時間帯',
        value: initial('time', timeOptions),
        options: timeOptions,
      },
      weather: {
        label: '天候',
        value: initial('weather', weatherOptions),
        options: weatherOptions,
      },
      cover: {
        label: '雲量（-1で自動）',
        min: -1,
        max: 100,
        step: 1,
        value: -1,
      },
      cloudSpeed: {
        label: '雲の速さ（倍）',
        value: 1,
        min: 0,
        max: 4,
        step: 0.1,
      },
      humidity: {
        label: '湿度（-1で自動）',
        min: -1,
        max: 100,
        step: 1,
        value: -1,
      },
      wind: { label: '風速（-1で自動）', min: -1, max: 22, step: 1, value: -1 },
    },
    { collapsed: debugPanel() === 'rain' },
    { store: levaStore },
  );
  const { season, time, weather, cover, humidity, wind } = controls;
  const observation = useMemo(() => {
    if (!IS_DEV) return currentWeatherData;
    const data = previewWeather(weather, currentWeatherData);
    if (cover < 0 && humidity < 0 && wind < 0) return data;
    return {
      ...data,
      weather: data?.weather ?? [],
      main: {
        humidity: humidity >= 0 ? humidity : (data?.main.humidity ?? 40),
      },
      clouds: { all: cover >= 0 ? cover : (data?.clouds.all ?? 18) },
      wind: {
        ...data?.wind,
        speed: wind >= 0 ? wind : (data?.wind?.speed ?? 2),
      },
    };
  }, [currentWeatherData, weather, cover, humidity, wind]);
  useEffect(
    () => onEffectiveWeatherDataChange(observation),
    [observation, onEffectiveWeatherDataChange],
  );
  const localSeason = seasonFor(
    now,
    latitude,
    currentWeatherData?.timezone ?? -now.getTimezoneOffset() * 60,
  );
  const climate = useMemo(
    () =>
      sceneClimate(
        IS_DEV && season !== 'auto' ? (season as Season) : localSeason,
        IS_DEV && time !== 'auto' ? (time as TimePoint) : timePoint,
        observation,
      ),
    [localSeason, timePoint, season, time, observation],
  );
  return (
    <RigCamera
      reduced={reduced}
      climate={climate}
      cloudSpeed={controls.cloudSpeed ?? 1}
      levaStore={levaStore}
      {...handlers}
    />
  );
}
