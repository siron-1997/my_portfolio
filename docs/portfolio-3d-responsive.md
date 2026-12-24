# ポートフォリオ改修記録

対象ブランチは `feature/portfolio-3d-responsive`、比較元は [main の 32ce5b4](https://github.com/siron-1997/my_portfolio/commit/32ce5b4c20a0f82df16e0b7d93b9691ffee2a8e8)。RC Plane 2 の操作改善から全ページの端末別レイアウト検証までをまとめた。変更はフロントエンド内で完結し、データベースの移行は不要。

## 最初に確認する画面

1. `/works` で RC Plane 2 を開く。Introduction までスクロールし、Start を押しても機体が引かないことを確認する。
2. 機体をドラッグし、画面の縦横を切り替える。Home キーで初期視点に戻し、End ボタンで操作を終了する。
3. Controls までスクロールする。フッターがすべて見えると5部位を選択できる。各部位を切り替え、少し上へ戻すと操作が無効になる。
4. 制作ノートから Symphony の記事を開き、トップの体験へ移動する。作品の仕組みを読む経路と、実際に操作する経路の両方を確認できる。

## RC Plane 2 のカメラと操作

| 以前の問題 | 変更後の動作 |
| --- | --- |
| 画面比率やリサイズによって機体が見切れる | GLB 内のカメラから構図と角度を取得し、HTML に確保した表示領域に機体の境界ボックスが収まる位置を計算する。画面ごとの手動オフセットを廃止した。 |
| Start 時の引きや操作中の視点のずれ | Start 時の位置と回転中心を記録する。通常の回転中は距離を維持し、画面寸法の変更時だけ現在の角度で再配置する。 |
| 急なスクロールで演出が遅れ、部位を切り替えると機体が画面外に出る | ページ全体のスクロール位置から進行度を求め、0.3秒の追従設定を維持した。部位間は機体を回り込む経路で移動し、切り替え中の毎フレームの位置補正を避けた。 |
| Controls がフッターに重なり、途中でも操作できる | フッターの実測高を反映し、最後までスクロールした位置を演出の終点にした。途中のコマンドはグレー表示で無効にした。 |
| 横向き端末で機体と説明・ボタンが重なる | 低い横画面では左右に分割する。モバイルの説明欄は最長の説明に合わせ、部位変更で機体の枠が動かないようにした。 |

### 実装を追うときの入口

- [カメラの選択](../frontend/utils/world/work/getCameraParams.ts) は画面幅に応じた GLB のカメラを読み、Controls の番号とアニメーション名を対応付ける。
- [レイアウト](../frontend/styles/workThreeD.module.css) の `data-frame` が Portal、Introduction、Controls の機体領域。余白を変える場合はここから調整する。[領域計測](../frontend/hooks/useCameraFrames.ts) が各セクションの基準位置に変換する。開発時はデバッグ枠で確認できる。
- [投影と移動経路](../frontend/utils/world/work/framing.ts)、[スクロールと操作の制御](../frontend/animations/workWorld.ts)、[カメラ本体](../frontend/components/works/workThreeD/World/modules/CustomCamera.tsx) に処理を分けた。

## ページ別の変更

| 対象 | 変更内容 |
| --- | --- |
| 共通 | PC ナビゲーションの切り替えを幅1024pxに統一。狭い画面の左右余白、短いページのフッター位置、メニューの配色を調整した。 |
| Home | 肩書きと作品へのリンクを横向きでもヘッダー下に配置。位置情報や天気の応答を待たずに体験を開始でき、3D演出をスキップできる。 |
| Home・Works | カード幅と列数を調整し、画像の比率を4対3に統一。画像がない場合もタイトルから移動できる。絞り込みの解除ボタンとタグの重なりを解消し、該当作品がない場合の案内を追加した。Works 配下の全画面ローダーを外した。 |
| About | 自己紹介を更新し、タッチ端末でもスキル名と経験年数が読めるようにした。タブレットではスキルを2列に配置する。 |
| Contact | 入力エラーが複数行になっても次の項目に重ならないようにし、確認画面の枠を内容に合わせた。 |
| 制作ノート | [RC Plane 2 と Symphony の共通記事](../frontend/components/works/ProjectNotes.tsx) を追加。`/works/rc-plane-2` と `/works/symphony` を相互にリンクした。1列表示では画像を中央に寄せ、幅820pxで左右の余白を各38pxにした。 |
| 未公開ページ | 2D作品の仮ページを削除。[日本語の404画面](../frontend/app/not-found.tsx) に作品一覧とホームへのリンクを追加した。 |
| 最終回帰検証 | PCで先頭ボタンが著作権表記を覆う問題を検出。共通ヘッダーへ移動し、メニュー表示中は隠すようにした。メニューはEnterとSpaceで開ける。 |

## データ・配信・保守

- [作品データ整形](../frontend/services/portfolio.ts) で RC Plane 2 の仮テキストを補完し、CMS に本稿がある場合はそちらを優先する。Symphony が一覧にない場合はカードを追加する。
- [モデル配信API](../frontend/app/api/supabase/model/%5Bkey%5D/route.ts) で保存先のパス、GLBの識別子、バージョン、ファイル長を検査する。[3D表示のエラー画面](../frontend/components/common/SceneBoundary.tsx) から再読み込みや作品一覧への移動ができる。
- [描画設定](../frontend/hooks/useSceneQuality.ts) で小型画面・タッチ端末の描画解像度を抑え、非表示タブの更新を停止する。Storybook の必須引数も更新した。
- 共有画像を [`/og`](../frontend/app/og/route.tsx) で生成する。公開時は [環境変数の例](../frontend/.env.example) にある `NEXT_PUBLIC_SITE_URL` を公開サイトのルートURLに設定し、共有画像の参照先を確認する。未設定時は Vercel の本番ドメインやベースURLを参照する。

## 検証記録

依存関係と環境変数を用意したうえで、`frontend` から実行する。

```sh
pnpm exec vitest run --config vitest.camera.config.ts
pnpm build
```

| 検証 | ローカルでの結果 |
| --- | --- |
| [自動テスト](../frontend/tests) | カメラ、モデル配信、作品データの3ファイル、計28件が成功。本番ビルドも成功。 |
| レイアウト | Home、About、Works、Contact、制作ノート2本、RC Plane 2、404の8ページを各24サイズで確認。計192条件で本文の横はみ出し、ヘッダー内のボタンとリンクの重なり、メニュー位置、末尾のフッター位置に異常なし。 |
| 個別操作 | 幅1023・1024・1025pxでのページ移動、幅320pxでのContactのエラー表示・内容確認・修正、3Dの5部位切り替え、画面回転相当のリサイズを確認した。 |
| HTTP応答 | 未公開の2D作品と存在しないURLは404かつnoindex。制作ノート2本、Works、Homeは200。 |

基本サイズは320×568、360×800、390×844、568×320、844×390、768×1024、820×1180、1024×768、1280×720、1440×900、1920×1080。追加で高さ1024pxでは幅767・769・850・851px、高さ800pxでは幅1023・1025・1279・1281・1535・1536・1537・1919・1921pxを確認した。

**検証の限界**　上記はローカルの作品データと検証用モデルを使ったブラウザ検証。192条件は共通レイアウトの計測件数で、個別操作は代表サイズで確認した。公開環境のGLB、外部サービスとの本番連携、メールの実送信、実機Safari・Chromeでのアドレスバー伸縮・文字拡大・ソフトウェアキーボード表示は別途確認が必要。

## 関連Issue

調査経緯をたどるための参照先。各Issueの全項目が完了したことを示す一覧ではない。

- RC Plane 2 のカメラ・操作と作品説明　[#20](https://github.com/siron-1997/my_portfolio/issues/20)、[#21](https://github.com/siron-1997/my_portfolio/issues/21)、[#22](https://github.com/siron-1997/my_portfolio/issues/22)、[#23](https://github.com/siron-1997/my_portfolio/issues/23)、[#24](https://github.com/siron-1997/my_portfolio/issues/24)、[#25](https://github.com/siron-1997/my_portfolio/issues/25)、[#26](https://github.com/siron-1997/my_portfolio/issues/26)
- 初期表示・配信・作品紹介・操作性　[#27](https://github.com/siron-1997/my_portfolio/issues/27)、[#28](https://github.com/siron-1997/my_portfolio/issues/28)、[#29](https://github.com/siron-1997/my_portfolio/issues/29)、[#30](https://github.com/siron-1997/my_portfolio/issues/30)、[#31](https://github.com/siron-1997/my_portfolio/issues/31)、[#32](https://github.com/siron-1997/my_portfolio/issues/32)、[#33](https://github.com/siron-1997/my_portfolio/issues/33)、[#34](https://github.com/siron-1997/my_portfolio/issues/34)
- 共通レイアウトと各ページの端末対応　[#36](https://github.com/siron-1997/my_portfolio/issues/36)、[#37](https://github.com/siron-1997/my_portfolio/issues/37)、[#38](https://github.com/siron-1997/my_portfolio/issues/38)、[#39](https://github.com/siron-1997/my_portfolio/issues/39)、[#40](https://github.com/siron-1997/my_portfolio/issues/40)、[#41](https://github.com/siron-1997/my_portfolio/issues/41)、[#42](https://github.com/siron-1997/my_portfolio/issues/42)、[#43](https://github.com/siron-1997/my_portfolio/issues/43)
