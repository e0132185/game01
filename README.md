# game01（仮）

ブラウザで遊ぶ 3D アクション RPG の制作リポジトリです。タイトル未定。

- 遊ぶ：[GitHub Pages](https://e0132185.github.io/game01/)（公開状態は実機で確認）
- 仕様：[docs/spec.md](docs/spec.md)
- 作業規則：[AGENTS.md](AGENTS.md)

現在の `index.html` は試作エンジン v1（Three.js r187、ES Modules）です。

## 構成（PR-A 以降）

- `src/sim/`：戦闘ロジック（Three.js・DOM に依存しない）
- `src/view/`：描画・演出・HUD（Three.js r187）
- `src/input/`：タッチとキーボード
- `data/combat.json`（Claude 所有）、`data/fx.json`（Codex 所有）、`data/content.json`（文言・名前）

## テスト

```
node --test tests/sim.test.mjs tests/dev-hud.test.cjs
```

描画なしで sim を動かし、自動プレイでボスまで倒せるか、同じシードで同じ結果になるかなどを確認します（Node 22 で確認）。

## 配信・計測

- Pages は main / (root) の Jekyll 処理を使用する。`.nojekyll` は追加しない（build-info.json の Liquid 展開に必要）。
- FPSは成功した描画呼び出しの回数で計測する。SHAはPagesのビルド元コミットを表示し、取得不能時は未確認とする。
- Three.js は jsDelivr の 0.187.0 で固定。WebGL 2 と import map 対応の Safari が必要。実機の色・照明・性能確認後に調整する。
