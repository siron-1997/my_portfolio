import { type Ref, ViewTransition } from 'react';

import { INTRODUCTION } from '@/constants/contact';
import s from '@/styles/contact.module.css';
import { type ContactStep, isComplete } from '@/types/contact';

const lastStep = {
  input: '送信',
  confirm: '送信',
  sending: '送信中',
  success: '送信完了',
  partial: '送信完了',
  offline: '送信失敗',
  failure: '送信失敗',
  unknown: '確認できず',
};

type Props = { step: ContactStep; heading: Ref<HTMLHeadingElement> };

export default function ProgressStatus({ step, heading }: Props) {
  const current = step === 'input' ? 1 : step === 'confirm' ? 2 : 3;
  const failed = current === 3 && step !== 'sending' && !isComplete(step);
  return (
    <div className={s.intro}>
      <ViewTransition
        name="contact-heading"
        default="none"
        share="contact-title"
      >
        <h1
          ref={heading}
          tabIndex={-1}
          aria-describedby={step === 'confirm' ? 'contact-confirm' : undefined}
        >
          {INTRODUCTION.title}
        </h1>
      </ViewTransition>
      <p>{INTRODUCTION.description}</p>
      <div className={s.progress} data-failed={failed}>
        <div className={s.ring} aria-hidden="true">
          <ViewTransition
            name="contact-ring"
            default="none"
            share="contact-progress"
          >
            <svg
              id="contact-ring"
              viewBox="0 0 100 100"
              fill="none"
              strokeWidth="5"
            >
              <circle cx="50" cy="50" r="47.5" stroke="#33296b" />
              <circle
                className={s.arc}
                cx="50"
                cy="50"
                r="47.5"
                stroke="currentColor"
                strokeLinecap="round"
                pathLength="100"
                transform="rotate(-90 50 50)"
              />
            </svg>
          </ViewTransition>
          {current < 3 && <span>{current}/3</span>}
          {failed && <span>!</span>}
          {isComplete(step) && (
            <svg viewBox="0 0 100 100" className={s.check}>
              <path
                d="M32 51 45 64 69 37"
                stroke="white"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                pathLength="100"
              />
            </svg>
          )}
        </div>
        <ol aria-label="お問い合わせの進み具合">
          {['内容入力', '内容確認', lastStep[step]].map((label, index) => (
            <li
              key={index}
              id={index === 1 ? 'contact-confirm' : undefined}
              aria-current={index + 1 === current ? 'step' : undefined}
            >
              {label}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
