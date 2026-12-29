# Home 3D ワールド 仕様書

## デスクトップ版の現行仕様

Home は森、扉、Works の順に進む。UI は白と黒を基調にし、森と作品画像には色を残す。Works の先頭 3 件は一覧ページと同じ `WorkCard` を使い、左に主作品、右に 2 件を縦に並べる。ホバーやキーボードフォーカスでカードの下端に伸びるゲージは、両ページともハンバーガーメニューの外周と同じミント色（`--accent-mint`）にする。

Home は作品一覧の取得を待たずに 3D を開始する。3D の準備中は Works と共通の `Loading` を表示する。スマホでは中央のリングとメニューボタンの外周が 150 ms 後に同時に回り始め、1.3 秒で 1 周する。モーション軽減時は両方とも静止する。3D の初期化に失敗した場合は静止画と再読み込みボタンを表示する。

### 天候の初期仕様と継続する処理

- `useGeolocation` が取得する緯度と経度を `POST /api/getCurrentWeather` に渡し、サーバーが OpenWeather から観測値を取得する。位置情報を利用できない場合は東京駅付近（35.681236, 139.767125）を使う。天気の取得を待たず夜から表示する。
- タブが見えている間は約 1 時間ごとに更新する。非表示中は止め、再表示時に経過時間を確認する。開発環境でキーがない場合は 204 を返し、以後の問い合わせを止める。
- 現地の UTC オフセット、日の出、日没を使う。日の出直後の 1 時間と日没直後の 1 時間を共通の `evening`、その間を `lunch`、その他を `night` とする。独立した朝の配色はない。
- 初期版は天候を晴れ、薄雲、厚い雲に分け、空、光、星、雲、霧を調整した。雨は別の 2D Canvas に描画する。直近 1 時間の雨量に通常 250、小画面 180 を掛け、負荷に応じて最大 3,000 粒または 1,200 粒に制限する。雨の種類で長さや太さ、速さを変え、風速で傾ける。雷雨時のみ一時的に発光させる。四季と降雪の描画は今回追加した。

### 森の表示

- `utils/world/climate.ts` で季節を判定する。北半球の春は 3〜5 月、夏は 6〜8 月、秋は 9〜11 月、冬は 12〜2 月とし、南半球は半年ずらす。観測地の時差が未取得の間は端末の時差を使う。
- 春は新緑と花びら、夏は緑と夜の蛍、秋は紅葉と落ち葉、冬は雪化粧。降雪は観測値の Snow または直近 1 時間の雪量に連動し、冬の晴天では降らない。厚い雲のときは花びら、蛍、落ち葉を止める。
- `tools/home/palettes.py` に四季と昼、夕方、夜、雨の配色を定義する。夜は夜色を保ち、昼と夕方の厚い雲には雨の配色を使う。雲量で雲の濃さ、湿度と霧の種類で遠景のかすみを変える。雷雨の発光は風景の明るさに反映する。
- Blender で元の川の両岸から川筋に沿った UV を作り、実行時はその方向に水面の反射を動かす。モーション軽減時は水面、雲、粒子、雨、雷を動かさない。
- 採用した「谷の群生林」（`valley`）は近景 36 本、遠景 246 本。原案のシード 490 と植栽条件を保ち、Density を 1.23 から 0.61146 に下げて 564 本のうち 282 本を残した。各木の位置、樹高、向きは原案と同じ。
- `tools/home/forest_nodes.py` で作る Blender のジオメトリノードで全ての木を配置する。固定座標は扉の接地高、低木と岩にのみ使う。近景は五角柱の幹と二段の枝葉、遠景は先細りの幹 1 面と折り目のある枝葉 2 面。近景と遠景で同じ樹高と枝幅の算出式を使う。
- `tools/home/tree_shadows.py` は書き出し時に地形から光の方向へレイを飛ばし、幹と枝葉の影を 1 枚の濃淡画像に焼き込む。手前に解像度を多く割り当て、遠景の影は薄くする。地形のシェーダーは GLB の `Terrain.shadowProjection` で座標を求め、768 × 320 の R8 テクスチャを 1 回参照する。影の向きと長さは固定し、夜間と厚い雲の下では濃さを抑える。影専用のメッシュや描画パスは追加しない。
- 元地形の表面にポアソンディスクで候補を作り、法線と鉛直方向の角度から斜度を得る。川面と候補位置を水平面に投影し、最寄りの水面までの距離を測る。水際を空けた先の緩斜面でよく育ち、川から離れた場所や急斜面で密度と樹高が落ちる。標高、ノイズによる群落、扉への通路、岩との重なりで補正する。天気や季節で植栽位置は変わらない。

