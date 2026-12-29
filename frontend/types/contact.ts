import type { RESULT_MESSAGES } from '@/constants/contact';

export type DeliveryResult = keyof typeof RESULT_MESSAGES;
export type ContactStep = 'input' | 'confirm' | 'sending' | DeliveryResult;

export function isComplete(step: ContactStep) {
  return step === 'success' || step === 'partial';
}
