import { z } from 'zod';

import { type SectionHeader } from '@/types/common';

/** セクションの紹介文 */
export const INTRODUCTION: SectionHeader = {
  title: 'Contact',
  description: '質問、依頼などのお問合せはこちら。',
};

/** 確認メッセージ */
export const CONFIRM_MESSAGE =
  'このページを離れようとしています。変更内容は保存されません。';

export const REPLY_TIME =
  'ご返信は土日祝を除く 1〜2 営業日以内を目安にしております。';

const received = {
  title: '送信完了',
  description: 'お問い合わせは正常に送信されました。',
};

export const RESULT_MESSAGES = {
  success: {
    ...received,
    notes: [
      REPLY_TIME,
      '迷惑メールフォルダに振り分けられている場合がありますのでご確認ください。',
      'サーバートラブル等でメールが届かない場合は junpei.oue@gmail.com へ直接ご連絡ください。',
    ],
  },
  partial: {
    ...received,
    notes: [
      '確認メールを送信できませんでしたが、お問い合わせは届いています。',
      REPLY_TIME,
    ],
  },
  offline: {
    title: '送信エラー',
    description: '送信できませんでした。インターネットの接続をご確認ください。',
    notes: [
      '入力した内容は残っています。接続が戻ったら、もう一度送信してください。',
    ],
  },
  failure: {
    title: '送信エラー',
    description: '送信に失敗しました。入力した内容は残っています。',
    notes: [
      '時間をおいてから、もう一度お試しください。',
      '問題が解決しない場合は junpei.oue@gmail.com へ直接ご連絡ください。',
    ],
  },
  unknown: {
    title: '送信を確認できません',
    description: '応答がないため、送信できたか確認できませんでした。',
    notes: [
      '確認メールが届いていれば、送信は完了しています。',
      '届いていない場合は、もう一度送信してください。入力した内容は残っています。',
    ],
  },
} as const;

/** お問い合わせで受け取る個人情報の利用目的と同意欄の文言。 */
export const CONTACT_PURPOSE = {
  title: '個人情報の取り扱いについて',
  description:
    'いただいたお名前やメールアドレスなどの情報は、お問い合わせへのご返信と確認メールの送信にのみ利用いたします。',
  label: '個人情報の取り扱いに同意します',
  error: '個人情報の取り扱いへの同意が必要です。',
  accepted: '個人情報の取り扱いに同意済み',
} as const;

/** 入力できる文字数の上限。 */
export const CONTACT_MAX = { name: 100, email: 254, message: 5000 } as const;

// Zod の JIT 判定で Function() が CSP に違反するため、z.object() の初期化前に JIT を無効にする。
if (typeof window !== 'undefined') {
  z.config({ jitless: true });
}

/** お問い合わせとして送信する3項目。前後の空白は除き、画面とAPIの両方で検証する。 */
export const contactSchema = z.object({
  /** 氏名（必須） */
  name: z
    .string()
    .trim()
    .min(1, '名前を入力してください。')
    .max(
      CONTACT_MAX.name,
      `名前は${CONTACT_MAX.name}文字以内で入力してください。`,
    ),

  /** メールアドレス（必須・フォーマット検証） */
  email: z
    .string()
    .trim()
    .min(1, 'メールアドレスを入力してください。')
    .max(
      CONTACT_MAX.email,
      `メールアドレスは${CONTACT_MAX.email}文字以内で入力してください。`,
    )
    .pipe(z.email('メールアドレスの形式が正しくありません。')),

  /** お問い合わせ本文（必須） */
  message: z
    .string()
    .trim()
    .min(1, 'メッセージを入力してください。')
    .max(
      CONTACT_MAX.message,
      `メッセージは${CONTACT_MAX.message}文字以内で入力してください。`,
    ),
});

/** 同意は入力内容の確認に進むための条件とし、送信項目には含めない。 */
export const contactFormSchema = contactSchema.extend({
  consent: z
    .boolean({ error: CONTACT_PURPOSE.error })
    .refine((checked) => checked, CONTACT_PURPOSE.error),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;

/** お問い合わせフォームの初期値 */
export const CONTACT_DEFAULT_VALUES: ContactFormValues = {
  name: '',
  email: '',
  message: '',
  consent: false,
};