### 雲・雨・雷

- 雲は Blender で 3 層に配置する。積み上がる形や横に伸びる形など、19 種類の輪郭を作り、一部にちぎれ雲を添えて 1 メッシュにまとめる。各雲の中心を UV に、面の明暗・出現する雲量・移動速度を頂点カラーに記録する。雲量 0% では非表示、未取得時は 18% とする。風向と風速から横方向の移動量を積算するため、速度を変えても位置は飛ばない。
- 雨粒は遠景、中景、近景の順に太く、長く、速くなる。雨量と画面面積に応じて粒数を調整し、フレーム間の経過時間で移動させる。雨と雲は同じ横風を使い、雨筋の傾きは場所、時刻、落下速度に応じて変える。雨の日は地表を少し暗くし、川面の波紋は落ちる場所を毎回変え、雨が強いほど間隔を短くする。
- `glassWater.ts` はガラスに付いた粒を 1/60 秒刻みで更新する。近くの粒が触れると体積を合算し、ガラスに留まれる大きさを超えると動き出す。滑走中はガラスに水を残し、摩擦が大きい場所で速度が落ちて止まる。雨が強いほど粒が育ち、次の雨粒が早く付く。
- `windowDrops.ts` は 6 種の輪郭を速度に合わせて伸ばし、細く消える水の筋と小粒を雨の Canvas に描く。6 種の輪郭と 4 段階の伸びを組み合わせた画像 24 枚を水滴の初回表示時に作成し、画面サイズの変更や扉の往復時に再利用する。雨粒の数が 0 になると画像の参照を解放する。背景の屈折は光沢、陰影、ぼかしで近似する。扉に近づくと景色に焦点を戻す。開発時は `/?debug=rain&time=lunch&weather=moderate+rain` で「雨」を開き、「画面の水滴」「水滴の大きさ（倍）」「背景のぼかし（px）」で調整できる。
- 雷雨時は空、雲、地形を同じ横位置を中心に照らす。開発時に `/?debug=lightning&time=night&weather=moderate+rain` で「雷」を開くと、降雨中に雷を単独で試せる。通常の「自動」は雷雨に連動し、「連続テスト」は天候を問わず発光する。「停止」では単発のテストも止まる。通過後とモーション軽減時はどの設定でも発光しない。
- 「1回光らせる」で発光位置、強さ、余韻を確認する。間隔 0 は 4〜11 秒のランダム、左右 -1 はランダムな発光位置を表す。短時間の連打による発光を抑えるため、次の発光まで最低 1 秒空ける。操作パネルの「リセット」で初期値に戻す。

### Blender とスクロール

リポジトリ直下から Blender 5.1 で再生成する。採用版は次の手順で編集用 .blend、配置の検査用データ、`frontend/public/models/gltf/` の `Home_Passage.glb` と `Home_Passage_shade.png` を更新する。植栽を変えたら必ずこの 2 ファイルを一緒に更新する。入力の `Geo_Terrain.glb` と `Geo_Door.glb` はそのまま残す。

```sh
blender -b --python-exit-code 1 -P tools/home/passage.py -- ../output/home-valley --forest valley
```

開発サーバーの起動後、`frontend` で `node scripts/check-home-passage.mjs ../../output/home-valley --poster` を実行して、3D 初期化失敗時の静止画を更新する。確認用の案だけ書き出すときは `--study` を付けると、GLB と影の PNG が .blend と同じフォルダに保存され、配信用のファイルは変わらない。

Home の見た目を変えたときは、同じ開発サーバーで `node scripts/check-home-passage.mjs public/images --symphony` を実行する。Works と Home の作品カード、制作ノートの表紙には、冬の夜に扉が開きかける場面を共通で使う。本文の 4 枚も含め、UI を非表示にした実際の 3D 画面から `public/images/notes/symphony-*.webp` を書き出す。

