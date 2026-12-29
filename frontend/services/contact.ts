import type { InquiryPayload } from '@/types/api';
import type { DeliveryResult } from '@/types/contact';

export type Inquiry = {
  id: string;
  values: InquiryPayload;
};

/** 結果不明の再送も同一の問い合わせとして扱う。IDはフォームの存続中だけ保持する。 */
export function prepareInquiry(
  { name, email, message }: InquiryPayload,
  previous?: Inquiry,
): Inquiry {
  if (
    previous &&
    previous.values.name === name &&
    previous.values.email === email &&
    previous.values.message === message
  ) {
    return previous;
  }
  return { id: crypto.randomUUID(), values: { name, email, message } };
}

export async function sendInquiry(
  { id, values }: Inquiry,
  signal: AbortSignal,
): Promise<DeliveryResult> {
  if (navigator.onLine === false) return 'offline';
  try {
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': id },
      body: JSON.stringify(values),
      signal,
    });
    if (!response.ok) return 'failure';
    const result: { autoReplySent: boolean } = await response.json();
    if (typeof result.autoReplySent !== 'boolean') return 'unknown';
    return result.autoReplySent ? 'success' : 'partial';
  } catch {
    // 時間切れ・切断時は通知が届いた可能性がある。
    return 'unknown';
  }
}
