import { type NextRequest, NextResponse } from 'next/server';

import { Resend } from 'resend';

import { LOG_MESSAGES } from '@/constants/api';
import { IS_DEV } from '@/constants/common';
import { contactSchema, REPLY_TIME } from '@/constants/contact';
import { acceptInquiry, CONTACT_WINDOW_MS } from '@/services/contactLimit';

/**
 * ユーザー入力値をメール HTML 本文に埋め込む前にエスケープする処理
 * XSS 対策としてメール本文（html:）にのみ適用し、ヘッダーには使用しない。
 *
 * @param str - エスケープ対象の文字列
 * @returns HTML エスケープ済みの文字列
 */
const escapeHtml = (str: string) =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// ブラウザで発行した UUID v4 だけを再送の識別に使う。
const inquiryId =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export async function POST(request: NextRequest) {
  /** プレビューも送信先自身の Origin のみ許可する。Next.js はループバックを localhost に正規化する。 */
  const { nextUrl, headers } = request;
  const target =
    nextUrl.hostname === 'localhost'
      ? `${nextUrl.protocol}//${headers.get('host') ?? nextUrl.host}`
      : nextUrl.origin;
  if (headers.get('origin') !== target) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const id = request.headers.get('Idempotency-Key');
  const body: unknown = await request.json().catch(() => null);
  /** 画面を通さない送信も、画面と同じ条件で検証する。 */
  const parsed = contactSchema.strict().safeParse(body);
  if (!id || !inquiryId.test(id) || !parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request data' },
      { status: 400 },
    );
  }
  const data = parsed.data;

  // 開発時は外部に送信しない。
  if (IS_DEV) return NextResponse.json({ autoReplySent: true });

  /** 環境変数に API キーが設定されているか確認（本番環境のみ必要） */
  const apiKey = process.env.RESEND_API_KEY;
  const myName = process.env.MY_NAME || 'Default Name';
  const myEmail = process.env.MY_EMAIL || 'default@example.com';

  if (!apiKey) {
    console.error(LOG_MESSAGES.MISSING_ENV_VARIABLE('RESEND_API_KEY'));
    return NextResponse.json(
      { error: 'Server configuration error' },
      { status: 500 },
    );
  }

  const ip =
    request.headers.get('x-real-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    null;
  if (!acceptInquiry(id, ip, data.email)) {
    console.error('contact.rate_limited');
    return NextResponse.json(
      { error: 'Too many requests' },
      {
        status: 429,
        headers: { 'Retry-After': String(CONTACT_WINDOW_MS / 1000) },
      },
    );
  }

  try {
    /** Resend クライアントの初期化 */
    const resend = new Resend(apiKey);

    /** 送信元アドレス（Resend で認証済みのドメイン、またはテスト用 onboarding@resend.dev） */
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

    /** 問い合わせ内容を運営側に送信 */
    const inquiryResult = await resend.emails.send(
      {
        to: myEmail,
        from: `Portfolio System <${fromEmail}>`,
        replyTo: data.email,
        subject: 'Portfolio からのお問合せ',
        html: `
        <p>${escapeHtml(data.name)} さんから以下の内容を受信しました。</p>
        <p>=======================================================================================</p>
        <p>
          お名前： ${escapeHtml(data.name)}<br/>
          メール： ${escapeHtml(data.email)}<br/>
          メッセージ： ${escapeHtml(data.message)}<br/>
        </p>
        <p>=======================================================================================</p>
      `,
      },
      { idempotencyKey: `contact-notification/${id}` },
    );
    if (inquiryResult.error) throw new Error('Notification failed');

    // 通知は受理済み。自動返信が失敗しても、問い合わせの再送を促さない。
    try {
      /** 自動返信メールを送信 */
      const autoReplyResult = await resend.emails.send(
        {
          to: data.email,
          from: `${myName} <${fromEmail}>`,
          subject: 'Junpei Oue へのお問い合わせメール',
          html: `
        <p>お問い合わせいただき、ありがとうございます。</p>
        <p>お問い合わせを受け付けました。</p>
        <p>${REPLY_TIME}</p>
        <p>このメールにお心当たりがない場合は、破棄してください。</p>
        <hr/>
        <p>${escapeHtml(myName)}</p>
        <p>Email: ${escapeHtml(myEmail)}</p>
      `,
        },
        { idempotencyKey: `contact-reply/${id}` },
      );
      if (!autoReplyResult.error)
        return NextResponse.json({ autoReplySent: true });
    } catch {
      // SDK の例外には宛先や本文が含まれる場合があるため記録しない。
    }
    console.error('contact.auto_reply_failed');
    return NextResponse.json({ autoReplySent: false });
  } catch {
    console.error('contact.delivery_failed');
    return NextResponse.json(
      { error: 'Failed to send emails' },
      { status: 500 },
    );
  }
}
