# Portfolio Editor（試作）

Windows と macOS 向けの管理用クライアントです。Strapiを端末内で起動し、既存のSupabase PostgreSQLとStorageへ接続します。実データを書き換えられるため、初回は専用の検証プロジェクトを使ってください。

## 管理者による準備

1. 対象OSで backend の .nvmrc に合わせ、pnpm 10.32.1 で `pnpm install --frozen-lockfile` と `pnpm build` を実行します。ビルドには検証用の独立した設定を使用します。[設定例](../backend/.env.example)を参照してください。
2. desktop で Node 22.23.5 を使い、`pnpm install --frozen-lockfile`、`pnpm test`、`pnpm prepare:cms`、`pnpm start` の順で実行します。runtime は生成物です。古い内容は dist/previous-* に退避されます。
3. Windows では `pnpm dist:win`、macOS では `pnpm dist:mac` を使います。対象OSごとに依存を再構築してください。自動公開は無効です。配布前に署名、macOSの公証、インストールと終了後のプロセス停止を実機で検証してください。

## 初回設定

設定欄に管理者が用意した下記の名前の値を1行ずつ、名前と値を等号で区切って貼り付けます。既存Strapiの暗号鍵や署名鍵には同じ値を使ってください。

- DATABASE_URL（ユーザー名・パスワード入りの PostgreSQL URL。パスワードの記号はURLエンコードし、クエリパラメーターを付けません）
- SUPABASE_URL、SUPABASE_KEY、SUPABASE_BUCKET、必要に応じて SUPABASE_DIRECTORY
- APP_KEYS、API_TOKEN_SALT、ADMIN_JWT_SECRET、TRANSFER_TOKEN_SALT、JWT_SECRET、ENCRYPTION_KEY

「接続して管理画面を開く」を押し、Strapiの管理者としてログインします。初回管理者の作成はDB管理者が完了させてください。初期状態では接続設定を保存しません。「この端末に接続情報を暗号化して保存する」を選ぶと次回からOSの暗号化機能で保存した connection.bin を使用します。設定変更はアプリを閉じ、アプリのユーザーデータフォルダーにある connection.bin を退避してから再起動します。

## 運用上の制限

- 127.0.0.1 のポート17836を使い、起動ごとに生成したセッション値を管理ウィンドウからのローカル通信にだけ付与します。PostgreSQLのTLS証明書検証は有効です。専用のCAが必要な場合は DATABASE_SSL_CA_PEM にPEM形式のCA証明書1枚を、改行を含めて二重引用符で囲んで指定します。秘密鍵やファイルパスは貼り付けないでください。
- 設定画面だけにIPCを公開しています。保存時の暗号化には [Electron safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage) を使います。端末を管理できる人からDB権限を隔離する仕組みはありません。外部協力者に管理用秘密鍵を配布しないでください。共同編集には権限を制限できる管理サーバーの利用を優先してください。
- [Windows・Linux版の検証記録](../docs/issue-follow-up.md)を参照してください。ローカルの dist/validation にある Windows セットアップと Apple Silicon 用 .app は未署名の検証用です。Windows は展開版のみ、Mac は構成と実行形式のみ確認しています。任意の自動更新機能は含みません。
