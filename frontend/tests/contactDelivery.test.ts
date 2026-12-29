import { NextRequest } from 'next/server';

import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { POST } from '@/app/api/contact/route';
import {
  CONTACT_DEFAULT_VALUES,
  CONTACT_PURPOSE,
  contactFormSchema,
  contactSchema,
  RESULT_MESSAGES,
} from '@/constants/contact';
import { prepareInquiry, sendInquiry } from '@/services/contact';
import {
  acceptInquiry,
  clearContactLimit,
  CONTACT_LIMIT,
  CONTACT_WINDOW_MS,
} from '@/services/contactLimit';

const send = vi.hoisted(() => vi.fn());
vi.mock('resend', () => ({
  Resend: class {
    emails = { send };
  },
}));
vi.mock('@/constants/common', () => ({ IS_DEV: false }));

const id = '21cc6800-5ffa-48c8-b534-8d5e4a7457ff';
const owner = 'owner@example.invalid';
const visitor = {
  name: 'sample-private-name',
  email: 'visitor@example.invalid',
  message: 'sample-private-message',
};
const ok = { error: null };
const rejected = { error: { message: 'sample-provider-error' } };

function request(
  key: string | null = id,
  data: object = visitor,
  ip?: string,
  site = 'http://localhost',
  origin: string | null = site,
) {
  return POST(
    new NextRequest(site + '/api/contact', {
      method: 'POST',
      headers: {
        ...(key !== null && { 'Idempotency-Key': key }),
        ...(ip && { 'x-forwarded-for': ip }),
        ...(origin !== null && { Origin: origin }),
      },
      body: JSON.stringify(data),
    }),
  );
}

beforeEach(() => {
  clearContactLimit();
  vi.stubEnv('RESEND_API_KEY', 'test-only');
  vi.stubEnv('MY_NAME', 'Portfolio owner');
  vi.stubEnv('MY_EMAIL', owner);
  vi.stubEnv('RESEND_FROM_EMAIL', 'sender@example.invalid');
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  send.mockReset();
});

test.each([0, 1, 2])(
  '問い合わせの送信が%d件成功した時の宛先、回数と結果',
  async (count) => {
    for (let i = 0; i < count; i++) send.mockResolvedValueOnce(ok);
    send.mockResolvedValueOnce(rejected);
    const response = await request();
    expect(send).toHaveBeenCalledTimes(Math.min(count + 1, 2));
    expect(response.status).toBe(count === 0 ? 500 : 200);
    expect(send.mock.calls[0][0]).toMatchObject({
      to: owner,
      from: 'Portfolio System <sender@example.invalid>',
      replyTo: visitor.email,
      subject: 'Portfolio からのお問合せ',
    });
    if (count > 0) {
      expect(send.mock.calls[1][0]).toMatchObject({
        to: visitor.email,
        from: 'Portfolio owner <sender@example.invalid>',
        subject: 'Junpei Oue へのお問い合わせメール',
      });
      expect(await response.json()).toMatchObject({
        autoReplySent: count === 2,
      });
    }
    if (count === 1)
      expect(console.error).toHaveBeenCalledWith('contact.auto_reply_failed');
  },
);

test('通知の応答前に自動返信を送らず、自動返信が遅れて例外になっても通知は重複しない', async () => {
  const notification = Promise.withResolvers<typeof ok>();
  const autoReply = Promise.withResolvers<typeof ok>();
  send
    .mockReturnValueOnce(notification.promise)
    .mockReturnValueOnce(autoReply.promise);
  const response = request();
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  expect(send.mock.calls[0][0].to).toBe(owner);
  notification.resolve(ok);
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
  expect(send.mock.calls[1][0].to).toBe(visitor.email);
  autoReply.reject(new Error(JSON.stringify(visitor)));
  const result = await response;
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({ autoReplySent: false });
  expect(send).toHaveBeenCalledTimes(2);
  expect(console.error).toHaveBeenCalledExactlyOnceWith(
    'contact.auto_reply_failed',
  );
});

test.each(['notification', 'reply'])(
  '%s のエラー文・個人情報をログと応答に残さない',
  async (stage) => {
    if (stage === 'reply') send.mockResolvedValueOnce(ok);
    send.mockRejectedValueOnce(
      new Error('sample-provider-error' + JSON.stringify(visitor)),
    );
    const response = await request();
    expect(response.status).toBe(stage === 'notification' ? 500 : 200);
    expect(send).toHaveBeenCalledTimes(stage === 'notification' ? 1 : 2);
    expect(console.error).toHaveBeenCalledTimes(1);
    const logs = JSON.stringify([
      vi.mocked(console.info).mock.calls,
      vi.mocked(console.error).mock.calls,
      vi.mocked(console.warn).mock.calls,
      await response.text(),
    ]);
    for (const value of [
      ...Object.values(visitor),
      owner,
      rejected.error.message,
    ])
      expect(logs).not.toContain(value);
  },
);

