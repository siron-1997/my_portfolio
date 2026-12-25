export function parseWorkLimit(value: string | null) {
  if (value === null) return undefined;
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 100) return null;
  return Number(value);
}
