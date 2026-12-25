/** Only serve files from the portfolio bucket. Keep names relative to that bucket. */
export function storagePath(
  value: unknown,
  kind: 'model' | 'image',
): string | null {
  if (typeof value !== 'string') return null;
  const parts = value.split(/[?#]/, 1)[0].split('/portfolio-works/');
  if (parts.length !== 2) return null;
  const path = parts[1];
  if (
    /[\\%]/.test(path) ||
    Array.from(path).some((c) => c.charCodeAt(0) < 32) ||
    path.split('/').some((s) => !s || s === '.' || s === '..')
  )
    return null;
  const ext = kind === 'model' ? /\.glb$/i : /\.(?:avif|webp|png|gif|jpe?g)$/i;
  return ext.test(path) ? path : null;
}