```sh
blender -b --python-exit-code 1 -P tools/home/passage.py -- ../output/home-woodland/meadow --study --forest meadow
blender -b --python-exit-code 1 -P tools/home/passage.py -- ../output/home-woodland/valley --study --forest valley
blender -b --python-exit-code 1 -P tools/home/passage.py -- ../output/home-woodland/foothill --study --forest foothill
blender -b --python-exit-code 1 -P tools/home/verify_woodland.py -- ../output/home-woodland
blender -b --python-exit-code 1 -P tools/home/woodland_aerial.py -- ../output/home-woodland
```

各 .blend の `Forest • Geometry Nodes` モディファイアで調整する。Survey points は各点の傾斜、川からの距離、樹高をスプレッドシートで見るための表示切替。通常はオフにする。GLB への出力時だけ計算済みの各点をリンク複製し、4 組の GPU インスタンスに変換する。Web での再散布は行わない。

開発サーバーの起動後、`frontend` で `node scripts/check-home-passage.mjs ../../output/home-woodland --woodland` を実行すると、比較用のブラウザ内だけで 3 案を読み込む。Vitest は `HOME_STUDY_DIR` に案のディレクトリを指定すると、GLB の全ての木とノード出力を照合する。

デスクトップはカメラの向きと垂直視野角 42° を固定する。Blender の位置、レンズシフト、左蝶番の角度を画面の高さの 1/100 ごとに記録する。扉は手前に 100° 開く。発光体のメッシュはなく、扉の上のポイントライトの位置、色、光度を使って照らす。

開口部は上の紫（`#1b0f4a`）から下の Works 背景色（`#05070b`）へ移る。Blender の `Aperture` に記録した UV と上下の色を読み、手前の `DoorLight` の位置・光度・色と、時間や天候ごとの照明設定を使って、上部に暖色の光を重ねる。近づくにつれて扉の座標から画面の座標へ移り、開口部が画面を覆ったら森、雨、水滴を隠す。WebGL の連続描画を止めた後も、同じ照明の減衰を CSS グラデーションで再現する。

扉の奥とモーション軽減時は、スクロールによるカメラの移動中や設定の変更時など、必要なときだけ WebGL を再描画する。画面高の 1.4 倍でカメラが到着し、1.42 倍付近で Works 見出しが下から見え始める。スクロールに合わせて光と紫の部分が上に抜ける。逆スクロールでは同じ経路を戻る。

### ローカル確認

`frontend` で `pnpm preview:local` を起動する。既定ポートは 17832 で、変更する場合は起動とテストに同じ `PREVIEW_PORT` を指定する。開発時は右上の「季節・時間・天候」の左の三角から表示を切り替える。「自動」で観測値に戻る。例として `/?debug=0&season=autumn&time=evening&weather=clear+sky` で計測表示を隠した秋の夕方を確認できる。本番では上書きを受け付けない。

デスクトップ確認には `node scripts/check-home-passage.mjs ../../output/home-grove` を使う。既定では扉の通過前後の明るさ、画面幅の変更、逆スクロールを確認する。オプションは 1 回に 1 つ指定する。`--climates` で季節と天候、`--controls` で模擬観測と操作パネル、`--glass` で水滴の表示と大きさ、`--lightning` で雷の発光と停止、`--clouds` で雲量と雲の速さ、`--flow` で水と雲の動き、`--perf` で扉の往復と描画の休止を確認できる。

<details>
<summary>変更前の仕様書（旧モジュール構成、当時の未実装項目を含む）</summary>

## 1. 概要

Home ページに配置された 3D インタラクティブシーン。
ユーザーの現在地（Geolocation API）から取得した**リアルタイムの天気情報**を元に、
シーンの外観（天気・時間帯・雨・雲・星・照明）が動的に変化する。

スクロール連動でカメラが前進し、扉を通過して屋内に入るアニメーションを提供する。

---

## 2. コンポーネント構造

```
HomeClient（'use client'）
└── HomeProvider（Context: isLoading / portalRef）
    └── World（React.memo）
        ├── LevaPanel（createPortal → document.body）
        ├── Canvas（@react-three/fiber）
        │   ├── Perf（開発環境のみ）
        │   └── Suspense
        │       └── Experience（React.memo）
        │           ├── WeatherEnvironment
        │           ├── SunLight
        │           ├── Clouds
        │           ├── Star
        │           ├── Fog
        │           ├── Ocean
        │           ├── Lightning
        │           ├── Model（山・地面）
        │           ├── Door
        │           ├── RigCamera
        │           └── BakeShadows
        └── Rain（isCanvasReady が true になってからマウント）
```

