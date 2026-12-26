export function parseWorkLimit(value: string | null) {
  if (value === null) return undefined;
  if (!/^[1-9]\d*$/.test(value) || Number(value) > 100) return null;
  return Number(value);
}

/** before=0 は最初のページ。省略時は従来の更新日順を使う。 */
export function parseWorkPage(params: URLSearchParams) {
  const limit = parseWorkLimit(params.get('limit'));
  if (
    limit === null ||
    params.getAll('limit').length > 1 ||
    params.getAll('before').length > 1
  )
    return null;
  const raw = params.get('before');
  if (raw === null) return { limit };
  if (
    !limit ||
    !/^(0|[1-9][0-9]*)$/.test(raw) ||
    !Number.isSafeInteger(Number(raw))
  )
    return null;
  return { limit, before: Number(raw) };
}
