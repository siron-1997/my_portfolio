import type { ContactFormValues } from '@/constants/contact';
import type { DeliveryResult } from '@/types/contact';

export type Inquiry = {
  id: string;
  values: ContactFormValues;
};

/** 結果不明の再送も同一の問い合わせとして扱う。IDはフォームの存続中だけ保持する。 */
export function prepareInquiry(
  values: ContactFormValues,
  previous?: Inquiry,
): Inquiry {
  if (
    previous &&
    previous.values.name === values.name &&
    previous.values.email === values.email &&
    previous.values.message === values.message
  ) {
    return previous;
  }
  return { id: crypto.randomUUID(), values: { ...values } };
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