> **Rain が Canvas 外にある理由**
> 雨は `<canvas>` 要素（2D API）で描画する DOM レイヤーであり、
> Three.js の WebGL Canvas とは別に重ねて表示する。
> また Leva の `useControls` 制御グループが Rain より先に登録されると
> パネルの順序が崩れるため、Canvas の `onCreated` 後にマウントする。

---

## 3. 状態管理

| 状態                   | 保持先                   | 型                               | 初期値    | 説明                                                                      |
| ---------------------- | ------------------------ | -------------------------------- | --------- | ------------------------------------------------------------------------- |
| `isLoading`            | `HomeProvider` (Context) | `boolean`                        | `true`    | ページ全体のローディング状態。Canvas 準備完了で `false`                   |
| `isCanvasReady`        | `HomeClient`             | `boolean`                        | `false`   | Canvas `onCreated` で `true` になる                                       |
| `currentWeatherData`   | `World`                  | `OpenWeatherCurrentData \| null` | `null`    | OpenWeather API の生レスポンス                                            |
| `effectiveWeatherData` | `World`                  | `OpenWeatherCurrentData \| null` | `null`    | Leva デバッグ上書き後のデータ（本番では常に `currentWeatherData` と同値） |
| `timePoint`            | `World`                  | `TimePoint`                      | `'night'` | 時間帯分類（API レスポンスから算出）                                      |
| `isInsideRoom`         | `World`                  | `boolean`                        | `false`   | ドアを通過して屋内に入ったかどうか                                        |
| `hasWeatherFetched`    | `World`                  | `boolean`                        | `false`   | 天気 API の呼び出し完了フラグ（成功/失敗問わず）                          |

---

## 4. データフロー

詳細なシーケンス図は [home-world-flow.md](./home-world-flow.md) を参照。

```
useGeolocation(DEFAULT_COORDINATES)
  → isPermissionHandled = true になったら
    → POST /api/getCurrentWeather { latitude, longitude }
      → setCurrentWeatherData(data)
      → setTimePoint(data.timePoint)
      → [finally] setHasWeatherFetched(true)
  → setInterval(fetchCurrentWeatherData, 1時間)
```

- 位置情報が**拒否・非対応**の場合は `DEFAULT_COORDINATES`（東京駅付近）をフォールバックとして使用
- 天気 API が失敗した場合は `currentWeatherData = null` のまま（各モジュールはデフォルト値で動作）
- 天気は**1時間ごと**に自動再取得する

---

## 5. 天気システム

### 5.1 TimePoint（時間帯）

API レスポンスのタイムゾーン情報からサーバーサイドで算出し、レスポンスに含める。

| 値          | 帯域（現地時刻）   |
| ----------- | ------------------ |
| `'morning'` | 日の出〜正午前     |
| `'lunch'`   | 正午〜日の入り前   |
| `'evening'` | 日の入り〜夜前     |
| `'night'`   | 夜〜翌日の日の出前 |

TimePoint はシーン全体の**背景色・環境色・照明強度・星の透明度**に影響する。

### 5.2 WeatherCategory（天気カテゴリ）

OpenWeather の `weather[].description` を3種類に分類する（`getWeatherCategory` ユーティリティ）。

| カテゴリ | 定数                           | 対象天気                                            |
| -------- | ------------------------------ | --------------------------------------------------- |
| 晴れ     | `WEATHER_CATEGORY_CLEAR_SKY`   | clear sky, few clouds（11-25%）                     |
| 薄い雲   | `WEATHER_CATEGORY_THIN_CLOUD`  | scattered clouds（25-50%）                          |
| 厚い雲   | `WEATHER_CATEGORY_THICK_CLOUD` | broken clouds（51-84%）, overcast clouds（85-100%） |
| 未対応   | `null`                         | snow 等（保留）                                     |

Rain は `weather[].rain['1h']`（1時間降雨量 mm）を直接参照するため WeatherCategory には属さない。

---

## 6. 各モジュール仕様

### 6.1 WeatherEnvironment

- `@react-three/drei` の `<Environment background>` を使用
- 200×200×200 の BoxGeometry（背面レンダリング）に `BackSide` で描画
- `TIME_POINT_ENV_COLORS[timePoint].environment` の色を `opacity: 0.2` で重ねる
- Canvas の `style.background` も同テーブルの `.background` 色で設定（Canvas の clearColor）

