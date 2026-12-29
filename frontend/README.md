# frontend

個人ポートフォリオサイトのフロントエンドアプリケーション。  
Next.js 16 (App Router) + Three.js + GSAP で構築しています。

---

[テスト・キャッシュ・監視の運用手順](../docs/issue-follow-up.md)

## サンプルでのローカル起動

frontend ディレクトリで `nvm use` と `pnpm install --frozen-lockfile` を済ませたら、`pnpm preview:local` を実行し、[ホーム](http://127.0.0.1:17832/) を開きます。終了するには同じターミナルで Ctrl+C を押します。

作品一覧、飛行機の画像、3Dモデルはリポジトリの見本を使います。Supabaseの鍵は不要です。開発モードで起動するため、問い合わせメールは送信されません。CMSのデータ変更はこのプレビューに反映されません。性能測定には本番ビルドを使用してください。

起動中に別のターミナルから同じディレクトリで `pnpm exec playwright install chromium`（初回のみ）、`pnpm test:preview` を実行すると、3Dの開始条件、キーボード操作、作品へのスキップを再検証できます。

## アクセス解析

Vercel の本番環境（`VERCEL_ENV=production`）でのみ、Cookie を使わない Vercel Web Analytics で訪問数とページビューを計測します。

## 技術スタック

| パッケージ                           | バージョン | 用途                             |
| ------------------------------------ | ---------- | -------------------------------- |
| `next`                               | 16.5.3    | フレームワーク（App Router）     |
| `react` / `react-dom`                | ^19        | UI ライブラリ                    |
| `typescript`                         | ^5         | 型システム                       |
| `@mui/material`                      | 7.3.11    | UI コンポーネント                |
| `@emotion/react` / `@emotion/styled` | ^11.14.0   | MUI スタイルエンジン             |
| `gsap`                               | ^3.15.1    | アニメーション                   |
| `three`                              | ^0.182.0   | 3D レンダリング                  |
| `@react-three/fiber`                 | ^9         | Three.js の React バインディング |
| `@react-three/drei`                  | ^10        | Three.js ヘルパー集              |
| `@react-three/postprocessing`        | ^3.0.4     | ポストプロセスエフェクト         |
| `@supabase/supabase-js`              | ^2.121.0    | Supabase クライアント            |
| `axios`                              | ^1.23.0    | HTTP クライアント                |
| `react-hook-form`                    | ^7         | フォーム状態管理・バリデーション |
| `zod`                                | ^4         | スキーマバリデーション           |
| `@hookform/resolvers`                | ^5         | RHF × Zod バインディング         |
| `resend`                             | ^6         | メール送信（コンタクトフォーム） |
| `sharp`                              | 0.35.5    | 画像最適化                       |
| **Node.js**                          | 22.23.5    | ランタイム                       |
| **pnpm**                             | 10.32.1   | パッケージマネージャー           |

---

## セットアップ

### 1. パッケージインストール

```bash
nvm use
pnpm install --frozen-lockfile
```

### 2. 環境変数の設定

`.env.example` を参考に `.env` ファイルを作成し、各値を設定してください。

```bash
cp .env.example .env
```

| 変数名                      | 説明                                             |
| --------------------------- | ------------------------------------------------ |
| `NEXT_PUBLIC_BASE_URL`      | フロントエンドのベース URL                       |
| `BASE_URL`                  | サーバーサイドで使用するベース URL               |
| `MY_NAME`                   | お問い合わせメールの送信者名                     |
| `MY_EMAIL`                  | 送信元・受信先メールアドレス                     |
| `RESEND_API_KEY`            | Resend API キー                                  |
| `RESEND_FROM_EMAIL`         | 送信元メールアドレス（Resend 認証済みドメイン）  |
| `OPEN_WEATHER_API_KEY`      | OpenWeatherMap API キー                          |
| `SUPABASE_URL`              | Supabase プロジェクト URL                        |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service_role キー（サーバーサイド専用） |

### 3. 開発サーバー起動

```bash
pnpm dev
```

[http://localhost:3000](http://localhost:3000) で確認できます。

---

## スクリプト

| コマンド     | 内容                       |
| ------------ | -------------------------- |
| `pnpm dev`   | 開発サーバー起動           |
| `pnpm build` | プロダクションビルド       |
| `pnpm start` | プロダクションサーバー起動 |
| `pnpm lint`  | ESLint 実行                |

---

## ディレクトリ構成

```text
frontend/
├── app/                  # Next.js App Router（ルーティング・Server Components）
│   ├── (pages)/          # Route Groups（URL に影響しないグループ）
│   │   ├── about/
│   │   ├── contact/
│   │   └── works/
│   └── api/              # Route Handlers（サーバーサイド API）
│       ├── contact/
│       ├── getCurrentWeather/
│       └── supabase/
├── animations/           # GSAP アニメーション定義（ページ単位で分割）
├── components/           # UI コンポーネント（ドメイン別フォルダ）
│   ├── about/
│   ├── common/
│   ├── contact/
│   ├── home/
│   ├── layout/
│   ├── works/
│   └── world/
├── configs/              # MUI テーマ等の設定
├── constants/            # 定数（用途別ファイル）
├── contexts/             # React Context（グローバル状態管理）
├── hooks/                # 共通カスタムフック
├── public/               # 静的アセット（画像・3D モデル・フォント等）
├── services/             # データ取得関数（Supabase・外部 API）
├── styles/               # CSS Modules（コンポーネント単位のスタイル）
├── types/                # 型定義（用途別ファイル）
└── utils/                # 汎用ユーティリティ関数
```

---

## 参考リンク

### Next.js

- [Next.js ドキュメント](https://nextjs.org/docs) - Next.js の機能と API
- [Learn Next.js](https://nextjs.org/learn) - インタラクティブチュートリアル
- [Next.js GitHub リポジトリ](https://github.com/vercel/next.js)
- [App Router デプロイガイド](https://nextjs.org/docs/app/building-your-application/deploying)

### その他

- [Three.js ドキュメント](https://threejs.org/docs/)
- [React Three Fiber ドキュメント](https://docs.pmnd.rs/react-three-fiber)
- [GSAP ドキュメント](https://gsap.com/docs/v3/)
- [Supabase ドキュメント](https://supabase.com/docs)
- [React Hook Form ドキュメント](https://react-hook-form.com/)
- [Zod ドキュメント](https://zod.dev/)
- [Resend ドキュメント](https://resend.com/docs)
