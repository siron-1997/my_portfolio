/** 送信先とキャッシュで同じ地点として扱うよう、緯度と経度を小数第2位に丸める。 */
export function roundWeatherCoordinates(latitude: number, longitude: number) {
  return {
    latitude: Math.round(latitude * 100) / 100,
    longitude: Math.round(longitude * 100) / 100,
  };
}