### 6.2 SunLight

- `DirectionalLight` + PCFShadowMap によるシャドウ付きの太陽光
- 強度（intensity）は **WeatherCategory × TimePoint** の組み合わせで変動する

| WeatherCategory    | ベース強度定数                                         |
| ------------------ | ------------------------------------------------------ |
| `clear sky`        | `HOME_WORLD_SUN_LIGHT_INTENSITY_BASE_CLEAR_SKY`        |
| `few clouds`       | `HOME_WORLD_SUN_LIGHT_INTENSITY_BASE_FEW_CLOUDS`       |
| `scattered clouds` | `HOME_WORLD_SUN_LIGHT_INTENSITY_BASE_SCATTERED_CLOUDS` |
| `broken clouds`    | `HOME_WORLD_SUN_LIGHT_INTENSITY_BASE_BROKEN_CLOUDS`    |
| 厚い雲全般         | `HOME_WORLD_SUN_LIGHT_INTENSITY_BASE_THICK_CLOUD`      |

TimePoint ごとのオフセット（`lunch` は +、`night` は -）を加算して最終値を決定する。

### 6.3 Clouds

- **薄雲**（ThinCloud）と**厚雲**（ThickCloud）の2種類を独立して制御
- テクスチャーは `PUBLIC_PATH/images/` から読み込み
- 表示判定：`WeatherCategory` が `thin/thick` に合致するか
- 透明度：`clouds.all`（雲量 %）を `OPACITY_DIVISOR` 定数で割って算出
- 環境マップ強度：`getEnvMapIntensity(weather, timePoint, ENV_MAP_MODEL_TYPE_CLOUD)` で算出
- iOS は環境マップ強度オフセット（`HOME_WORLD_THIN_CLOUD_ENV_INTENSITY_MOBILE_OFFSET`）を適用

### 6.4 Star

- Three.js の `Points` ジオメトリで描画
- iOS の場合は `opacity = (100 - cloudAll) / 100` で雲量に応じてフェード
- 非 iOS の場合：
  - `night`: `opacity = max(0, 1 - cloudAll / 500)`（雲量500%相当で完全不透明）
  - `evening`: `opacity = 0.4`（固定）
  - `lunch`: `visible = false`（完全非表示）

### 6.5 Rain

- Three.js とは**独立した HTML Canvas（2D）** で描画
- Canvas の `position: absolute` で WebGL Canvas の上に重ねる
- **降雨量の計算**：`rain['1h'] × （幅に応じた係数）`
  - モバイル（`< BREAK_POINTS.XS`）: 係数 180
  - デスクトップ: 係数 250
- `isInsideRoom = true` のとき本番環境では雨を非表示にする（屋内演出）

### 6.6 RigCamera

- `Group` をカメラリグコンテナとして配置し、`gsap.timeline` + `ScrollTrigger` でスクロール連動
- **2つのアニメーションタイムライン**を同時に制御：
  1. **カメラ位置アニメーション** - Portal セクション要素を `trigger` に、`scrub: 0.7`
  2. **ドア開閉アニメーション** - `doorAnimStart%` 〜 `doorAnimEnd%` の範囲
- ブレイクポイント別のカメラ設定（`HOME_WORLD_RIG_CAMERA_POSITIONS`）

| ブレイクポイント   | 適用設定キー |
| ------------------ | ------------ |
| `>= 2XL`           | `xxl`        |
| `>= XL`            | `xl`         |
| `>= LG`            | `lg`         |
| `>= SM`            | `sm`         |
| `>= XS`            | `xs`         |
| `< XS`（モバイル） | `mobile`     |

- ドア回転角が `doorHideRainThresholdDeg` を超えたとき `onInsideRoomChange(true)` を呼び出す
- `CameraShake` で微細なカメラ揺れを追加

### 6.7 Model

- `useGLTF` で山モデル（`HOME_WORLD_MOUNTAIN_MODEL_PATH`）を読み込み
- 環境マップ強度を `getEnvMapIntensity(weather, timePoint, ENV_MAP_MODEL_TYPE_MODEL)` で算出
- 各メッシュに `castShadow` / `receiveShadow` を設定

### 6.8 Door

- 山モデルのシーングラフ内の `HOME_WORLD_SCENE_NAME_DOOR_CONTAINER` ノードを参照
- RigCamera の `doorRef` を通じて回転を制御される

