# develop のローカル検証記録

2026年12月26日、起点は 5dc4ce2。以下はすべて [my_portfolio の Issue](https://github.com/siron-1997/my_portfolio/issues) 番号です。マージ後の変更はローカルのみです。接続済みの Supabase、本番の認証設定、メール配送、GitHub Actions、アプリ配布に対する実操作はありません。

## 33件の対応範囲

| Issue | ローカルで対応・確認したこと | 残る確認 |
| --- | --- | --- |
| #1 | 旧形式の列とビューを再現し、移行SQL適用後に開発サーバーと同梱サーバーを再起動 | 実データの複製で差異を確認 |
| #7 | React 19.3.1 と型定義の更新を隔離コピーでビルドし、登録・管理画面の遷移を試験。Strapi 5.68.0 が React 18 を指定しているため本体は18.3.1を維持 | React 19 の正式採用は Issue の条件に従い公式対応待ち |
| #57、#70〜#72 | React Router と react-router-dom 7.18.8 を固定し、4件の検出を解消。管理者登録、編集、公開・非公開を確認 | Strapi の指定範囲外。プラグインを含む運用前の互換性確認が必要 |
| #8、#9 | MUI 7.3.11、Next.js 16.5.3、ESLint 10.17.0。MUI の App Router 連携、React フック、Storybook のパス解決、型検査を更新 | 実ブラウザの確認は Chromium。peer 警告は下記参照 |
| #10 | [管理アプリ](../desktop/README.md)をWindows x64とLinuxで起動。Windowsで暗号化保存と再接続、Linuxで非保存と公開操作を確認。未署名のWindows用NSISとMac用arm64アプリを作成 | Windowsインストール・アンインストール、Macの起動・DMG作成、配布署名と公証 |
| #13、#14 | 既存の待受・鍵・TLS・CORS・REST上限・slug制約を確認。フレーム埋め込み拒否、ホスト制限、秘密値の運用手順を追加。隔離DBで Public ロールの独自API許可0件、匿名の作品取得403 | 既存環境のロール、旧slug、TLS証明書、プロキシ設定を点検 |
| #15 | PostgreSQL 17 で49表にRLS、匿名・認証済みの直接権限0件、3ビューが呼び出し元権限で実行。隔離DBで未公開データの除外とロールバックも検証 | 実プロジェクトへの適用、実際の Data API と Storage のポリシー確認 |
| #16 | ローカル認証は登録停止、最小12文字、トークンローテーション有効。下記の理由で再利用猶予は10秒 | ホスト環境の正規URL・許可先・認証設定の検証 |
| #33、#54 | 画像幅と配信サイズ、可変フォント、読み込み中プレビュー、モーション軽減、画面別JSを検証。遅延と部分失敗をモックでテスト | 実機のGPU・発熱と通信、送信事業者を含む再送確認 |
| #34 | Start、End、矢印、Home、Escape、部位へのスキップ、フォーカス、制作ノート間の移動を確認。短い画面では説明文の収まりを優先し、全画面切替は追加していない | 実機の読み上げ、タッチ操作 |
| #35 | 作品別OGPと説明、サイトマップ、制作ノートの英語概要、CI設定、固定名のエラーログ。全面翻訳は CMS の翻訳原稿・更新担当を決めてから検討 | リモートCI、公開URLでの共有プレビュー、監視サービスの通知設定 |
| #41 | 幅320pxでエラー文と次のラベルの間隔24.5px。確認欄が枠に収まり修正後も値を保持。入力とエラーを関連付けた | 実機のソフトウェアキーボード |
| #51 | 公開通知、非公開化、障害復旧、件数とカーソル、Storage URL がレスポンスに出ないことを検証 | CMS Webhookの登録と実件数での実行計画 |
| #55、#56、#58、#60〜#69 | 13件が再監査で解消。固定インストール、ビルド、管理画面、認証、エラー整形を確認 | 実Storageへのマルチパート送信は未実施 |
| #59 | Koa 3.3.1 で監査対象外となり、公開ホスト検査と転送元ヘッダー拒否は継続。開発・同梱サーバーを確認 | Strapi の通常の依存範囲を超える。勧告の修正版欄も引き続き確認 |

## データベースと認証

- #1 は [strapi-file-text.sql](../supabase/maintenance/strapi-file-text.sql) を手動で使う。専用の複製DBでバックアップからの復元を確認し、Strapiを止めて実行する。所有者が public.files.alternative_text の varchar を text に変更し、依存する v_works の元の定義・オプション・権限を同じトランザクションで復元する。他の2ビューは保持する。未知の依存関係や列ごとの権限があれば中止する。テストでは再実行、既存文字列、依存ビューがある場合の中断を確認した。
- 専用PostgreSQLで初回・移行後の `pnpm dev --no-open --no-install-deps` はともにヘルスチェック204。RLSは [既存手順](security-hardening.md) に従う。service_role に必要なベース表の SELECT がない場合、apply.sql が停止することも確認した。検証した7表は works、files、files_related_mph、works_category_lnk、works_control_items_lnk、categories、control_items。権限は実環境の所有者と用途を確認して決める。
- [Supabase のセッション仕様](https://supabase.com/docs/guides/auth/sessions) に沿って再利用猶予を維持した。SSRや通信再試行で正規利用者がログアウトする可能性があるため、ゼロ秒への一律変更は行っていない。config.toml の localhost は開発用。ホスト環境では [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) に従い、Site URL を本番HTTPSに設定して必要なコールバックだけを明示する。Strapi の管理者認証とは別の設定になる。

## 依存関係

pnpm 10.32.1 で frontend、backend、desktop を再監査し、すべて0件。backend の当初の18件について除外設定は使用していない。監査で検出されない問題や将来の互換性までは保証できない。

- renderkid の css-select、htmlparser2 の domutils はビルドエラー整形を通る。glob は Strapi のファイル探索、@hono/node-server は MCP 関連の依存。koa-body と koa-session はリクエスト・セッション処理に使う。Zod 4 に合わせた [koa-session の差分](../backend/patches/koa-session@7.0.2.patch) は CommonJS と ESM の両方に適用する。上流の互換版が出たら一時的な上書きと差分を見直す。
- [Strapi リリース](https://github.com/strapi/strapi/releases) と `pnpm view @strapi/strapi@latest peerDependencies`、`pnpm outdated` で対応版を確認する。今回の5.68.0はReact 18とreact-router-dom 6を指定しており、管理パネルのビルドでもRouterの警告が出る。[React Routerの勧告](https://github.com/advisories/GHSA-x8j4-g9rr-8j87)に沿い、監査対応としてRouterだけを先行更新した。Strapi更新時はpnpm-workspace.yamlの固定値を見直す。
- [Koaの勧告](https://github.com/advisories/GHSA-hmmp-q352-cg4j) は対象が3.3.0以下、修正版欄は未指定。[3.3.1のリリース](https://github.com/koajs/koa/releases/tag/v3.3.1)と再監査だけではこの問題の修正を断定できないため、Host制限は外さない。リバースプロキシの注意は [backend の手順](../backend/README.md) を参照。
- Next.js の ESLint 関連プラグイン、3D開発用ツール、Strapi の CodeMirror と date-fns に peer 警告が残る。導入時は [Next.js 16 移行ガイド](https://nextjs.org/docs/app/guides/upgrading/version-16) と [MUI 7 移行ガイド](https://mui.com/material-ui/migration/upgrade-to-v7/) を参照した。ビルドは容量検査のためWebpackを指定している。

## 公開と運用

- 作品・カテゴリを並行取得し、成功時だけ1時間キャッシュする。即時失効には frontend の WORKS_REVALIDATE_SECRET に32文字以上の独立したランダム値を設定し、Strapiから作品、カテゴリの更新、公開、非公開、削除時に `POST /api/revalidate` へ Authorization ヘッダーで Bearer トークンを送る。値はURLや公開変数に入れない。認証失敗401、設定なし503、成功204。ローカルの模擬APIでキャッシュ命中、失効後の非表示、取得失敗からの復帰を確認した。
- 従来の一覧は更新日順。件数は1〜100。大量取得時は `/api/supabase/works?limit=20&before=0` から開始し、次の before に最後の id を使う。ID降順のページングは明示した場合のみ。モデルと画像は公開ビューを都度参照し、private, no-store を維持する。Next.js画像最適化やCDNの既存キャッシュ失効は別途必要。詳細ビューのモデル取得は隔離DBで集計とソートを含み、空データでは0.167ms。実件数で EXPLAIN ANALYZE を再取得するまでインデックス変更は見送る。
- 公開サイトの NEXT_PUBLIC_SITE_URL を正規のHTTPS URLに合わせる。サーバーログの portfolio.request_failed、contact.delivery_failed、Works lookup failed、Category lookup failed を集計対象にする。通知にはリクエスト本文、URL、IP、メールアドレスを入れない。外部監視先への転送は設定していない。
- frontend で `pnpm typecheck`、`pnpm lint`、`pnpm test:regression`、`pnpm build`、`node scripts/check-page-size.mjs`、`pnpm build-storybook` を使う。backend で `pnpm test:security` と `pnpm build`、desktop で `pnpm test` を実行。ローカルで54件、6件、3件が合格した。加えて `pnpm test:preview` で幅390pxの手動、1280pxのモーション軽減時の手動、1280pxの自動の3パターンが合格した。CIはフロントの型・Lint・回帰テスト・ビルド・容量検査を対象とする。

## 表示と転送量の実測

WSL 上の Chromium で、本番用にビルドした画面を開き、ローカルの模擬 API とリポジトリ内の RC Plane 2 を使用した。位置情報の提供、実際の問い合わせ送信は行っていない。幅320pxのフォームと、390×844・1280×720の8画面を確認した。

| 画面 | JS 390px（KiB） | JS 1280px（KiB） |
| --- | ---: | ---: |
| Home（動きを減らす設定） | 358 | 358 |
| About | 252 | 253 |
| Works | 296 | 296 |
| Contact | 315 | 315 |
| RC Plane 2 制作ノート | 252 | 252 |
| Symphony 制作ノート | 252 | 252 |
| RC Plane 2 体験 | 549 | 652 |
| 404 | 252 | 252 |

JSは画面ごとのリソース計測値。全画面で横方向のはみ出し0、機体APIの取得は3D詳細で各1回。Start のキーボード操作後に End へフォーカスが移り、矢印、Home、Escape、部位へのスキップを確認した。スキップ先の操作は画面最下部で有効になる。Next.js 16ではJSの集計対象が変わったため、継続検査の上限は共有ランタイムを含めて再設定した。旧上限では全9項目が超過する。既存の JS 増加を性能改善として評価しない。

| Home の単発測定 | マージ直後 | 3Dの自動開始時 | モバイルで手動開始 |
| --- | ---: | ---: | ---: |
| Lighthouse Performance | 62 | 60 | 99 |
| 転送バイト数 | 1,020,458 | 917,858 | 463,887 |
| フォント転送バイト数 | 194,636 | 45,104 | 45,104 |
| LCP | 0.93秒 | 2.56秒 | 0.92秒 |
| CLS | 0.0011 | 0 | 0 |

表は旧仕様の初期表示だけを比較したもの。計測時は幅767px以下、省通信、モーション軽減で3Dを手動開始していた。99点は操作前の単発値で、3D開始後の負荷を含まない。Robotoは可変のラテン文字版1本とし、日本語には端末フォントを使う。地形はDraco圧縮済み。

現在はスマホを含む全画面幅で、Homeを開くと3Dの読み込みが始まる。準備中はWorksと共通の読み込み画面を使う。3Dの初期化に失敗した場合だけ静止画と再読み込みボタンを表示する。モーション軽減時は自動描画を維持しながらアニメーションを抑える。

### 管理アプリから公開画面まで

- 使い捨てのPostgreSQL 17に専用のCAを使い、接続先の証明書を検証した。Strapiが初回起動で表を作成し、公開ビューとRLSを適用した。PostgREST 14.16に対する匿名取得は401。ローカルでAPIのパスを変換し、Next.jsからサービスロールで読み取った。
- Linux版Electronから管理者登録、作品の下書き保存、公開、非公開を操作した。各段階で検証スクリプトが公開通知APIを呼び、ビューの件数は0→1→0、作品取得APIと一覧ページは200のまま非表示→表示→非表示となった。実際のWebhookは未登録。セッションのない管理画面アクセスは400。非保存設定では接続ファイルが作られず、アプリ終了後の待ち受けも停止した。
- Windows版はインストーラーに格納したものと同じ展開済みアプリをWindows上で起動した。管理画面への接続、OS暗号化による保存、終了、再起動後の自動接続を確認した。使い捨ての認証情報のみ使用した。初回のLinux試行では一度だけ接続に失敗し、原因は未特定。以降は通常設定で再度起動し公開・非公開を確認できた。

### 実機での続き

1. iOS Safari と Android Chrome で省電力・動きを減らす設定を切り替え、Wi-Fiと低速回線、初回と再訪に分けて8画面を各3回以上測る。LCP、操作遅延、CLSと転送量の中央値を比べる。
2. Homeの扉と屋内、3Dの縦横切り替え、画面外・バックグラウンドからの復帰、静止中の発熱、5部位の選択、機体の取り直し回数を確認する。
3. Contactのメール誤入力後にキーボードを出したまま次の項目へ移り、確認、修正、入力値の保持を確認する。送信の遅延と部分失敗は自動テストで再現し、実メールは送らない。

フロントを再確認するには [プレビュー起動手順](../frontend/README.md) を参照。サンプル表示とDBを使った結合試験は別に実施した。
