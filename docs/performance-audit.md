# ポートフォリオ全体のパフォーマンス調査

> Next.js 16 と可変フォントに変更した後の数値は [新しい計測記録](issue-follow-up.md) を参照してください。

## Phase 1〜5 実装結果

以下は実装後の記録。後半の調査結果・試作A/Bは比較用に残した。

| Issue | 変更と確認事項 |
| --- | --- |
| [#50](https://github.com/siron-1997/my_portfolio/issues/50) | 番号マーカーを直接import。Contactだけ自動先読みを停止。非3D画面でThree.jsの取得なし |
| [#51](https://github.com/siron-1997/my_portfolio/issues/51) | サーバー専用処理をAPIとページで共有し、Worksの2取得を並列化。ページの一覧とカテゴリは成功時だけ1時間キャッシュ。詳細・ファイルは都度取得。指定したlimitは1〜100に制限し、省略時は従来通り全件 |
| [#52](https://github.com/siron-1997/my_portfolio/issues/52) | 機体を詳細画面で早期取得。開発用Levaと被写界深度を分離。両画面幅で機体取得1件、390pxでN8AO取得なし |
| [#53](https://github.com/siron-1997/my_portfolio/issues/53) | 本番で機体の静止時に必要時描画。カメラ移動と姿勢リセット時に描画を要求。操作・Controls中は連続描画を維持。スクロールとサイズ更新をフレーム単位に整理。非表示中は天気の定期取得を停止 |
| [#54](https://github.com/siron-1997/my_portfolio/issues/54) | 画像候補をプロフィール枠・カード数に合わせ、Robotoの一括先読みを解除。日本語は端末の書体を利用。問い合わせは実送信せず、成功・部分失敗・最初の送信失敗をモックで確認 |

### ブラウザでのJS読込量

後述の調査と同じ方法で、計測用コピーにて各画面を直接開いた。単位はKiB。計測後にMUIテーマの二重生成を解消し、計測コードを除いて本番ビルドした。

| ページ | 変更前 | 1280×720 | 390×844 |
| --- | ---: | ---: | ---: |
| Home | 584 | 540 | 540 |
| About | 379 | 215 | 216 |
| Works | 423 | 260 | 260 |
| Contact | 378 | 278 | 278 |
| RC Plane 2 制作ノート | 379 | 215 | 215 |
| Symphony 制作ノート | 379 | 215 | 215 |
| RC Plane 2 体験 | 720 | 595 | 506 |
| 404 | 378 | 215 | 215 |

ローカルGETの初回を除く5回の中央値はHome 17.0 ms、Works 18.4 ms、機体詳細21.0 ms。初回のHomeは148.8 ms。キャッシュや起動条件の影響を受ける。作品一覧・詳細の応答にStorageパスやmodel_urlが含まれないことを確認した。

### 継続確認

- frontendで本番ビルド後に `node scripts/check-page-size.mjs` を実行。共通JSと各ページのJSを重複排除してgzip容量を検査する。上限は今回の値に余裕を持たせた暫定値。遅延読込分はブラウザで別途測定する。
- `vitest run --config vitest.camera.config.ts` で8ファイル45件に合格。縦画面で機体の初期表示と最下部の5つの部位マーカーを確認。
- 実機でのGPU負荷・電池消費、低速回線でのContact入力開始、本番DBの実行計画、公開変更の即時反映は未検証。一覧は更新が次回再検証まで遅れる。日本語の字形は端末によって異なる。メールの送信順、Storageの非公開設定、Homeの影と川の品質は維持した。

## 実装前の調査と試作

対象は `feature/portfolio-3d-responsive` の `a6bdd51` に Home・RC Plane 2 の描画改善を加えた作業ツリー。比較用の変更は別コピーで検証した。

**最初に取り組むのは、3D表示のない画面からThree.jsを外すこと。** これだけで対象6ページの読み込みが各約100 KiB減った。さらにContactの自動先読みを抑えると、WorksではJSが423 KiBから259 KiBへ約39%減った。画角、影、川の表現、モデルの解像度を変えずに得られる改善である。

## 1. どのページが何を読み込むか

単位はKiB。合計にはHTML、CSS、JS、画像、フォント、3D素材、画面遷移用の先読みを含む。JS各列はPC幅での観測値。現状のJS量はスマートフォン幅でも各ページで同じだった。

| ページ | 現状合計 PC | 現状合計 縦画面 | 現状JS | A 依存分離後のJS | B 追加対策後のJS |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home | 1,031 | 1,026 | 584 | 582 | 540 |
| About | 652 | 645 | 379 | 279 | 216 |
| Works | 658 | 657 | 423 | 323 | 259 |
| Contact | 590 | 590 | 378 | 278 | 278 |
| RC Plane 2 制作ノート | 600 | 597 | 379 | 279 | — |
| Symphony 制作ノート | 596 | 596 | 379 | 279 | 215 |
| RC Plane 2 体験 | 2,372 | 2,309 | 720 | 721 | 658 |
| 404 | 593 | 593 | 378 | 278 | — |

- **A** では番号マーカーの共通再エクスポートをやめ、使う場所から直接読み込んだ。Three.js本体のチャンクはHomeと3D体験だけに残った。3D体験のJSはこの段階で約1.6 KiB増えた。
- **B** ではAに加え、Contactの自動先読みを無効化し、機体の取得を早めた。縦画面でもWorks 259、About 215、Symphony制作ノート215、3D体験658 KiBを確認。表の「—」は未測定。Bの計測時は3D体験にフレーム記録用コードも追加した。配布用の試作差分からは計測コードを除いた。
- 表の数値はページを直接開いて約4秒後に、同一オリジンのURLごとに集計した応答本体のサイズ。キャッシュからの読み出しも含む。初回訪問で回線を流れたバイト数、表示完了時間、複数ページを巡回した合計には換算できない。

## 2. 採用を優先する変更

### ① 共通レイアウトから3D作品のコードを分離する

[Header](../frontend/components/layout/Header.tsx) などが使う [共通部品の一覧](../frontend/components/common/index.ts) が、[NumberedCircled](../frontend/components/common/NumberedCircled.tsx) を経由して [3Dカメラ用のアニメーション](../frontend/animations/workWorld.ts) とThree.jsを読み込む。現状では8ページ×2画面すべてで `three.core.js` 単体の約98 KiBを確認した。

利用元は [Navigations](../frontend/components/works/workThreeD/World/modules/CustomModel/Navigations.tsx) のみ。Aの変更は2ファイルで済む。ビルド成果物でも共通レイアウトのJSはgzip換算286 → 156 KiB。先読み分を含む表とは集計範囲が違うため、削減量は合算しない。今後は制作ノート・404でThree.jsが取得されないことを継続確認する。

### ② Contactの先読みを訪問意図に合わせる

[共通ナビゲーション](../frontend/components/layout/Navigation.tsx) が閉じたドロワーにも存在し、Contact以外の全14条件で `/contact` の先読みとフォーム関連のJSを確認した。Bではこのリンクだけに `prefetch={false}` を指定。通常ページでAからさらに約63〜64 KiB減った。Homeは天気取得でもHTTPクライアントを使うため、減少幅は約42 KiBだった。

初めてContactを開くときに取得が後ろへ移る。採用時にはクリックから入力可能になるまでを低速回線でも比較する。必要ならフォーカス・ホバー・メニュー展開時に先読みする。Worksや作品詳細への先読みは維持する。

### ③ RC Plane 2 の機体を部屋と並行して読み込む

[Room](../frontend/components/works/workThreeD/World/modules/Room.tsx) はモジュール評価時に取得を始める。機体は [Model](../frontend/components/works/workThreeD/World/modules/CustomModel/Model.tsx) の描画時に取得が始まり、その上位の [Experience](../frontend/components/works/workThreeD/World/Experience.tsx) では環境マップも読み込む。Bでは [World](../frontend/components/works/workThreeD/World/World.tsx) のマウント時に、Modelと同じURL・Draco設定で `useGLTF.preload` を呼んだ。

| 部屋のリクエスト開始から機体のリクエスト開始まで | PC 1回目 | PC 2回目 | 縦画面 |
| --- | ---: | ---: | ---: |
| 現状 | 1,010 ms | 1,039 ms | 1,029 ms |
| B | 8 ms | 176 ms | 8 ms |

Bで機体のリクエストは各回1件。Works一覧からの機体取得は0件。試験用GLBは1,277 KiBで、容量は同じ。ブラウザのスケジューリングにも左右される。約1秒の差の原因や、見えるまでの短縮量は未確定。採用時は機体が正しい画角で初めて描画された時刻と、Controlsが操作できる時刻を別々に測る。

## 3. 次に検証する候補

### 優先度 高 ｜ 作品データの取得

[Home](../frontend/app/page.tsx) と [Works](../frontend/app/%28pages%29/works/page.tsx) は1時間の再生成を設定しているが、[作品取得処理](../frontend/services/works.ts) は自サイトのAPIを `no-store` で毎回呼ぶ。[3D詳細](../frontend/app/%28pages%29/works/3d/%5Bslug%5D/page.tsx) も同様で、3ページとも本番ビルドで動的ルートになった。Worksでは独立した一覧とカテゴリを順番に待つ。

| ローカルでのGET | 中央値 | ローカルでのGET | 中央値 |
| --- | ---: | --- | ---: |
| Home | 20.7 ms | 作品一覧API | 6.3 ms |
| Works | 31.2 ms | カテゴリAPI | 5.0 ms |
| 3D詳細ページ | 25.3 ms | 作品詳細API | 4.1 ms |
| 機体GLB API | 16.4 ms | 元画像API | 13.7 ms |

1. まずWorksの2取得を `Promise.all` で並行化する。次にサーバー専用関数をページとAPIで共有し、サーバーから自サイトへのHTTP往復を省く。クライアントへ秘密鍵やStorageのURLを渡さない。
2. 正常に取得した公開データだけに有効期限と更新時の無効化を適用する。失敗を空配列に変換した結果を1時間保存すると、作品が消えたように見える。公開、更新、非公開、API停止後の復旧をテストする。
3. [モデルAPI](../frontend/app/api/supabase/model/%5Bkey%5D/route.ts) は [詳細ビュー](../supabase/migrations/20260326_fix_work_detail_view_controls_null.sql) を再度参照する。結合と操作項目の集計のコストを、本番相当データの実行計画で確認する。遅い場合は公開済み作品に限った軽い参照経路を用意する。
4. モデルと[画像API](../frontend/app/api/supabase/image/%5B...slug%5D/route.ts) はStorageのダウンロード後にBlobを返し、`private, no-store` を指定している。再訪時の負荷を計測し、公開条件が許す場合のみ版情報と条件付き再検証を検討する。非公開化の反映、パス検証、破損GLBの拒否は維持する。

### 優先度 高 ｜ 3D体験のJSと待機中の負荷

- **不要な処理の分離**　[Experience](../frontend/components/works/workThreeD/World/Experience.tsx) では被写界深度を幅768px以上などの条件で表示するが、390pxでもN8AO単体約65 KiB、postprocessing本体約21 KiBのJSを取得した。Levaのパネルは本番で非表示でも4か所の `useControls` は実行される。[Homeの開発用コード](../frontend/components/home/World/debug.ts) と同様に本番から除外し、被写界深度は必要なときだけ読み込む。各チャンクの容量は削減保証値ではない。
- **静止時の描画**　タブ表示中は3D体験のCanvasが常に更新される。Modelは操作前から毎フレームMixerを更新する。静止した冒頭10秒間のフレーム数・CPU・GPU使用率を取り、静止時だけ必要に応じた描画に切り替える。スクロール後の0.3秒の追従、ドラッグ後の慣性、部位切替、ループ再生、リサイズ、タブ復帰で確実に再描画する。
- **高速スクロール・回転**　[カメラ制御](../frontend/animations/workWorld.ts) はスクロールのたびに高さを読み、アニメーションを停止・再作成する。[画面サイズ取得](../frontend/hooks/useWindowSize.ts) も利用箇所ごとにresizeを監視する。フレーム内の処理重複を測り、必要な場合は寸法の再取得と更新を1描画につき1回にまとめる。初期カメラの固定、最下部での操作解禁、フッターとの間隔を維持する。

### 優先度 中 ｜ 全ページのフォント・画像とHome

| 対象 | 観測と判断 | 対応候補 |
| --- | --- | --- |
| フォント | Roboto 3ウェイトで約189 KiB。縦画面の3D体験は2ウェイト。Noto Sans JPの2ファイルは計約4.43 MiBだが16条件とも取得なし | [layout](../frontend/app/layout.tsx) の `.className`、[テーマ](../frontend/contexts/ThemeProviderWrapper.tsx) の `.variable`、[CSS](../frontend/styles/globals.css) の変数指定を整理。実際の書体を確認し、日本語は必要な字形を分割してから有効化。Robotoはウェイトごとの利用と先読みを調整 |
| About | [プロフィール画像](../frontend/components/about/ProfileImage.tsx) は `sizes` の1024px以下の分岐が768px以下を覆い、PCでは上限450pxの枠に3840px候補を要求。実際の応答は約30 KiB | CSS幅に合わせて分岐順と最大値を修正。品質100とぼかし用画像を比較。通信量に加えデコード負荷を測る |
| Works・制作ノート | [Card](../frontend/components/common/Card.tsx) の31vw指定は、作品2件で実幅520pxになる配置に合わない。制作ノートの画像は元の約1,097 KiBから配信時には約5 KiBへ最適化済み | 1〜3列の実幅に合わせる。元画像のサイズをそのまま配信削減量として扱わない |
| Home | 地形121 KiB、扉7 KiB、DracoのWASM 87 KiB。[World](../frontend/components/home/World/World.tsx) は非表示時に停止し、終点で必要時描画に切り替わる。スキップリンクから作品へ移動しても3D読み込みは始まる | 初めから作品へ移動する場合の初期化延期を検証。通常の演出は維持。[前回の描画測定](./phase5-rendering.md) は最大72 Draw Calls。木の影、川の向き、地面、雨を確認してから画質変更を判断 |
| 天気 | 既定の空で開始する。クライアントは8秒で中断する一方、[位置取得](../frontend/hooks/useGeolocation.ts) と[天気APIの上流通信](../frontend/app/api/getCurrentWeather/route.ts) は待ち時間の上限が未指定 | 上流タイムアウト、非表示中の定期取得停止、復帰時の更新間隔を検証。天気の応答を初期描画の条件にしない |

### 件数増加時・送信時の確認

- [作品一覧API](../frontend/app/api/supabase/works/route.ts) は件数未指定で全件を取得する。`limit` の0や数値化できない値も真偽判定をすり抜ける。正の整数と上限を検証し、作品が増えたら安定した並び順のページングと、[カードごとのアニメーション](../frontend/animations/works.ts) の遅延初期化を比較する。
- [問い合わせAPI](../frontend/app/api/contact/route.ts) は自動返信と管理者通知を順に待つ。実送信はしていない。送信時間と片方のみ失敗した場合の再送をテストし、重複を防げるようにしてから非同期化を判断する。

## 4. 推奨する実施順と合格条件

| Phase | 作業 | 確認ポイント |
| --- | --- | --- |
| 1 | 共通依存を分離し、Contactの先読みを調整 | 3D以外の6ページでThree.js取得0件。Contactの初回操作性とフォーム検証を確認 |
| 2 | 作品一覧・カテゴリ並行化、内部HTTPとキャッシュ方針の整理 | 取得失敗後に復旧し、公開変更が反映される。本番相当環境で応答時間とDB呼び出し数を比較 |
| 3 | 機体の早期取得、Leva・描画効果を分離 | 一覧でGLB取得0件、詳細で機体1件。最初の120フレームの画角、縦横切替、読込失敗時の案内を確認 |
| 4 | 静止中の描画・スクロール処理・天気更新を調整 | 実機で待機中の負荷が下がり、操作時のフレーム間隔の95パーセンタイルが悪化しない。木の影と機体の操作を確認 |
| 5 | フォント・画像の調整、継続計測 | キャッシュ有無を分け、低速回線で主要内容の表示時間、操作応答、レイアウトのずれを比較。ページ別のJS増加も監視 |

## 5. 測定条件と限界

- Windows上の隔離コピーでNext.js 15.5.14を本番ビルドしてローカル起動。ビューポートは1280×720と390×844。直アクセスは各条件原則1回。3D体験はPCで再測定。実機の発熱・消費電力・実回線の遅延は対象外。
- ブラウザのNavigation TimingとResource Timingから `encodedBodySize` を集計。同じURLは1回だけ数えた。機体リクエスト回数は重複除外前に別集計。JSに遅延チャンク、先読み、DracoのJSラッパーを含む。共通レイアウトはビルドの `app-build-manifest.json` の `/layout` にあるJSを個別にgzip圧縮して合計した。
- 現状でHome → Works → 3D体験を連続操作すると、クリックからURL変更の検出までは順に60 ms、116 msの1試行。3D体験の直接表示では約241〜354 msの長いメインスレッド処理も観測した。URL変更後の機体表示や操作可能時刻は別途計測が必要。LCP・INP・CLSの本番評価は行っていない。
- APIはローカルのSupabase代替環境とテスト用RC Plane 2を使用。各URLを6回取得し、初回を除く5回の本文受信完了までの中央値を記載した。外部サービスや本番DBの応答時間は含まない。Strapi管理画面は対象外。
- 試作範囲は①〜③。計測のためのコードを除いた別コピーで本番ビルド、変更対象のESLint、既存テスト6ファイル34件に合格。試作差分は現状の作業ツリーに対して `git apply --check` で確認した。
