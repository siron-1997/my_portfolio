# セキュリティ対策とローカル検証

> 以下は 5dc4ce2 時点の記録です。後続の依存更新、監査の残件、移行検証は [Issue別の検証記録](issue-follow-up.md) を参照してください。

対象は #2、#3、#4、#13〜#16。DBの変更は隔離環境でのみ検証した。接続済みのSupabaseには適用していない。SQLは自動マイグレーションの対象外に置いた。

## Phase 1　DBアクセス制御

専用のPostgreSQL 15以上で、Strapiがpostgres所有のpublicテーブルを使い、Next.jsサーバーがservice_roleで公開ビューを読む構成を想定する。匿名ブラウザはNext.js経由で作品を見る。別のクライアントが直接DBを利用する環境や、CMSが別ロールで接続する環境では、そのロールのアクセス要件を先に確認する。

1. DBバックアップとアクセス記録を保全し、復元可能な別環境でStrapi更新を先に試す。既存DBではビューによる列変更の制約（#1）を確認する。新規DBでの再起動成功だけでは既存データの移行を保証できない。
2. [check.sql](../supabase/queries/security/check.sql) でオブジェクト所有者、権限、ポリシー、既定権限を記録する。既存の3ビューの定義をリポジトリと比較する。Strapiの追加テーブルや独自ビューがある場合は範囲を再確認し、事前チェックを解除しない。
3. 適用対象を確定後、postgresロールで [apply.sql](../supabase/queries/security/apply.sql) をトランザクション全体で一度だけ実行する。旧権限とビューを専用の非公開スキーマに保存する。このスキーマをData APIに公開しない。エラー時はセッションでROLLBACKし、原因を解消する。
4. 同じ確認SQLでanonとauthenticatedの直接参照・更新権限が0件、対象の全表でRLSが有効であることを確認。既存ポリシーは消さない。3ビューは呼び出し元権限で評価し、関連する未公開カテゴリと操作項目を除外する。[SupabaseのRLS仕様](https://supabase.com/docs/guides/database/postgres/row-level-security)
5. ステージングで管理者による保存・公開・非公開化・画像とGLBアップロード、各ページの表示、匿名アクセス制限、CMS再起動を確認する。Next.jsの取得列と公開レスポンスを制限した。公開停止時は一覧・カテゴリの1時間キャッシュと画像配信側のキャッシュを失効させる。Storageのバケット・ポリシーと他サービスのロールはこのSQLの対象外。
6. 障害時は必要なサーバー権限だけの復旧を優先する。[rollback.sql](../supabase/queries/security/rollback.sql) は元の直接権限も戻すため、後続変更のない環境で保存内容を確認した場合だけ使用する。適用中に追加された表は復旧対象外。権限復旧後に専用スキーマは削除される。

postgresがpublicに作る新しい表と関連シーケンスの既定権限も制限した。新しいテーブルのRLSは作成時に別途有効化する。関数は新設していない。今後RPCを追加する場合は実行権限を明示し、公開前に再点検する。[既定権限の公式ガイド](https://supabase.com/docs/guides/database/hardening-data-api)

## Phase 2　Strapi設定

- 既定の待受は127.0.0.1。コンテナでHOSTを変える場合は外部公開範囲を制御する。PUBLIC_URLを実際のHTTPS URLにし、必要な場合だけCORS_ORIGINSにカンマ区切りで正確なオリジンを追加する。CSPは管理画面と指定したStorageの画像・メディアを許可する。[Strapiのミドルウェア](https://docs.strapi.io/cms/configurations/middlewares)
- [環境変数例](../backend/.env.example) に従い、新規の秘密値は個別に生成する。既存環境の暗号鍵や署名鍵は一括生成し直さない。APP_KEYSは異なる2本以上、各鍵は32文字以上。SUPABASE_KEYはサーバーのみで使う。管理画面用環境変数に含めない。
- 本番設定を読み込むビルドと起動には有効な設定が必要。CIのビルド用には実運用と別の使い捨て値を使う。PostgreSQLのTLSと証明書検証を必須にし、DATABASE_URL内のTLS上書きを拒否する。必要なCAはDATABASE_SSL_CAに指定。forceMigration=falseは破壊的なスキーマ同期を制限する設定であり、移行を全面停止しない。[StrapiのDB設定](https://docs.strapi.io/cms/configurations/database)
- REST上限を50、作品slugを2dまたは3dと単一の英数字・ハイフン・下線のキーに限定した。旧slug、既存APIのページ件数、既存Publicロールの設定を公開前に点検する。Storageパスはバケット、拡張子、相対階層などを検査し、パーセント記号を含む名前は許可しない。

## Phase 3　Supabase Auth

[config.toml](../supabase/config.toml) はローカル向け。公開サイトで一般会員登録を使っていない前提で登録を停止し、最小12文字に変更した。既存のStrapi管理者ログインとは別管理。ホスト環境はSite URLを本番HTTPSに設定し、必要なコールバックだけ許可する。ローカルのlocalhost値はそのまま本番へ反映しない。[URL設定](https://supabase.com/docs/guides/auth/redirect-urls)・[セッション仕様](https://supabase.com/docs/guides/auth/sessions)に従いローテーションと再利用猶予10秒は維持する。

## Phase 4　依存監査

Node.js 22.14.0、pnpm 10.32.1でバックエンドのロックファイルを監査。Strapi本体と公式プラグインを5.40.0から5.68.0へ更新した。axios、postcss、nanoid、source-map-jsは互換範囲で上書きし、親パッケージ更新時に不要になった指定を外す。

| pnpm audit | Critical | High | Moderate | Low | 合計 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 変更前 | 10 | 126 | 131 | 24 | 291 |
| Strapi更新後 | 0 | 11 | 19 | 1 | 31 |
| 最終ロックファイル | 0 | 4 | 13 | 1 | 18 |

当初3件のIssue本文の28個のGHSA IDは更新前に28個、更新後に0個一致。監査全体には以下が残る。件数は監査時点の値であり、外部からの到達性を示すものではない。

| 重要度 | パッケージ | 対象版 | 勧告 |
| --- | --- | --- | --- |
| moderate | react-router | 6.30.6 | [GHSA-wrjc-x8rr-h8h6](https://github.com/advisories/GHSA-wrjc-x8rr-h8h6) |
| moderate | react-router | 6.30.6 | [GHSA-337j-9hxr-rhxg](https://github.com/advisories/GHSA-337j-9hxr-rhxg) |
| high | zod | 3.25.76 | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) |
| moderate | @hono/node-server | 1.19.20 | [GHSA-rmxm-3fg6-px4f](https://github.com/advisories/GHSA-rmxm-3fg6-px4f) |
| moderate | minimatch | 10.2.6 | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) |
| moderate | glob | 13.0.7 | [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c) |
| moderate | react-router | 6.30.6 | [GHSA-7m2v-44vx-v55w](https://github.com/advisories/GHSA-7m2v-44vx-v55w) |
| moderate | minimatch | 10.2.6 | [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) |
| high | react-router | 6.30.6 | [GHSA-x8j4-g9rr-8j87](https://github.com/advisories/GHSA-x8j4-g9rr-8j87) |
| moderate | css-what | 6.2.2 | [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4) |
| moderate | css-what | 6.2.2 | [GHSA-2xp8-p559-r942](https://github.com/advisories/GHSA-2xp8-p559-r942) |
| moderate | css-what | 6.2.2 | [GHSA-9j36-46c5-8qff](https://github.com/advisories/GHSA-9j36-46c5-8qff) |
| low | koa | 2.16.4 | [GHSA-hmmp-q352-cg4j](https://github.com/advisories/GHSA-hmmp-q352-cg4j) |
| high | domutils | 2.8.0 | [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf) |
| moderate | domutils | 2.8.0 | [GHSA-f3vc-4w2g-4762](https://github.com/advisories/GHSA-f3vc-4w2g-4762) |
| moderate | domutils | 2.8.0 | [GHSA-5pwf-qwq7-cwxj](https://github.com/advisories/GHSA-5pwf-qwq7-cwxj) |
| moderate | domutils | 2.8.0 | [GHSA-pvqx-4ghw-x6gp](https://github.com/advisories/GHSA-pvqx-4ghw-x6gp) |
| high | domutils | 2.8.0 | [GHSA-67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr) |

HighはReact Router、koa-body配下のZod、管理画面のビルド依存にあるdomutilsの2件。Strapiのpeer依存はreact-router-dom 6系。互換性のある親依存の更新・バックポートを確認し、メジャー変更は別環境で管理画面とリクエスト処理を再検証する。date-fnsとcodemirrorのpeer警告も残る。

## Phase 5　再検証

- backendで `pnpm install --frozen-lockfile`、`pnpm test:security`、`pnpm build`、`pnpm audit` を行う。今回は隔離コピーでインストール時スクリプトを無効化。設定テスト3件と管理画面ビルド成功。監査の未解決分は上表の通り。
- [DB回帰テスト](../supabase/tests/permissions.mjs) はsupabaseディレクトリを隔離コピーし、親に @electric-sql/pglite 0.6.4 を用意して `node supabase/tests/permissions.mjs` で実行。権限拒否、下書き、非公開化、障害時の中止、二重適用防止、既定権限と復旧を確認。
- Windows上の一時PostgreSQL 15.20とStrapiの新規構成でも適用・再起動・復旧に成功。49表すべてRLS有効、匿名の直接参照権限0件。CMSのヘルスチェック204、匿名の作品一覧403、CSPヘッダーあり。ローカルのDBは検証後に停止。
- frontendで `pnpm exec vitest run --config vitest.camera.config.ts` と `pnpm build`。46件合格。ローカルデータでHome・Works・3D詳細・API計8経路が200。画像とGLBのレスポンスも確認。
- 本番の実データ、管理者の実ログイン、実際のStorageへのアップロード、本番の証明書・リダイレクト、過去の漏えいの有無は未検証。
