# RC Plane の灯火とカメラ

[Web用 GLB](../frontend/public/test/models/rc_plane.glb) に、機体、既存の可動部アニメーション32本、灯火のアニメーション `FlightLights`、7台のカメラを格納する。Webの作品キーは `rc_plane` のまま。

## 表示と動作

- 操縦席から見た左翼に赤、右翼に緑、尾部に白の航法灯が点く。Blenderの機首は −Y、Webでは +Z。左翼は両方で +X。旧メッシュ名の L/R は正面視のため、制御は各ライトの `flightLamp.lens` で対応付ける。
- Controls の「① ナビゲーションライト」にカメラが到着すると、両翼の白いストロボと背面の赤いビーコンが周期の先頭から点滅する。他の部位、カメラ移動中、Portal、Introduction の自由回転中は常時点灯する。OSで動きを減らす設定が有効な場合も常時点灯する。
- 翼端灯は正面からそれぞれ110度、尾灯は後方を中心に左右70度。正面で赤と緑、真後ろで白が見える。ランディングギア視点の移動が終わると主翼付け根の白い着陸灯2灯が点く。
- 30 fps のフレーム 0〜89 を繰り返す。ストロボは 0・30・60 の各1フレーム。ビーコンは 5〜9 と 50〜54 で、各区間の先頭と末尾が50%。フレーム90は次の周期の先頭。

## カメラを編集する

| 用途 | オブジェクト名 |
| --- | --- |
| 表紙 | `Cam_Portal` |
| 紹介 | `Cam_Introduction` |
| 航法灯 | `Cam_Controls_0_NavigationLight` |
| エルロン | `Cam_Controls_1_Aileron` |
| 着陸装置 | `Cam_Controls_2_LandingGear` |
| エレベーター | `Cam_Controls_3_HorizontalStabilizer` |
| ラダー | `Cam_Controls_4_VerticalStabilizer` |

各視点を1台のカメラで編集する。Controls の番号は0からの連番で、既存の `IS_Sec3_番号_部位` の番号および CMS の `animation_name` と対応させる。カメラの回転を編集すると全画面サイズに反映される。WebではHTMLの `data-frame` の領域、画面比率、床を除いた機体の形状からカメラ位置を決める。部位切り替え中の再フィットは行わない。開発モードでは水色の点線が表示枠。

## Blender 5.1 での編集と再出力

1. 作業用 .blend を開き、レンダー表示にする。オブジェクト `FlightLights` を選択し、ドープシートで `Beacon` と `Strobe` を定数補間で編集する。プレビュー範囲は 0〜89。90の値は0と同じにする。`Landing` は0が消灯、1が点灯。Webでの着陸灯の点灯条件は部位選択に連動する。
2. 初回に元の RC_Plane3.blend から作業用ファイルを作り直す場合のみ [prepare.py](../tools/rc_plane/prepare.py) を使う。出力先は未使用の .blend を指定する。元ファイルの参照テクスチャを読み込める環境で実行する。作業用ファイルにはテクスチャを埋め込み済み。
3. [export.py](../tools/rc_plane/export.py) は作業用ファイルのカメラと灯火を、更新前のGLBに組み込む。ベースの機体メッシュ、テクスチャ、Draco圧縮と可動部アニメーションを保持するため、機体形状や可動部を再出力する処理は含めていない。旧GLBはコミット `5dc4ce2` の `frontend/public/test/models/rc_plane.glb` を使用する。

リポジトリのルートでの実行例。以下は未使用の作業用ディレクトリを想定する。

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.1\blender.exe'
$work = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))
git archive -o "$work/base.zip" 5dc4ce2 frontend/public/test/models/rc_plane.glb
Expand-Archive -LiteralPath "$work/base.zip" -DestinationPath $work
# 初回の作業用ファイル生成
& $blender -b --factory-startup --disable-autoexec 'path\to\RC_Plane3.blend' --python-exit-code 1 -P tools/rc_plane/prepare.py -- "$work/RC_Plane3.blend"
# 再出力時は次の入力に編集した .blend を指定
& $blender -b --factory-startup --disable-autoexec "$work/RC_Plane3.blend" --python-exit-code 1 -P tools/rc_plane/export.py -- "$work/frontend/public/test/models/rc_plane.glb" "$work/rc_plane.glb"
```

4. 出力を確認し、ローカルの `frontend/public/test/models/rc_plane.glb` を差し替える。frontend で `pnpm exec vitest run --config vitest.camera.config.ts` を実行する。GLB の `KHR_animation_pointer` 用チャンネルと、Web用の `extras.flightLights` のサンプルは同じキーから作成される。一般のビューアでは拡張の対応状況により点滅しない場合がある。
5. 公開環境は作品の `model_url` が指す Storage オブジェクトをサーバーが配信する。公開時は更新したGLBとWebコードを同じリリースで切り替える。旧GLBのままでは新しいカメラ名を解決できない。ロールバックする場合も両方を戻す。
