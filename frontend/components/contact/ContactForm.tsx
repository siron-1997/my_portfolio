import '@/styles/contactTransitions.css';

import { type FormEventHandler, useLayoutEffect, useRef } from 'react';
import Link from 'next/link';

import type { Control, FieldErrors, UseFormRegister } from 'react-hook-form';

import {
  CONTACT_PURPOSE,
  type ContactFormValues,
  REPLY_TIME,
  RESULT_MESSAGES,
} from '@/constants/contact';
import s from '@/styles/contact.module.css';
import { type ContactStep, isComplete } from '@/types/contact';

import InputFields from './InputFields';
import ProgressStatus from './ProgressStatus';

export type ContactFormProps = {
  step: ContactStep;
  initial?: boolean;
  slow: boolean;
  control: Control<ContactFormValues>;
  register: UseFormRegister<ContactFormValues>;
  errors: FieldErrors<ContactFormValues>;
  onConfirm: FormEventHandler<HTMLFormElement>;
  onSend: () => void;
  onEdit: () => void;
  focusName: () => void;
};

/** 入力・確認・送信中で同じ高さを保ち、入力時だけ同意を変更できるようにする。 */
function ContactPurpose({
  step,
  register,
  errors,
}: Pick<ContactFormProps, 'step' | 'register' | 'errors'>) {
  const error = errors.consent?.message;
  const mark = (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m5 12 4 4 10-10"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );

  return (
    <section className={s.purpose} aria-labelledby="contact-purpose">
      <h2 id="contact-purpose">{CONTACT_PURPOSE.title}</h2>
      <p>{CONTACT_PURPOSE.description}</p>
      {step === 'input' ? (
        <label className={s.consent} htmlFor="contact-consent">
          <input
            {...register('consent')}
            id="contact-consent"
            type="checkbox"
            required
            aria-required="true"
            aria-invalid={!!error}
            aria-describedby={error ? 'contact-consent-error' : undefined}
          />
          {mark}
          {CONTACT_PURPOSE.label}
        </label>
      ) : (
        <div className={s.consent}>
          {mark}
          {CONTACT_PURPOSE.accepted}
        </div>
      )}
      <div className={s.error} id="contact-consent-error" aria-live="polite">
        {step === 'input' && error}
      </div>
    </section>
  );
}

export default function ContactForm({
  step,
  slow,
  initial,
  control,
  register,
  errors,
  onConfirm,
  onSend,
  onEdit,
  focusName,
}: ContactFormProps) {
  const result =
    step === 'input' || step === 'confirm' || step === 'sending'
      ? null
      : RESULT_MESSAGES[step];
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const sending = useRef<HTMLDivElement>(null);
  const previous = useRef<ContactStep | null>(null);

  useLayoutEffect(() => {
    if (previous.current === step) return;
    const first = previous.current === null;
    previous.current = step;
    if (result) {
      resultTitle.current?.focus();
    } else if (step === 'confirm') {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    } else if (step === 'sending') {
      sending.current?.focus();
    } else if (step === 'input') {
      if (!first) focusName();
      else if (document.activeElement === document.body)
        heading.current?.focus({ preventScroll: true });
    }
  }, [step, result, focusName]);

  return (
    <div className={s.contact} data-step={step}>
      <div className={s.layout}>
        <ProgressStatus step={step} heading={heading} />
        {result ? (
          <section className={s.result} aria-labelledby="contact-result">
            <h2 id="contact-result" ref={resultTitle} tabIndex={-1}>
              {result.title}
            </h2>
            <p>{result.description}</p>
            <ul>
              {result.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
            <div className={s.actions}>
              {isComplete(step) ? (
                <Link href="/">Homeへ戻る</Link>
              ) : (
                <>
                  <button type="button" className={s.primary} onClick={onSend}>
                    もう一度送信
                  </button>
                  <button type="button" onClick={onEdit}>
                    修正する
                  </button>
                </>
              )}
            </div>
          </section>
        ) : (
          <form
            className={s.form}
            data-initial={initial}
            method="post"
            noValidate
            onSubmit={
              step === 'input' ? onConfirm : (event) => event.preventDefault()
            }
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                event.target instanceof HTMLInputElement &&
                (event.nativeEvent.isComposing ||
                  event.nativeEvent.keyCode === 229)
              ) {
                event.preventDefault();
              }
            }}
          >
            <InputFields
              editing={step === 'input'}
              register={register}
              errors={errors}
              control={control}
            />
            <ContactPurpose step={step} register={register} errors={errors} />
            <div className={s.actions}>
              {step === 'input' && (
                <button className={s.primary} type="submit">
                  入力内容の確認
                </button>
              )}
              {step === 'confirm' && (
                <>
                  <button type="button" onClick={onEdit}>
                    修正する
                  </button>
                  <button className={s.primary} type="button" onClick={onSend}>
                    送信
                  </button>
                </>
              )}
              {step === 'sending' && (
                <div
                  className={s.wait}
                  ref={sending}
                  tabIndex={-1}
                  role="group"
                  aria-labelledby="contact-sending"
                >
                  <strong id="contact-sending">送信しています</strong>
                  {/* 送信中の見出しはフォーカスで伝え、補足の更新だけを通知する。 */}
                  <p role="status" aria-atomic="true">
                    {slow
                      ? '時間がかかっています。このままお待ちください。'
                      : 'このままお待ちください。'}
                  </p>
                </div>
              )}
            </div>
          </form>
        )}
        <p className={s.note}>{REPLY_TIME}</p>
      </div>
    </div>
  );
}