### 6.9 Fog

- Three.js の `FogExp2` を使用
- `TIME_POINT_ENV_COLORS[timePoint].fog` の色で霧の色を設定

### 6.10 Ocean

- 水面メッシュ（詳細は実装参照）

### 6.11 Lightning

- 厚雲天気時に発光エフェクトを表示

---

## 7. 環境マップ強度（getEnvMapIntensity）

モデルと雲の `envMapIntensity` を **WeatherCategory × TimePoint × ModelType** の3軸で決定する。

`utils/world/getEnvMapIntensity.ts` 内の `setTimePointIntensity` が時間帯補正を加算する。

| TimePoint | Model 補正 | Cloud 補正 |
| --------- | ---------- | ---------- |
| `night`   | +6         | +50        |
| `evening` | -2         | +20        |
| `lunch`   | +12        | +200       |

---

## 8. デバッグコントロール（Leva）

**開発環境のみ** (`IS_DEV`) で Leva パネルが表示される。
Leva ストアは `World` で `useCreateStore` で生成し、`Experience` と `Rain` に props で渡す。
パネルは `createPortal` で `document.body` 直下に描画する（レイヤー競合回避）。

| グループ名     | 制御対象                                    |
| -------------- | ------------------------------------------- |
| タイムポイント | 時間帯・天気説明・雲量・湿度の上書き        |
| 星             | 表示/非表示・色・透明度・サイズ・数         |
| 雲             | 表示/非表示・雲量・環境マップ強度           |
| 雨             | 表示/非表示・雨量・線幅・長さ・速度・透明度 |
| 太陽光         | 強度・位置・シャドウヘルパー表示            |
| カメラリグ     | 始終点座標・モデル Y オフセット             |

天気説明を変更すると `effectiveCurrentWeatherData` が合成データに差し替えられ、
`onEffectiveWeatherDataChange` 経由で `World` → `Rain` にも伝播する。

---

## 9. Canvas 設定

```typescript
<Canvas
  shadows={{ type: PCFShadowMap }}
  dpr={[1, 2]}
  gl={{ antialias: true, toneMapping: ReinhardToneMapping }}
  camera={{ fov: 45, near: 0.01, far: 200 }}
/>
```

| 項目        | 値                  | 理由                             |
| ----------- | ------------------- | -------------------------------- |
| Shadow      | PCFShadowMap        | 柔らかいシャドウ                 |
| DPR         | [1, 2]              | Retina 対応・パフォーマンス上限  |
| ToneMapping | ReinhardToneMapping | 自然な露出再現                   |
| FOV         | 45°                 | 標準的な透視投影                 |
| Near / Far  | 0.01 / 200          | Z ファイティング防止・シーン範囲 |

---

## 10. 関連ファイル一覧

| パス                                   | 説明                                              |
| -------------------------------------- | ------------------------------------------------- |
| `components/home/World/World.tsx`      | メインコンポーネント・状態管理・天気 API 呼び出し |
| `components/home/World/Experience.tsx` | R3F シーングラフ・Leva デバッグ統合               |
| `components/home/World/modules/`       | 各シーンモジュール                                |
| `app/api/getCurrentWeather/route.ts`   | 天気 API Route Handler                            |
| `services/getCurrentWeather.ts`        | 天気 API ヘルパー関数                             |
| `animations/home.ts`                   | RigCamera・Portal の GSAP アニメーション定義      |
| `utils/world/getEnvMapIntensity.ts`    | 環境マップ強度算出ロジック                        |
| `utils/world/getWeatherCategory.ts`    | 天気カテゴリ分類ロジック                          |
| `constants/home.ts`                    | シーン定数（位置・サイズ・閾値・デバッグ設定）    |
| `constants/colors.ts`                  | `TIME_POINT_ENV_COLORS`（時間帯別環境色）         |
| `types/api.ts`                         | `OpenWeatherCurrentData` / `TimePoint` 型定義     |
| `types/home.ts`                        | `RainState` / `RainStateResult` 型定義            |
| `docs/home-world-flow.md`              | データフロー シーケンス図・状態遷移図             |

---

## 11. 未実装・保留事項

- 雪（Snow）天気対応（`WeatherCategory = null` を返す天気説明が対象）
- Morning（日の出）時間帯の演出
- 詳細は [weather-unimplemented.md](./weather-unimplemented.md) を参照

</details>