test('再送のキーは種類ごとに同一で、別の問い合わせとは共有しない', async () => {
  send.mockResolvedValue(ok);
  await request();
  await request();
  await request(crypto.randomUUID());
  expect(send).toHaveBeenCalledTimes(6);
  const keys = send.mock.calls.map(([, options]) => options.idempotencyKey);
  expect(keys[0]).toContain(id);
  expect(keys[1]).toContain(id);
  expect(keys.slice(2, 4)).toEqual(keys.slice(0, 2));
  expect(new Set(keys).size).toBe(4);
});

test.each([
  null,
  '',
  'invalid',
  id + '-x',
  id.replace('48c8', '18c8'),
  id.replace('b534', '0534'),
])('IDが不正なら400を返し送信しない (%s)', async (key) => {
  expect((await request(key)).status).toBe(400);
  expect(send).not.toHaveBeenCalled();
});

test('許可しない項目やメールアドレスなしのリクエストを送信しない', async () => {
  const extra = { ...visitor, other: true };
  expect((await request(id, extra)).status).toBe(400);
  expect((await request(id, { ...visitor, email: '' })).status).toBe(400);
  expect(send).not.toHaveBeenCalled();
});

test.each([
  ['空白だけの名前', { ...visitor, name: ' 　' }],
  ['空白だけの本文', { ...visitor, message: '\n ' }],
  ['形式が違うメール', { ...visitor, email: 'not-an-email' }],
  ['長すぎる名前', { ...visitor, name: 'a'.repeat(101) }],
  ['長すぎる本文', { ...visitor, message: 'a'.repeat(5001) }],
  ['名前なし', { email: visitor.email, message: visitor.message }],
  ['配列', []],
])('画面を通さない送信も検証し、%sは送信しない', async (_, data) => {
  expect((await request(id, data)).status).toBe(400);
  expect(send).not.toHaveBeenCalled();
});

test('前後の空白を除いて送信する', async () => {
  send.mockResolvedValue(ok);
  await request(id, { ...visitor, email: ' ' + visitor.email + ' ' });
  expect(send.mock.calls[1][0].to).toBe(visitor.email);
});

test('同じ返信先への連続送信を429で止め、受付済みの再送は通す', async () => {
  send.mockResolvedValue(ok);
  const ids = Array.from({ length: CONTACT_LIMIT.email }, () =>
    crypto.randomUUID(),
  );
  for (const [i, key] of ids.entries())
    expect((await request(key, visitor, '192.0.2.' + i)).status).toBe(200);
  send.mockClear();
  const blocked = await request(crypto.randomUUID(), visitor, '192.0.2.9');
  expect(blocked.status).toBe(429);
  expect(blocked.headers.get('Retry-After')).toBe('3600');
  expect(send).not.toHaveBeenCalled();
  expect((await request(ids[0], visitor, '192.0.2.0')).status).toBe(200);
});

test('同じ接続元は返信先を変えても制限し、1時間後に解除する', () => {
  const accept = (n: number, now: number, ip = '192.0.2.1') =>
    acceptInquiry('id-' + n, ip, n + '@example.invalid', now);
  for (let n = 0; n < CONTACT_LIMIT.ip; n++) expect(accept(n, 0)).toBe(true);
  expect(accept(10, 1)).toBe(false);
  expect(accept(11, 1, '192.0.2.2')).toBe(true);
  expect(accept(12, CONTACT_WINDOW_MS)).toBe(true);
});

test('通知のHTMLだけにエスケープした入力内容を含め、自動返信は定型文と署名に限る', async () => {
  send.mockResolvedValue(ok);
  const input = {
    name: '<A&B>',
    email: 'visitor@example.invalid',
    message: '<a href="x">test</a>',
  };
  await request(id, input);
  expect(send).toHaveBeenCalledTimes(2);
  const [[notification], [reply]] = send.mock.calls;
  expect(notification.replyTo).toBe(input.email);
  expect(notification.html).toContain('&lt;A&amp;B&gt;');
  expect(notification.html).toContain(input.email);
  expect(notification.html).toContain(
    '&lt;a href=&quot;x&quot;&gt;test&lt;/a&gt;',
  );
  for (const value of [
    ...Object.values(input),
    '&lt;A&amp;B&gt;',
    '&lt;a href=',
  ]) {
    expect(reply.subject).not.toContain(value);
    expect(reply.html).not.toContain(value);
  }
  expect(reply.html.trim().split(/\s*\n\s*/)).toEqual([
    '<p>お問い合わせいただき、ありがとうございます。</p>',
    '<p>お問い合わせを受け付けました。</p>',
    '<p>ご返信は土日祝を除く 1〜2 営業日以内を目安にしております。</p>',
    '<p>このメールにお心当たりがない場合は、破棄してください。</p>',
    '<hr/>',
    '<p>Portfolio owner</p>',
    `<p>Email: ${owner}</p>`,
  ]);
});

