# 主人公 A の立体試作（#40）

![正面・側面・背面](views.png)

[可動確認の例](pose.png) / [造形確認画面](preview.html)

リポジトリのルートで静的サーバーを起動し、`/assets/hero/model/preview.html` を開く。r187 をゲームと同じ CDN から読み込む。ドラッグで回転、ボタンで背面と可動例を確認できる。腕や脚は剛体パーツで、指、髪、柄は簡略化している。

## #39 組み込み用

```js
import { createHeroModel } from '../../assets/hero/model/hero.js';
const model = createHeroModel();
g.add(model.root);
const {armR, foreArmR, sleeveR, swordR} = model.joints;
armR.rotation.x = -.3;
foreArmR.rotation.x = -.7;
sleeveR.rotation.x = .85;
swordR.rotation.z = -.265;
// 取り外すとき
g.remove(model.root);
model.dispose();
```

- 既存の g の子に置く。+Z が前、+Y が上。足裏は約 0、髪込み約 2。root の倍率 0.002 は維持。影は呼び出し側で追加。
- R は本人右（−X）、L は本人左。body → head → ponytail、body → armR → foreArmR → sleeveR と swordR、body → sashR。thighR → shinR → ankleR は root 直下の脚。左も同じ構造。
- 静止時の局所回転は刀だけ z が右 −0.265、左 +0.265 rad。刀身は局所 −Y。右腕の x を負にすると前に上がる。既存 view.js の arm は +Z に刀身が伸びる構造なので回転値の直接代入は避ける。ばねとモーションは組み込み側で更新する。
- 色は #38 の近似色を基に描画用に調整。正面の目と背面の帯、青い袖の輪郭を優先。走行・旋回・斬撃中の貫通や判定とのずれは未確認。戦闘ロジック、既存モデル、起動時の表示は変更していない。

## 表情と待機（#52）

![待機・戦闘・斜めからの目元](expressions.png)

確認画面で「顔を拡大」「戦闘の表情」を切り替える。ドラッグで回転。表情は頭部の頂点を動かすため、描画回数は増えない。

ゲーム接続時は hero-model.js の update で時刻 t（秒）を進めた後に `model.express(t, P)` を一度呼ぶ。reset の最後に `model.express(0)` を呼ぶ。未接続の場合は待機の顔で静止する。

- 待機時に上体が上下し、頭がわずかに動く。移動時は瞬きのみ。攻撃・回避中は集中し、倒れたら目を閉じる。
- 書き込み先は body.position.y、head.rotation.x/y、頭部メッシュの morphTargetInfluences。胴のひねり、腕、脚、髪、影、当たり判定は呼び出し側が管理する。

## 背面・布・刀（#57）

[視点Aでの比較](game-comparison.jpg)（上は #53、下は #57。左から走行・斜め移動・斬撃）。同じ初期条件、入力とカメラで撮影。表示は 844×390、Three.js r187 / Chromium SwiftShader。

髪は結び目に集まる束、袖は断面の起伏と裏布、帯は重なった結びで表現。頭部と袖などの既存メッシュにまとめ、1体15描画のまま三角形数を30,112から27,420に調整した。頂点ごとの finishKind で金属の反射と髪の光沢を分けている。r187 の Lambert に onBeforeCompile で陰影を加えるため、Three.js 更新時は opaque_fragment と begin_vertex の位置と表示を確認する。実機のGPU時間は未測定。

## 横顔・髪・肩・手（#63）

[顔の比較](portrait-comparison.jpg)／[戦闘時の比較](combat63.jpg)。上が #62、下が #63。顔は左から待機、戦闘、斜め。戦闘は固定視点Aの走行、斜め移動、斬撃。

既存の手続き生成モデルだけを変更。目元を頬の曲面に合わせ、毛束と花飾り、肩の縫い目、柄を握る指を造形。指は手と一緒に動く。1体15描画、三角形28,920。関節構成と express の呼び方は従来通り。

## 肘と足首（#64）

- 左右の前腕は foreArmR / foreArmL。回転中心は肘（本人右 −151,620,16、左 +151,620,16）。局所Xを負にすると手が前に上がる。手は前腕のメッシュに含め、袖・刀は前腕の子。袖の垂れを補正するときは上腕と前腕の両方の角度を考慮する。
- 足首は ankleR / ankleL。中心は本人右 −58,59,3、左 +58,59,3。すねの子で靴と足先を含む。脚をXだけで曲げる場合は ankleR.rotation.x = -(thighR.rotation.x + shinR.rotation.x) で足裏の傾きを相殺できる。接地の高さは別に調整する。
- 追加4関節は初期回転ゼロ。既存関節の原点と向きは維持。再戦時に4関節もゼロへ戻す。可動確認ボタンで両肘と左足首が動く。合計19描画、30,552三角形。ゲームの姿勢制御は組み込み側の担当。
