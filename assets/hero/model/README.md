# 主人公 A の立体試作（#40）

![正面・側面・背面](views.png)

[可動確認の例](pose.png) / [造形確認画面](preview.html)

リポジトリのルートで静的サーバーを起動し、`/assets/hero/model/preview.html` を開く。r187 をゲームと同じ CDN から読み込む。ドラッグで回転、ボタンで背面と可動例を確認できる。腕や脚は剛体パーツで、指、髪、柄は簡略化している。

## #39 組み込み用

```js
import { createHeroModel } from '../../assets/hero/model/hero.js';
const model = createHeroModel();
g.add(model.root);
const {armR, sleeveR, swordR} = model.joints;
armR.rotation.x = -1;
sleeveR.rotation.x = .85;
swordR.rotation.z = -.265;
// 取り外すとき
g.remove(model.root);
model.dispose();
```

- 既存の g の子に置く。+Z が前、+Y が上。足裏は約 0、髪込み約 2。root の倍率 0.002 は維持。影は呼び出し側で追加。
- R は本人右（−X）、L は本人左。body → head → ponytail、body → armR → sleeveR と swordR、body → sashR。thighR → shinR は root 直下の脚。左も同じ構造。
- 静止時の局所回転は刀だけ z が右 −0.265、左 +0.265 rad。刀身は局所 −Y。右腕の x を負にすると前に上がる。既存 view.js の arm は +Z に刀身が伸びる構造なので回転値の直接代入は避ける。ばねとモーションは組み込み側で更新する。
- 色は #38 の近似色を基に描画用に調整。正面の目と背面の帯、青い袖の輪郭を優先。走行・旋回・斬撃中の貫通や判定とのずれは未確認。戦闘ロジック、既存モデル、起動時の表示は変更していない。

## 表情と待機（#52）

![待機・戦闘・斜めからの目元](expressions.png)

確認画面で「顔を拡大」「戦闘の表情」を切り替える。ドラッグで回転。表情は頭部の頂点を動かすため、描画回数は増えない。

ゲーム接続時は hero-model.js の update で時刻 t（秒）を進めた後に `model.express(t, P)` を一度呼ぶ。reset の最後に `model.express(0)` を呼ぶ。未接続の場合は待機の顔で静止する。

- 待機時に上体が上下し、頭がわずかに動く。移動時は瞬きのみ。攻撃・回避中は集中し、倒れたら目を閉じる。
- 書き込み先は body.position.y、head.rotation.x/y、頭部メッシュの morphTargetInfluences。胴のひねり、腕、脚、髪、影、当たり判定は呼び出し側が管理する。
