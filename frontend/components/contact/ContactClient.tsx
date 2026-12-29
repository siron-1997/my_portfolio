'use client';

import { useEffect, useRef, useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import {
  CONTACT_DEFAULT_VALUES,
  type ContactFormValues,
  contactSchema,
} from '@/constants/contact';
import { type Inquiry, prepareInquiry, sendInquiry } from '@/services/contact';
import { type ContactStep, isComplete } from '@/types/contact';

import ContactForm from './ContactForm';
import useLeaveConfirmation from './useLeaveConfirmation';

export default function ContactClient() {
  const [step, setStep] = useState<ContactStep>('input');
  const [slow, setSlow] = useState(false);
  const [inquiry, setInquiry] = useState<Inquiry>();
  const pending = useRef<AbortController | null>(null);
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isDirty },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: CONTACT_DEFAULT_VALUES,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });
  useLeaveConfirmation(isDirty && !isComplete(step));

  useEffect(
    () => () => {
      pending.current?.abort();
      pending.current = null;
    },
    [],
  );

  function confirm(values: ContactFormValues) {
    setInquiry(prepareInquiry(values, inquiry));
    setStep('confirm');
  }

  async function send() {
    // React がボタンを外す前の連打でも同時に送信しない。
    if (!inquiry || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setSlow(false);
    setStep('sending');
    const reminder = window.setTimeout(() => setSlow(true), 8000);
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    try {
      const result = await sendInquiry(inquiry, controller.signal);
      if (pending.current === controller) setStep(result);
    } finally {
      window.clearTimeout(reminder);
      window.clearTimeout(timeout);
      pending.current = null;
    }
  }

  return (
    <ContactForm
      step={step}
      slow={slow}
      initial={!inquiry}
      values={inquiry?.values ?? CONTACT_DEFAULT_VALUES}
      register={register}
      errors={errors}
      onConfirm={handleSubmit(confirm)}
      onSend={send}
      onEdit={() => setStep('input')}
      focusName={() => setFocus('name')}
    />
  );
}