test('プレビューを含め送信先と同じOriginだけを許可する', async () => {
  const preview = 'https://portfolio-preview.example';
  for (const origin of [
    null,
    'null',
    'http://portfolio-preview.example',
    preview + ':8443',
    preview + '.invalid',
    'https://portfolio.example',
  ]) {
    expect(
      (await request(id, visitor, undefined, preview, origin)).status,
    ).toBe(403);
  }
  expect(send).not.toHaveBeenCalled();
  send.mockResolvedValue(ok);
  expect((await request(id, visitor, undefined, preview)).status).toBe(200);
  expect(send).toHaveBeenCalledTimes(2);
});

test('429は送信エラーとして扱い、入力内容と再送IDを維持する', async () => {
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(null, { status: 429 })),
  );
  const inquiry = prepareInquiry(visitor);
  const result = await sendInquiry(inquiry, new AbortController().signal);
  expect(result).toBe('failure');
  expect(RESULT_MESSAGES[result].title).toBe('送信エラー');
  expect(inquiry.values).toStrictEqual(visitor);
  expect(prepareInquiry(visitor, inquiry).id).toBe(inquiry.id);
});

test('同意は画面だけの必須項目で、初期状態は未チェック', () => {
  expect(CONTACT_DEFAULT_VALUES.consent).toBe(false);
  expect(contactSchema.parse(visitor)).toEqual(visitor);
  for (const input of [visitor, { ...visitor, consent: false }]) {
    const result = contactFormSchema.safeParse(input);
    expect(result.error?.issues).toMatchObject([
      { path: ['consent'], message: CONTACT_PURPOSE.error },
    ]);
  }
  expect(
    contactFormSchema.safeParse({ ...visitor, consent: true }).success,
  ).toBe(true);
});

test('同意の切り替えで再送IDを変えず、APIには問い合わせの3項目だけを送る', async () => {
  vi.stubGlobal('navigator', { onLine: true });
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json({ autoReplySent: true }));
  vi.stubGlobal('fetch', fetchMock);

  const form = contactFormSchema.parse({ ...visitor, consent: true });
  const first = prepareInquiry(form);
  const unchecked = { ...form, consent: false };
  const edited = prepareInquiry(unchecked, first);
  const confirmed = prepareInquiry(form, edited);
  expect(edited.id).toBe(first.id);
  expect(confirmed.id).toBe(first.id);
  expect(confirmed.values).toStrictEqual(visitor);

  await sendInquiry(confirmed, new AbortController().signal);
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
    '/api/contact',
    expect.objectContaining({ body: JSON.stringify(visitor) }),
  );
});

test('3項目が同じときだけIDを再利用する', () => {
  const first = prepareInquiry(visitor);
  expect(prepareInquiry({ ...visitor }, first).id).toBe(first.id);
  for (const field of Object.keys(visitor)) {
    const edited = prepareInquiry({ ...visitor, [field]: 'changed' }, first);
    expect(edited.id).not.toBe(first.id);
  }
  expect(prepareInquiry(visitor).id).not.toBe(first.id);
});

test('NEXT_PUBLIC_BASE_URLが未設定でも /api/contact に送信し、確認メールだけの失敗を区別する', async () => {
  vi.stubEnv('NEXT_PUBLIC_BASE_URL', undefined);
  vi.stubGlobal('navigator', { onLine: true });
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ autoReplySent: false }));
  vi.stubGlobal('fetch', fetchMock);
  const inquiry = prepareInquiry(visitor);
  const signal = new AbortController().signal;
  expect(await sendInquiry(inquiry, signal)).toBe('partial');
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/contact', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': inquiry.id,
    },
    body: JSON.stringify(visitor),
    signal,
  });
  send.mockResolvedValue(ok);
  expect((await request(inquiry.id)).status).toBe(200);
});

test('送信前のオフライン、サーバーの失敗、応答の途絶を区別する', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 400 }))
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockRejectedValueOnce(new TypeError('network'))
    .mockResolvedValueOnce(Response.json({ autoReplySent: true }));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('navigator', { onLine: false });
  const submit = () =>
    sendInquiry(prepareInquiry(visitor), new AbortController().signal);
  expect(await submit()).toBe('offline');
  expect(fetchMock).not.toHaveBeenCalled();
  vi.stubGlobal('navigator', { onLine: true });
  expect(await submit()).toBe('failure');
  expect(await submit()).toBe('failure');
  expect(await submit()).toBe('unknown');
  expect(await submit()).toBe('success');
});
