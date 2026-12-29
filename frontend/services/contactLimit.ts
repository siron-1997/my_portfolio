/** 同じ接続元・同じ返信先から受け付ける、1時間あたりの問い合わせ件数。 */
export const CONTACT_LIMIT = { ip: 5, email: 3 } as const;
export const CONTACT_WINDOW_MS = 60 * 60 * 1000;

type Entry = { id: string; at: number };
const accepted = new Map<string, Entry[]>();

export function clearContactLimit() {
  accepted.clear();
}

/**
 * 受け付ける場合だけ記録して true を返す。同じIDの再送は新しい件数に数えない。
 * 記録はサーバーのプロセスごとに持つため、複数台で動く環境では台数分まで緩む。
 */
export function acceptInquiry(
  id: string,
  ip: string | null,
  email: string,
  now = Date.now(),
) {
  for (const [key, entries] of accepted) {
    const recent = entries.filter(({ at }) => now - at < CONTACT_WINDOW_MS);
    if (recent.length) accepted.set(key, recent);
    else accepted.delete(key);
  }
  const targets: [key: string, limit: number][] = [
    ['email:' + email.toLowerCase(), CONTACT_LIMIT.email],
  ];
  if (ip) targets.push(['ip:' + ip, CONTACT_LIMIT.ip]);

  const added = targets.filter(
    ([key]) => !accepted.get(key)?.some((entry) => entry.id === id),
  );
  if (added.some(([key, limit]) => (accepted.get(key)?.length ?? 0) >= limit))
    return false;
  for (const [key] of added)
    accepted.set(key, [...(accepted.get(key) ?? []), { id, at: now }]);
  return true;
}
